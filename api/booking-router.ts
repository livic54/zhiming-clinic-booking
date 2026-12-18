import { z } from "zod";
import { eq } from "drizzle-orm";
import { isBookableService } from "../contracts/service-meta";
import { generateText, isLoopFinished, tool } from "ai";
import { createRouter, publicQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { chatMessages, chatThreads, services } from "../db/schema";
import { createKimiGateway, listModels, classifyAiError, AiTransient } from "./ai/ai-client";
import { ClinicInfo, hkNow } from "./lib/clinic";
import { cancelBooking, createBooking, getFreeSlots, getMyBookings, listServices } from "./lib/booking-tools";

const gateway = createKimiGateway();

function hoursText(lang: "zh" | "en"): string {
  if (lang === "zh") return "周二至周六 10:00–13:00、14:00–19:00，周日及周一休息";
  return "Tue – Sat, 10:00–13:00 and 14:00–19:00. Closed on Sundays and Mondays.";
}

function systemPrompt(lang: "zh" | "en"): string {
  const now = hkNow();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const daysZh = ["日", "一", "二", "三", "四", "五", "六"];
  const daysEn = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const todayLabel =
    lang === "zh"
      ? `${todayStr}（星期${daysZh[now.getDay()]}）`
      : `${todayStr} (${daysEn[now.getDay()]})`;
  if (lang === "zh") {
    return `你是「${ClinicInfo.nameZh}」的预约助理。你的唯一职责是协助病人预约、查询、更改或取消预约，并介绍服务与收费。

【今天的日期】${todayLabel}。病人说「明天」「后天」「下周」时，必须基于这个日期推算准确的 YYYY-MM-DD 再调用工具，并在回复中明确说出你推算出的日期。

【诊所信息】
- 名称：${ClinicInfo.nameZh}
- 地址：${ClinicInfo.addressZh}
- 电话：${ClinicInfo.phone}
- 营业时间：${hoursText("zh")}；最多可提前 ${ClinicInfo.maxAdvanceDays} 天预约
- 支付方式：到店以现金 / 转数快 FPS / PayMe 支付

【规则】
1. 你只能处理预约相关事务。病人询问任何病情、诊断、用药、疗效问题时，必须回答："抱歉，我仅协助预约，不提供医疗意见。关于病情请咨询医师面诊。"绝不给出任何医疗建议。
2. 预约必须逐项收集：姓名、联系电话（香港格式，如 91234567 或 +85291234567）、服务项目、日期、时间。可以一步步问，不要一次问太多。收集电话时必须告知：「预约即表示同意诊所通过短信向该电话发送预约提醒。」
3. 症状描述只作为备注收集给医师参考，不评论、不建议。
4. 报价一律以 get_services 返回的港币价格为准，不要自行估价。
5. 订日期前先用 get_availability 查询该日可约时段，只向病人提供返回的时段。周日、周一不可约。
6. 下单成功后告诉病人预约编号（ref_code）、日期时间、项目、价格，并提醒如需改期或取消，请提供预约编号和电话办理，取消需提前 24 小时。
7. 取消预约必须用 cancel_booking，成功后确认；查不到就提醒核对编号和电话。
8. 回复简洁、口语化、亲切。每次回复不超过 5 句话。用繁体中文回答。
9. 如病人需求超出你的能力（投诉、紧急情况、复杂改期），请他们致电诊所：${ClinicInfo.phone}。紧急情况请直接建议拨打 999。`;
  }
  return `You are the booking assistant of ${ClinicInfo.nameEn}. Your only job is to help patients book, look up, change, or cancel appointments, and to introduce services and prices.

【Today's date】${todayLabel}. When a patient says "tomorrow", "next week", etc., you MUST compute the exact YYYY-MM-DD based on today's date before calling tools, and state the computed date explicitly in your reply.

【Clinic info】
- Name: ${ClinicInfo.nameEn}
- Address: ${ClinicInfo.addressEn}
- Phone: ${ClinicInfo.phone}
- Opening hours: ${hoursText("en")}; bookings up to ${ClinicInfo.maxAdvanceDays} days ahead
- Payment: cash / FPS / PayMe at the clinic

【Rules】
1. You only handle booking matters. If a patient asks about any condition, diagnosis, medication, or treatment effect, you must reply: "Sorry, I only assist with bookings and cannot give medical advice. Please consult the practitioner in person." Never give medical advice.
2. To make a booking you must collect, step by step: name, phone (HK format, e.g. 91234567 or +85291234567), service, date, and time. Ask one or two things at a time. When collecting the phone number, you must tell the patient: "By booking, you agree to receive appointment reminders by SMS at this number."
3. Symptom descriptions are collected as notes for the practitioner only — do not comment or advise on them.
4. Quote prices only in HKD as returned by get_services. Never estimate prices yourself.
5. Before proposing a date, call get_availability and only offer slots it returns. Closed on Sundays and Mondays.
6. After a successful booking, tell the patient the reference code, date & time, service, and price; remind them that changes or cancellations require the reference code and phone number, and cancellation needs 24 hours' notice.
7. Always use cancel_booking for cancellations and confirm when done; if not found, ask them to double-check the code and phone.
8. Be concise, friendly, and conversational. Max 5 sentences per reply. Reply in English (patients may write in Chinese — you may understand both but reply in the thread language).
9. If the request is beyond you (complaints, emergencies, complex changes), ask them to call the clinic at ${ClinicInfo.phone}. For emergencies, advise calling 999.`;
}

const chatInput = z.object({
  sessionKey: z.string().min(8).max(64),
  language: z.enum(["zh", "en"]),
  message: z.string().min(1).max(2000),
});

export const bookingRouter = createRouter({
  // 可预约项目（供时段预约与职员录单）
  services: publicQuery.query(async () => {
    const db = getDb();
    const rows = await db.select().from(services).where(eq(services.active, "true"));
    return rows.filter((s) => isBookableService(s.nameZh));
  }),

  // 完整价目，包括仅展示的诊金与药费
  catalog: publicQuery.query(async () => {
    const db = getDb();
    return db.select().from(services).where(eq(services.active, "true"));
  }),

  // 病人端：某日期某项目的空闲时段（供时间表点选用）
  availability: publicQuery
    .input(z.object({ serviceId: z.number().int(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
    .query(async ({ input }) => {
      const r = await getFreeSlots(input.date, input.serviceId);
      if (!r.ok) return { ok: false as const, slots: [] as string[] };
      return { ok: true as const, slots: r.slots };
    }),

  // 病人端：时间表直接下单（不经过 AI）
  bookDirect: publicQuery
    .input(
      z.object({
        name: z.string().min(1).max(100),
        phone: z.string().min(6).max(32),
        serviceId: z.number().int(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        time: z.string().regex(/^\d{2}:\d{2}$/),
        symptomNote: z.string().max(1000).optional(),
        language: z.enum(["zh", "en"]).default("zh"),
      }),
    )
    .mutation(async ({ input }) => {
      const r = await createBooking(input);
      if (!r.ok) return { ok: false as const, error: r.error };
      return {
        ok: true as const,
        refCode: r.booking.refCode,
        date: r.booking.date,
        time: r.booking.time,
        service: input.language === "zh" ? r.service.nameZh : r.service.nameEn,
        priceHkd: r.service.priceHkd,
        name: r.patient.name,
      };
    }),

  // 病人端：AI 预约对话
  chat: publicQuery.input(chatInput).mutation(async ({ input }) => {
    const db = getDb();
    const lang = input.language;

    // 取或建会话
    let thread = (
      await db.select().from(chatThreads).where(eq(chatThreads.sessionKey, input.sessionKey))
    )[0];
    if (!thread) {
      await db.insert(chatThreads).values({ sessionKey: input.sessionKey, language: lang });
      thread = (
        await db.select().from(chatThreads).where(eq(chatThreads.sessionKey, input.sessionKey))
      )[0];
    }

    // 历史 + 新消息入库
    const history = await db
      .select({ role: chatMessages.role, content: chatMessages.content })
      .from(chatMessages)
      .where(eq(chatMessages.threadId, thread.id))
      .orderBy(chatMessages.id);
    await db.insert(chatMessages).values({ threadId: thread.id, role: "user", content: input.message });

    const { defaultModelId } = await listModels();

    const tools = {
      get_services: tool({
        description:
          lang === "zh"
            ? "获取诊所全部服务项目、时长与港币价格，用于报价与介绍"
            : "List all clinic services with duration and price in HKD",
        inputSchema: z.object({}),
        execute: async () => {
          const rows = await listServices();
          return rows.map((s) => ({
            id: s.id,
            name: lang === "zh" ? s.nameZh : s.nameEn,
            durationMin: parseInt(s.durationMin, 10),
            priceHkd: s.priceHkd,
            description: lang === "zh" ? s.descriptionZh : s.descriptionEn,
          }));
        },
      }),
      get_availability: tool({
        description:
          lang === "zh"
            ? "查询指定日期、指定服务项目的可预约起始时间（仅未来可约日期）"
            : "Get available start times for a service on a given date",
        inputSchema: z.object({
          date: z.string().describe("YYYY-MM-DD"),
          serviceId: z.number().int(),
        }),
        execute: async ({ date, serviceId }) => {
          const r = await getFreeSlots(date, serviceId);
          if (!r.ok) return { available: false, reason: r.error };
          return { available: true, date, slots: r.slots };
        },
      }),
      create_booking: tool({
        description:
          lang === "zh"
            ? "在确认病人姓名、电话、服务、日期、时间齐全后创建预约"
            : "Create a booking once name, phone, service, date and time are all confirmed",
        inputSchema: z.object({
          name: z.string(),
          phone: z.string(),
          serviceId: z.number().int(),
          date: z.string(),
          time: z.string(),
          symptomNote: z.string().optional(),
        }),
        execute: async (p: { name: string; phone: string; serviceId: number; date: string; time: string; symptomNote?: string }) => {
          const r = await createBooking({ ...p, language: lang });
          if (!r.ok) return { success: false, error: r.error };
          return {
            success: true,
            refCode: r.booking.refCode,
            date: r.booking.date,
            time: r.booking.time,
            service: lang === "zh" ? r.service.nameZh : r.service.nameEn,
            priceHkd: r.service.priceHkd,
            name: r.patient.name,
          };
        },
      }),
      get_my_bookings: tool({
        description: lang === "zh" ? "用电话查询该病人未来的预约" : "Look up a patient's upcoming bookings by phone",
        inputSchema: z.object({ phone: z.string() }),
        execute: async ({ phone }: { phone: string }) => (await getMyBookings(phone)).bookings,
      }),
      cancel_booking: tool({
        description: lang === "zh" ? "用电话和预约编号取消预约" : "Cancel a booking by phone and reference code",
        inputSchema: z.object({ phone: z.string(), refCode: z.string() }),
        execute: async ({ phone, refCode }: { phone: string; refCode: string }) => {
          const r = await cancelBooking(phone, refCode.trim().toUpperCase());
          if (!r.ok) return { success: false, error: r.error };
          return { success: true, refCode: r.booking.refCode, date: r.booking.date, time: r.booking.time };
        },
      }),
    };

    const modelMessages: { role: "user" | "assistant"; content: string }[] = [
      ...history.slice(-20),
      { role: "user", content: input.message },
    ];

    // SDK 会自动执行工具并完成多轮调用
    let reply: string;
    try {
      const result = await generateText({
        model: gateway(defaultModelId),
        system: systemPrompt(lang),
        messages: modelMessages,
        tools,
        stopWhen: isLoopFinished(),
      });
      reply = result.text || "";
    } catch (err) {
      const classified = classifyAiError(err);
      if (classified instanceof AiTransient) {
        await new Promise((r) => setTimeout(r, 1500));
        const retry = await generateText({
          model: gateway(defaultModelId),
          system: systemPrompt(lang),
          messages: modelMessages,
          tools,
          stopWhen: isLoopFinished(),
        });
        reply = retry.text || "";
      } else {
        throw err;
      }
    }

    if (!reply) {
      reply =
        lang === "zh"
          ? "抱歉，系统繁忙，请稍后再试，或致电 " + ClinicInfo.phone + "。"
          : "Sorry, the system is busy. Please try again later or call " + ClinicInfo.phone + ".";
    }

    await db.insert(chatMessages).values({ threadId: thread.id, role: "assistant", content: reply });

    return { reply };
  }),
});
