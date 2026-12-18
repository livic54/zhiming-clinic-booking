import { and, eq, lte } from "drizzle-orm";
import { getDb } from "../queries/connection";
import { appointmentReminders, bookings, patients, services } from "../../db/schema";
import { ClinicInfo } from "./clinic";
import { readRuntimeEnv } from "./runtime";

// ── 短信服务商抽象 ──
// 未配置 Twilio 凭证时走 simulate 模式：内容记档但不实际发送。
// 配置环境变量 TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM 后自动切换真发。

async function sendViaTwilio(phone: string, content: string): Promise<{ ok: boolean; ref?: string; error?: string }> {
  const sid = readRuntimeEnv("TWILIO_ACCOUNT_SID");
  const token = readRuntimeEnv("TWILIO_AUTH_TOKEN");
  const from = readRuntimeEnv("TWILIO_FROM");
  if (!sid || !token || !from) {
    return { ok: true, ref: "simulate-" + Date.now() }; // 模拟模式
  }
  try {
    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: "Basic " + btoa(`${sid}:${token}`),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ From: from, To: phone, Body: content }).toString(),
      },
    );
    const data: any = await resp.json();
    if (!resp.ok) return { ok: false, error: data?.message ?? `HTTP ${resp.status}` };
    return { ok: true, ref: data.sid };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "network error" };
  }
}

export async function sendSms(phone: string, content: string) {
  const hasTwilio = !!(
    readRuntimeEnv("TWILIO_ACCOUNT_SID") &&
    readRuntimeEnv("TWILIO_AUTH_TOKEN") &&
    readRuntimeEnv("TWILIO_FROM")
  );
  const r = await sendViaTwilio(phone, content);
  return { ...r, provider: hasTwilio ? "twilio" : "simulate" };
}

// ── 提醒内容 ──

function hkDateTimeToUtc(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+08:00`);
}

export function buildReminderContent(p: {
  lang: string;
  name: string;
  date: string;
  time: string;
  service: string;
}): string {
  if (p.lang === "en") {
    return `${p.name}, this is a reminder from ${ClinicInfo.nameEn}: your appointment (${p.service}) is on ${p.date} at ${p.time}. To reschedule or cancel, please call ${ClinicInfo.phone} at least 24 hours ahead.`;
  }
  return `【${ClinicInfo.nameZh}】${p.name}您好：提醒閣下已預約 ${p.date} ${p.time} 的${p.service}。如需改期或取消，請提前24小時致電 ${ClinicInfo.phone}。`;
}

// 预约成功后排一条就诊前 24 小时的提醒
export async function scheduleReminder(bookingId: number): Promise<void> {
  const db = getDb();
  const row = (
    await db
      .select({
        bookingId: bookings.id,
        date: bookings.date,
        time: bookings.time,
        status: bookings.status,
        lang: patients.language,
        name: patients.name,
        phone: patients.phone,
        serviceZh: services.nameZh,
        serviceEn: services.nameEn,
      })
      .from(bookings)
      .innerJoin(patients, eq(bookings.patientId, patients.id))
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .where(eq(bookings.id, bookingId))
  )[0];
  if (!row || row.status === "cancelled") return;

  const visitAt = hkDateTimeToUtc(row.date, row.time);
  let sendAt = new Date(visitAt.getTime() - 24 * 3600 * 1000);
  const soon = new Date(Date.now() + 5 * 60 * 1000);
  if (sendAt < soon) sendAt = soon; // 不足24小时的预约，尽快发

  const content = buildReminderContent({
    lang: row.lang,
    name: row.name,
    date: row.date,
    time: row.time,
    service: row.lang === "en" ? row.serviceEn : row.serviceZh,
  });

  await db.insert(appointmentReminders).values({
    bookingId: row.bookingId,
    patientPhone: row.phone,
    sendAt,
    content,
  });
}

export async function cancelReminderForBooking(bookingId: number): Promise<void> {
  const db = getDb();
  await db
    .update(appointmentReminders)
    .set({ status: "cancelled" })
    .where(and(eq(appointmentReminders.bookingId, bookingId), eq(appointmentReminders.status, "pending")));
}

// 到期的提醒立即发送（后台载入时触发）
export async function processDueReminders(): Promise<number> {
  const db = getDb();
  const due = await db
    .select()
    .from(appointmentReminders)
    .where(and(eq(appointmentReminders.status, "pending"), lte(appointmentReminders.sendAt, new Date())));
  let sent = 0;
  for (const r of due) {
    const result = await sendSms(r.patientPhone, r.content);
    await db
      .update(appointmentReminders)
      .set({
        status: result.ok ? "sent" : "failed",
        provider: result.provider,
        providerRef: result.ref ?? null,
        sentAt: result.ok ? new Date() : null,
      })
      .where(eq(appointmentReminders.id, r.id));
    if (result.ok) sent++;
  }
  return sent;
}
