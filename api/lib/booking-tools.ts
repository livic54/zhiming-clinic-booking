import { and, eq, gte, ne } from "drizzle-orm";
import { getDb } from "../queries/connection";
import { bookings, patients, services } from "../../db/schema";
import { ClinicInfo, allStartTimes, hkNow, hkDateStr, isDateBookable, overlaps, toMin } from "./clinic";
import { cancelReminderForBooking, scheduleReminder } from "./reminders";
import { z } from "zod";
import { isBookableService } from "../../contracts/service-meta";

export function makeRefCode(): string {
  const d = hkNow();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `R${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${rand}`;
}

export async function listServices() {
  const db = getDb();
  return db.select().from(services).where(eq(services.active, "true"));
}

// 返回该日期未被占用的起始时间
export async function getFreeSlots(date: string, serviceId: number) {
  const db = getDb();
  const svc = (await db.select().from(services).where(eq(services.id, serviceId)))[0];
  if (!svc || svc.active !== "true" || !isBookableService(svc.nameZh)) return { ok: false as const, error: "service_not_found" };
  if (!isDateBookable(date)) return { ok: false as const, error: "closed_or_unavailable" };

  const dur = parseInt(svc.durationMin, 10) || 60;
  const starts = allStartTimes(date, dur);
  if (starts.length === 0) return { ok: false as const, error: "closed_or_unavailable" };

  // 不同服务时长混排时，按每条预订的服务实际时长计算占用
  const detailed = await db
    .select({ time: bookings.time, durationMin: services.durationMin })
    .from(bookings)
    .innerJoin(services, eq(bookings.serviceId, services.id))
    .where(
      and(
        eq(bookings.date, date),
        ne(bookings.status, "cancelled"),
        ne(bookings.status, "no_show"),
      ),
    );
  const occ2 = detailed.map((b) => ({ start: toMin(b.time), dur: parseInt(b.durationMin, 10) || 60 }));

  const free = starts.filter((t) => {
    const s = toMin(t);
    return !occ2.some((o) => overlaps(s, dur, o.start, o.dur));
  });
  return { ok: true as const, slots: free };
}

export const createBookingInput = z.object({
  name: z.string().min(1).max(100),
  phone: z.string().min(6).max(32),
  serviceId: z.coerce.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  symptomNote: z.string().max(1000).optional(),
  language: z.enum(["zh", "en"]).default("zh"),
});

export async function createBooking(input: z.infer<typeof createBookingInput>) {
  const db = getDb();
  const parsed = createBookingInput.parse(input);

  const svc = (await db.select().from(services).where(eq(services.id, parsed.serviceId)))[0];
  if (!svc || svc.active !== "true" || !isBookableService(svc.nameZh)) return { ok: false as const, error: "service_not_found" };

  // 锁客：同一手机号
  let patient = (await db.select().from(patients).where(eq(patients.phone, parsed.phone)))[0];
  if (!patient) {
    await db.insert(patients).values({ name: parsed.name, phone: parsed.phone, language: parsed.language });
    patient = (await db.select().from(patients).where(eq(patients.phone, parsed.phone)))[0];
  } else {
    await db
      .update(patients)
      .set({ name: parsed.name, language: parsed.language })
      .where(eq(patients.id, patient.id));
  }

  const free = await getFreeSlots(parsed.date, parsed.serviceId);
  if (!free.ok || !free.slots.includes(parsed.time)) {
    return { ok: false as const, error: "slot_unavailable" };
  }

  const refCode = makeRefCode();
  await db.insert(bookings).values({
    refCode,
    patientId: patient.id,
    serviceId: parsed.serviceId,
    date: parsed.date,
    time: parsed.time,
    symptomNote: parsed.symptomNote ?? null,
    status: "booked",
    createdVia: "chatbot",
  });

  const booking = (await db.select().from(bookings).where(eq(bookings.refCode, refCode)))[0];
  await scheduleReminder(booking.id);
  return { ok: true as const, booking, service: svc, patient };
}

export async function getMyBookings(phone: string) {
  const db = getDb();
  const patient = (await db.select().from(patients).where(eq(patients.phone, phone)))[0];
  if (!patient) return { ok: true as const, bookings: [] as any[] };
  const rows = await db
    .select({
      id: bookings.id,
      refCode: bookings.refCode,
      date: bookings.date,
      time: bookings.time,
      status: bookings.status,
      serviceZh: services.nameZh,
      serviceEn: services.nameEn,
      priceHkd: services.priceHkd,
    })
    .from(bookings)
    .innerJoin(services, eq(bookings.serviceId, services.id))
    .where(and(eq(bookings.patientId, patient.id), gte(bookings.date, hkDateStr(hkNow()))))
    .orderBy(bookings.date, bookings.time);
  return { ok: true as const, bookings: rows };
}

export async function cancelBooking(phone: string, refCode: string) {
  const db = getDb();
  const patient = (await db.select().from(patients).where(eq(patients.phone, phone)))[0];
  if (!patient) return { ok: false as const, error: "not_found" };
  const row = (
    await db
      .select()
      .from(bookings)
      .where(and(eq(bookings.refCode, refCode), eq(bookings.patientId, patient.id)))
  )[0];
  if (!row) return { ok: false as const, error: "not_found" };
  if (row.status === "cancelled") return { ok: false as const, error: "already_cancelled" };
  if (row.status === "completed") return { ok: false as const, error: "already_completed" };
  await db.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, row.id));
  await cancelReminderForBooking(row.id);
  return { ok: true as const, booking: row };
}

export { ClinicInfo };
