import { getDb } from "../api/queries/connection";
import { hashPassword } from "../api/lib/staff-password";
import { eq } from "drizzle-orm";
import { services, staffAccounts, users } from "./schema";

async function seed() {
  const db = getDb();
  console.log("Seeding database...");

  // 职员账号（后台登录用）
  const staffUserUnionId = "staff:1";
  let staffUser = (
    await db.select().from(users).where(eq(users.unionId, staffUserUnionId))
  )[0];
  if (!staffUser) {
    await db.insert(users).values({
      unionId: staffUserUnionId,
      name: "智明诊所管理员",
      role: "admin",
    });
    staffUser = (await db.select().from(users).where(eq(users.unionId, staffUserUnionId)))[0];
    console.log("Staff user created.");
  }
  const existingAccount = (
    await db.select().from(staffAccounts).where(eq(staffAccounts.username, "admin"))
  )[0];
  if (!existingAccount) {
    await db.insert(staffAccounts).values({
      username: "admin",
      passwordHash: hashPassword("zhiming2026"),
      userId: staffUser.id,
    });
    console.log("Staff account 'admin' created (password: zhiming2026 — please change it).");
  }

  const existing = await db.select({ id: services.id }).from(services).limit(1);
  if (existing.length > 0) {
    console.log("Services already seeded, skipping.");
    process.exit(0);
  }

  await db.insert(services).values([
    {
      nameZh: "针灸",
      nameEn: "Acupuncture",
      descriptionZh: "针对痛症、失眠、消化不良等，单次约 45–60 分钟。",
      descriptionEn: "For pain, insomnia, digestive issues. Approx. 45–60 min per session.",
      durationMin: "60",
      priceHkd: "600",
    },
    {
      nameZh: "推拿 / 正骨",
      nameEn: "Tuina / Bone-setting",
      descriptionZh: "肩颈腰背痛症调理，单次约 60 分钟。",
      descriptionEn: "Neck, shoulder and back pain relief. Approx. 60 min per session.",
      durationMin: "60",
      priceHkd: "700",
    },
    {
      nameZh: "中药调理（初诊含诊金）",
      nameEn: "Herbal Consultation (first visit incl. consultation)",
      descriptionZh: "望闻问切后开具处方，药费另计。初诊约 60 分钟。",
      descriptionEn: "Full consultation with personalised prescription; herbs billed separately. First visit approx. 60 min.",
      durationMin: "60",
      priceHkd: "800",
    },
    {
      nameZh: "中药调理（复诊）",
      nameEn: "Herbal Consultation (follow-up)",
      descriptionZh: "复诊调方，约 30 分钟。",
      descriptionEn: "Follow-up prescription adjustment. Approx. 30 min.",
      durationMin: "30",
      priceHkd: "400",
    },
    {
      nameZh: "拔罐 / 刮痧",
      nameEn: "Cupping / Gua Sha",
      descriptionZh: "祛湿排毒，单次约 30 分钟。",
      descriptionEn: "Detox and relaxation. Approx. 30 min per session.",
      durationMin: "30",
      priceHkd: "350",
    },
  ]);

  console.log("Done.");
  process.exit(0);
}

seed();
