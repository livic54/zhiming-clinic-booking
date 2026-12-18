export type Lang = "zh" | "en";

const dict = {
  clinicName: { zh: "智明中医诊疗中心", en: "Chi Ming Chinese Medicine Centre" },
  navServices: { zh: "服务与收费", en: "Services & Fees" },
  navHours: { zh: "营业时间", en: "Opening Hours" },
  navBook: { zh: "立即预约", en: "Book Now" },
  navAdmin: { zh: "职员登入", en: "Staff Login" },
  heroTitle: {
    zh: "针灸 · 推拿 · 中药调理",
    en: "Acupuncture · Tuina · Herbal Care",
  },
  heroSub: {
    zh: "注册中医师主理 · 预约／改期／查价",
    en: "Registered practitioner · Booking in chat",
  },
  heroCta: { zh: "与预约助手对话", en: "Chat with the booking assistant" },
  heroNote: {
    zh: "仅协助预约，不作医疗意见。紧急请致电 999。",
    en: "Booking help only · Emergencies: 999",
  },
  servicesTitle: { zh: "服务与收费", en: "Services & Fees" },
  servicesSub: {
    zh: "价格以港币计，到店以现金 / 转数快 FPS / PayMe 支付。",
    en: "Prices in HKD. Pay at the clinic by cash / FPS / PayMe.",
  },
  hoursTitle: { zh: "营业时间", en: "Opening Hours" },
  hoursValue: {
    zh: "周二至六 10:00–13:00／14:00–19:00（日一休）",
    en: "Tue–Sat 10:00–13:00 · 14:00–19:00 (Sun/Mon closed)",
  },
  addressLabel: { zh: "地址", en: "Address" },
  phoneLabel: { zh: "电话", en: "Phone" },
  chatTitle: { zh: "预约助手", en: "Booking Assistant" },
  slotTitle: { zh: "选择时段预约", en: "Book by Time Slot" },
  slotService: { zh: "1. 选择项目", en: "1. Choose a service" },
  slotDate: { zh: "2. 选择日期", en: "2. Choose a date" },
  slotTime: { zh: "3. 选择时间", en: "3. Choose a time" },
  slotClosed: { zh: "休息", en: "Closed" },
  slotEmpty: { zh: "该日已全部约满或不可预约，请换一天", en: "No slots available this day — please pick another date" },
  slotName: { zh: "姓名", en: "Name" },
  slotPhone: { zh: "联系电话", en: "Phone" },
  slotNote: { zh: "症状备注（可选）", en: "Symptoms (optional)" },
  slotSubmit: { zh: "确认预约", en: "Confirm booking" },
  slotSubmitting: { zh: "提交中…", en: "Submitting…" },
  slotDone: { zh: "预约成功", en: "Booking confirmed" },
  slotFail: { zh: "预约失败，该时段可能刚被约走，请换一时间", en: "Booking failed — this slot may have just been taken. Please pick another time" },
  slotRef: { zh: "预约编号", en: "Reference" },
  slotHint: { zh: "如需改期或取消，请用下方预约助手，或致电诊所（取消需提前 24 小时）", en: "To change or cancel, use the assistant below or call the clinic (24h notice for cancellations)" },
  slotConsent: { zh: "预约即表示同意诊所通过短信向该电话发送预约提醒。", en: "By booking, you agree to receive appointment reminders by SMS at this number." },
  chatWelcome: {
    zh: "你好！我可以帮你预约、改期或取消预约，也可以查询服务收费。请问我有什么可以帮你？",
    en: "Hello! I can help you book, reschedule or cancel an appointment, and check our service fees. How may I help you?",
  },
  chatPlaceholder: { zh: "输入消息，例如：我想预约针灸", en: "Type a message, e.g. I'd like to book acupuncture" },
  chatSend: { zh: "发送", en: "Send" },
  chatThinking: { zh: "正在输入…", en: "Typing…" },
  chatError: {
    zh: "抱歉，服务暂时不可用，请稍后重试或致电诊所。",
    en: "Sorry, the service is temporarily unavailable. Please try again later or call the clinic.",
  },
  durationMin: { zh: "分钟", en: "min" },
  perSession: { zh: "次", en: "/session" },
  footerNote: {
    zh: "本诊所注册于香港。此网页仅用于预约与资讯展示。",
    en: "Registered practice in Hong Kong. This site is for bookings and information only.",
  },
} as const;

export type I18nKey = keyof typeof dict;

export function t(lang: Lang, key: I18nKey): string {
  return dict[key][lang] ?? dict[key].en;
}
