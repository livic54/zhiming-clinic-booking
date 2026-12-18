import { z } from "zod";
import { and, desc, eq, gte, like, lte, or } from "drizzle-orm";
import { createRouter, adminQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { bookings, patients, services } from "../db/schema";
import { hkDateStr, hkNow } from "./lib/clinic";
import { cancelReminderForBooking, processDueReminders, scheduleReminder } from "./lib/reminders";
import { appointmentReminders } from "../db/schema";

const bookingRow = {
  id: bookings.id,
  refCode: bookings.refCode,
  date: bookings.date,
  time: bookings.time,
  status: bookings.status,
  symptomNote: bookings.symptomNote,
  createdVia: bookings.createdVia,
  createdAt: bookings.createdAt,
  patientId: patients.id,
  patientName: patients.name,
  patientPhone: patients.phone,
  serviceId: services.id,
  serviceZh: services.nameZh,
  serviceEn: services.nameEn,
  durationMin: services.durationMin,
  priceHkd: services.priceHkd,
};

async function queryBookings(opts: {
  from?: string;
  to?: string;
  status?: string;
  search?: string;
}) {
  const db = getDb();
  const conds = [];
  if (opts.from) conds.push(gte(bookings.date, opts.from));
  if (opts.to) conds.push(lte(bookings.date, opts.to));
  if (opts.status && opts.status !== "all") conds.push(eq(bookings.status, opts.status as any));
  if (opts.search) {
    const s = `%${opts.search}%`;
    conds.push(or(like(patients.name, s), like(patients.phone, s), like(bookings.refCode, s))!);
  }
  return db
    .select(bookingRow)
    .from(bookings)
    .innerJoin(patients, eq(bookings.patientId, patients.id))
    .innerJoin(services, eq(bookings.serviceId, services.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(bookings.date), bookings.time);
}

export const adminRouter = createRouter({
  stats: adminQuery.query(async () => {
    await processDueReminders();
    const db = getDb();
    const today = hkDateStr(hkNow());
    const month = today.slice(0, 7);
    const all = await db
      .select(bookingRow)
      .from(bookings)
      .innerJoin(patients, eq(bookings.patientId, patients.id))
      .innerJoin(services, eq(bookings.serviceId, services.id));
    const inMonth = all.filter((b) => b.date.startsWith(month));
    const completed = inMonth.filter((b) => b.status === "completed");
    const noShow = inMonth.filter((b) => b.status === "no_show");
    const cancelled = inMonth.filter((b) => b.status === "cancelled");
    const attended = completed.length + noShow.length;
    return {
      todayCount: all.filter((b) => b.date === today && b.status !== "cancelled").length,
      monthBookings: inMonth.length,
      monthRevenue: completed.reduce((s, b) => s + (parseFloat(b.priceHkd) || 0), 0),
      noShowRate: attended ? Math.round((noShow.length / attended) * 100) : 0,
      cancelRate: inMonth.length ? Math.round((cancelled.length / inMonth.length) * 100) : 0,
      patientCount: (await db.select({ id: patients.id }).from(patients)).length,
    };
  }),

  bookings: adminQuery
    .input(
      z.object({
        from: z.string().optional(),
        to: z.string().optional(),
        status: z.string().optional(),
        search: z.string().optional(),
      }),
    )
    .query(({ input }) => queryBookings(input)),

  setStatus: adminQuery
    .input(z.object({ id: z.number().int(), status: z.enum(["booked", "confirmed", "completed", "no_show", "cancelled"]) }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db.update(bookings).set({ status: input.status }).where(eq(bookings.id, input.id));
      if (input.status === "cancelled") await cancelReminderForBooking(input.id);
      return { ok: true };
    }),

  createBooking: adminQuery
    .input(
      z.object({
        name: z.string().min(1),
        phone: z.string().min(6),
        serviceId: z.number().int(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        time: z.string().regex(/^\d{2}:\d{2}$/),
        symptomNote: z.string().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const svc = (await db.select().from(services).where(eq(services.id, input.serviceId)))[0];
      if (!svc) return { ok: false as const, error: "service_not_found" };
      let patient = (await db.select().from(patients).where(eq(patients.phone, input.phone)))[0];
      if (!patient) {
        await db.insert(patients).values({ name: input.name, phone: input.phone });
        patient = (await db.select().from(patients).where(eq(patients.phone, input.phone)))[0];
      }
      const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
      const refCode = `M${Date.now().toString(36).toUpperCase()}-${rand}`;
      const inserted = await db.insert(bookings).values({
        refCode,
        patientId: patient.id,
        serviceId: input.serviceId,
        date: input.date,
        time: input.time,
        symptomNote: input.symptomNote ?? null,
        status: "booked",
        createdVia: "manual",
      }).returning({ id: bookings.id });
      await scheduleReminder(inserted[0].id);
      return { ok: true as const, refCode };
    }),

  patients: adminQuery
    .input(z.object({ search: z.string().optional() }))
    .query(async ({ input }) => {
      const db = getDb();
      const conds = input.search
        ? or(like(patients.name, `%${input.search}%`), like(patients.phone, `%${input.search}%`))
        : undefined;
      return db.select().from(patients).where(conds ?? undefined).orderBy(desc(patients.updatedAt));
    }),

  patientDetail: adminQuery.input(z.object({ id: z.number().int() })).query(async ({ input }) => {
    const db = getDb();
    const p = (await db.select().from(patients).where(eq(patients.id, input.id)))[0];
    if (!p) return null;
    const history = await db
      .select({
        id: bookings.id,
        refCode: bookings.refCode,
        date: bookings.date,
        time: bookings.time,
        status: bookings.status,
        priceHkd: services.priceHkd,
        serviceZh: services.nameZh,
        serviceEn: services.nameEn,
        symptomNote: bookings.symptomNote,
      })
      .from(bookings)
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .where(eq(bookings.patientId, p.id))
      .orderBy(desc(bookings.date), bookings.time);
    return { patient: p, history };
  }),

  updatePatientNotes: adminQuery
    .input(z.object({ id: z.number().int(), notes: z.string().max(5000) }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db.update(patients).set({ notes: input.notes }).where(eq(patients.id, input.id));
      return { ok: true };
    }),

  reminders: adminQuery
    .input(z.object({ status: z.string().optional() }))
    .query(async ({ input }) => {
      await processDueReminders();
      const db = getDb();
      const conds = input.status && input.status !== "all" ? [eq(appointmentReminders.status, input.status as any)] : [];
      return db
        .select({
          id: appointmentReminders.id,
          patientPhone: appointmentReminders.patientPhone,
          sendAt: appointmentReminders.sendAt,
          content: appointmentReminders.content,
          status: appointmentReminders.status,
          provider: appointmentReminders.provider,
          providerRef: appointmentReminders.providerRef,
          sentAt: appointmentReminders.sentAt,
          refCode: bookings.refCode,
          date: bookings.date,
          time: bookings.time,
        })
        .from(appointmentReminders)
        .innerJoin(bookings, eq(appointmentReminders.bookingId, bookings.id))
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(desc(appointmentReminders.sendAt))
        .limit(200);
    }),

  markReminderSent: adminQuery
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db
        .update(appointmentReminders)
        .set({ status: "sent", provider: "manual", providerRef: null, sentAt: new Date() })
        .where(eq(appointmentReminders.id, input.id));
      return { ok: true };
    }),

  services: adminQuery.query(async () => {
    const db = getDb();
    return db.select().from(services);
  }),

  saveService: adminQuery
    .input(
      z.object({
        id: z.number().int().optional(),
        nameZh: z.string().min(1),
        nameEn: z.string().min(1),
        descriptionZh: z.string().optional(),
        descriptionEn: z.string().optional(),
        durationMin: z.string(),
        priceHkd: z.string(),
        active: z.boolean(),
      }),
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const row = {
        nameZh: input.nameZh,
        nameEn: input.nameEn,
        descriptionZh: input.descriptionZh ?? null,
        descriptionEn: input.descriptionEn ?? null,
        durationMin: input.durationMin,
        priceHkd: input.priceHkd,
        active: input.active ? "true" : "false",
      };
      if (input.id) {
        await db.update(services).set(row).where(eq(services.id, input.id));
      } else {
        await db.insert(services).values(row);
      }
      return { ok: true };
    }),
});
