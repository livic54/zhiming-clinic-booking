import {
  sqliteTable,
  integer,
  text,
} from "drizzle-orm/sqlite-core";

// ── Cloudflare D1 (SQLite) 版本 ──
// 与原 MySQL schema 一一对应：
//   serial            → integer primary key autoincrement
//   varchar / enum    → text（enum 取值由应用层 zod 约束）
//   timestamp         → integer({ mode: "timestamp" })，读写均为 JS Date
//   bigint 外键       → integer

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  unionId: text("unionId").notNull().unique(),
  name: text("name"),
  email: text("email"),
  avatar: text("avatar"),
  role: text("role", { enum: ["user", "admin"] }).default("user").notNull(),
  createdAt: integer("createdAt", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updatedAt", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
  lastSignInAt: integer("lastSignInAt", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ── 诊所业务表（单人诊所：一个执业者）──

export const services = sqliteTable("services", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nameZh: text("nameZh").notNull(),
  nameEn: text("nameEn").notNull(),
  descriptionZh: text("descriptionZh"),
  descriptionEn: text("descriptionEn"),
  durationMin: text("durationMin").notNull().default("60"),
  priceHkd: text("priceHkd").notNull(),
  active: text("active").notNull().default("true"),
  createdAt: integer("createdAt", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const patients = sqliteTable("patients", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  language: text("language").notNull().default("zh"),
  notes: text("notes"),
  createdAt: integer("createdAt", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updatedAt", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const bookings = sqliteTable("bookings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  refCode: text("refCode").notNull(),
  patientId: integer("patientId")
    .notNull()
    .references(() => patients.id),
  serviceId: integer("serviceId")
    .notNull()
    .references(() => services.id),
  date: text("date").notNull(), // YYYY-MM-DD (Asia/Hong_Kong)
  time: text("time").notNull(), // HH:mm
  status: text("status", {
    enum: ["booked", "confirmed", "completed", "no_show", "cancelled"],
  })
    .default("booked")
    .notNull(),
  symptomNote: text("symptomNote"), // 症状简述，仅供医师参考
  createdVia: text("createdVia").notNull().default("chatbot"),
  createdAt: integer("createdAt", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updatedAt", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const staffAccounts = sqliteTable("staffAccounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  passwordHash: text("passwordHash").notNull(), // pbkdf2: iterations:salt(hex):hash(hex)
  userId: integer("userId")
    .notNull()
    .references(() => users.id),
  createdAt: integer("createdAt", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const appointmentReminders = sqliteTable("appointmentReminders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookingId: integer("bookingId")
    .notNull()
    .references(() => bookings.id),
  patientPhone: text("patientPhone").notNull(),
  sendAt: integer("sendAt", { mode: "timestamp" }).notNull(), // 计划发送时间（UTC）
  content: text("content").notNull(),
  status: text("status", { enum: ["pending", "sent", "failed", "cancelled"] })
    .default("pending")
    .notNull(),
  provider: text("provider").notNull().default("simulate"), // simulate | twilio | manual
  providerRef: text("providerRef"), // 服务商回执 ID
  sentAt: integer("sentAt", { mode: "timestamp" }),
  createdAt: integer("createdAt", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const chatThreads = sqliteTable("chatThreads", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionKey: text("sessionKey").notNull(), // 浏览器本地会话 id（唯一性由应用保证）
  language: text("language").notNull().default("zh"),
  patientId: integer("patientId"),
  createdAt: integer("createdAt", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const chatMessages = sqliteTable("chatMessages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  threadId: integer("threadId")
    .notNull()
    .references(() => chatThreads.id),
  role: text("role", { enum: ["user", "assistant"] }).notNull(),
  content: text("content").notNull(),
  createdAt: integer("createdAt", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});
