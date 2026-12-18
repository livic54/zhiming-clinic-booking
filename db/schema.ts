import {
  mysqlTable,
  mysqlEnum,
  serial,
  bigint,
  varchar,
  text,
  timestamp,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  unionId: varchar("unionId", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  lastSignInAt: timestamp("lastSignInAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ── 诊所业务表（单人诊所：一个执业者）──

export const services = mysqlTable("services", {
  id: serial("id").primaryKey(),
  nameZh: varchar("nameZh", { length: 255 }).notNull(),
  nameEn: varchar("nameEn", { length: 255 }).notNull(),
  descriptionZh: text("descriptionZh"),
  descriptionEn: text("descriptionEn"),
  durationMin: varchar("durationMin", { length: 16 }).notNull().default("60"),
  priceHkd: varchar("priceHkd", { length: 32 }).notNull(),
  active: varchar("active", { length: 8 }).notNull().default("true"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const patients = mysqlTable("patients", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 64 }).notNull(),
  language: varchar("language", { length: 8 }).notNull().default("zh"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const bookings = mysqlTable("bookings", {
  id: serial("id").primaryKey(),
  refCode: varchar("refCode", { length: 32 }).notNull(),
  patientId: bigint("patientId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => patients.id),
  serviceId: bigint("serviceId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => services.id),
  date: varchar("date", { length: 16 }).notNull(), // YYYY-MM-DD (Asia/Hong_Kong)
  time: varchar("time", { length: 8 }).notNull(), // HH:mm
  status: mysqlEnum("status", [
    "booked",
    "confirmed",
    "completed",
    "no_show",
    "cancelled",
  ])
    .default("booked")
    .notNull(),
  symptomNote: text("symptomNote"), // 症状简述，仅供医师参考
  createdVia: varchar("createdVia", { length: 16 }).notNull().default("chatbot"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const staffAccounts = mysqlTable("staffAccounts", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(), // scrypt: salt(hex):hash(hex)
  userId: bigint("userId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const appointmentReminders = mysqlTable("appointmentReminders", {
  id: serial("id").primaryKey(),
  bookingId: bigint("bookingId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => bookings.id),
  patientPhone: varchar("patientPhone", { length: 64 }).notNull(),
  sendAt: timestamp("sendAt").notNull(), // 计划发送时间（UTC）
  content: text("content").notNull(),
  status: mysqlEnum("status", ["pending", "sent", "failed", "cancelled"])
    .default("pending")
    .notNull(),
  provider: varchar("provider", { length: 32 }).notNull().default("simulate"), // simulate | twilio
  providerRef: varchar("providerRef", { length: 255 }), // 服务商回执 ID
  sentAt: timestamp("sentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const chatThreads = mysqlTable("chatThreads", {
  id: serial("id").primaryKey(),
  sessionKey: varchar("sessionKey", { length: 64 }).notNull(), // 浏览器本地会话 id（唯一性由应用保证）
  language: varchar("language", { length: 8 }).notNull().default("zh"),
  patientId: bigint("patientId", { mode: "number", unsigned: true }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const chatMessages = mysqlTable("chatMessages", {
  id: serial("id").primaryKey(),
  threadId: bigint("threadId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => chatThreads.id),
  role: mysqlEnum("role", ["user", "assistant"]).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// Example:
// export const posts = mysqlTable("posts", {
//   id: serial("id").primaryKey(),
//   title: varchar("title", { length: 255 }).notNull(),
//   content: text("content"),
//   createdAt: timestamp("created_at").notNull().defaultNow(),
// });
//
// Note: FK columns referencing a serial() PK must use:
//   bigint("columnName", { mode: "number", unsigned: true }).notNull()
