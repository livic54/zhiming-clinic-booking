-- 智明中医诊疗中心预约系统 — D1 (SQLite) 初始化建表
-- 与 db/schema.ts 对应；时间戳统一为 unixepoch 秒（drizzle integer timestamp 模式）

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  unionId TEXT NOT NULL UNIQUE,
  name TEXT,
  email TEXT,
  avatar TEXT,
  role TEXT NOT NULL DEFAULT 'user',
  createdAt INTEGER NOT NULL DEFAULT (unixepoch()),
  updatedAt INTEGER NOT NULL DEFAULT (unixepoch()),
  lastSignInAt INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nameZh TEXT NOT NULL,
  nameEn TEXT NOT NULL,
  descriptionZh TEXT,
  descriptionEn TEXT,
  durationMin TEXT NOT NULL DEFAULT '60',
  priceHkd TEXT NOT NULL,
  active TEXT NOT NULL DEFAULT 'true',
  createdAt INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS patients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'zh',
  notes TEXT,
  createdAt INTEGER NOT NULL DEFAULT (unixepoch()),
  updatedAt INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  refCode TEXT NOT NULL,
  patientId INTEGER NOT NULL REFERENCES patients(id),
  serviceId INTEGER NOT NULL REFERENCES services(id),
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'booked',
  symptomNote TEXT,
  createdVia TEXT NOT NULL DEFAULT 'chatbot',
  createdAt INTEGER NOT NULL DEFAULT (unixepoch()),
  updatedAt INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS staffAccounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  passwordHash TEXT NOT NULL,
  userId INTEGER NOT NULL REFERENCES users(id),
  createdAt INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS appointmentReminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bookingId INTEGER NOT NULL REFERENCES bookings(id),
  patientPhone TEXT NOT NULL,
  sendAt INTEGER NOT NULL,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  provider TEXT NOT NULL DEFAULT 'simulate',
  providerRef TEXT,
  sentAt INTEGER,
  createdAt INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS chatThreads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sessionKey TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'zh',
  patientId INTEGER,
  createdAt INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS chatMessages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  threadId INTEGER NOT NULL REFERENCES chatThreads(id),
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  createdAt INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(date);
CREATE INDEX IF NOT EXISTS idx_bookings_patient ON bookings(patientId);
CREATE INDEX IF NOT EXISTS idx_reminders_status_sendat ON appointmentReminders(status, sendAt);
CREATE INDEX IF NOT EXISTS idx_chatthreads_session ON chatThreads(sessionKey);
CREATE INDEX IF NOT EXISTS idx_chatmessages_thread ON chatMessages(threadId);
