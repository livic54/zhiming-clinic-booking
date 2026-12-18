import { getDb } from "../api/queries/connection";
import { hashPassword } from "../api/lib/staff-password";
import { eq } from "drizzle-orm";
import { services, staffAccounts, users } from "./schema";

const catalog = [
  // 内科服務
  { nameZh: "診金", nameEn: "Consultation Fee", descriptionZh: "中醫內科診症費用。", descriptionEn: "Chinese medicine consultation fee.", durationMin: "—", priceHkd: "150" },
  { nameZh: "每日中藥費（農本方）", nameEn: "Daily Herbal Medicine (Nong's)", descriptionZh: "名貴藥材另算。", descriptionEn: "Premium herbs are charged separately.", durationMin: "—", priceHkd: "100/天" },
  { nameZh: "內科6日藥連診金", nameEn: "Internal Medicine Consultation + 6 Days of Herbs", descriptionZh: "包括診金及6日中藥。", descriptionEn: "Includes consultation and six days of herbal medicine.", durationMin: "60", priceHkd: "700" },
  { nameZh: "網上視診診金", nameEn: "Online Video Consultation", descriptionZh: "網上視診診金，藥費另計。", descriptionEn: "Video consultation fee; medication is charged separately.", durationMin: "30", priceHkd: "100" },
  // 針灸及調理
  { nameZh: "針灸＋紅外照燈", nameEn: "Acupuncture + Infrared Lamp", descriptionZh: "所有針灸治療買5贈1。", descriptionEn: "Buy 5 acupuncture treatments, get 1 free.", durationMin: "60", priceHkd: "430" },
  { nameZh: "針刺局部松解（不留針）", nameEn: "Localised Acupuncture Release (No Retained Needles)", descriptionZh: "所有針灸治療買5贈1。", descriptionEn: "Buy 5 acupuncture treatments, get 1 free.", durationMin: "30", priceHkd: "230" },
  { nameZh: "拔罐", nameEn: "Cupping", descriptionZh: "所有針灸治療買5贈1。", descriptionEn: "Buy 5 acupuncture treatments, get 1 free.", durationMin: "30", priceHkd: "230" },
  { nameZh: "艾灸溫陽罐", nameEn: "Moxibustion Warming Cupping", descriptionZh: "首次體驗價 HK$330。所有針灸治療買5贈1。", descriptionEn: "First trial HK$330. Buy 5 acupuncture treatments, get 1 free.", durationMin: "45", priceHkd: "380" },
  { nameZh: "走罐", nameEn: "Moving Cupping", descriptionZh: "所有針灸治療買5贈1。", descriptionEn: "Buy 5 acupuncture treatments, get 1 free.", durationMin: "30", priceHkd: "430" },
  { nameZh: "刺絡放血", nameEn: "Pricking Bloodletting Therapy", descriptionZh: "所有針灸治療買5贈1。", descriptionEn: "Buy 5 acupuncture treatments, get 1 free.", durationMin: "30", priceHkd: "330" },
  { nameZh: "耳穴", nameEn: "Auricular Acupuncture", descriptionZh: "所有針灸治療買5贈1。", descriptionEn: "Buy 5 acupuncture treatments, get 1 free.", durationMin: "30", priceHkd: "150" },
  { nameZh: "皮內針", nameEn: "Intradermal Needling", descriptionZh: "所有針灸治療買5贈1。", descriptionEn: "Buy 5 acupuncture treatments, get 1 free.", durationMin: "30", priceHkd: "150" },
  { nameZh: "內科調理針灸組合", nameEn: "Internal Wellness Acupuncture Package", descriptionZh: "針灸＋紅外照燈＋皮內針＋耳穴。買5贈1。", descriptionEn: "Acupuncture, infrared lamp, intradermal needling and auricular acupuncture. Buy 5, get 1 free.", durationMin: "60", priceHkd: "600" },
  { nameZh: "痛症治療組合", nameEn: "Pain Management Treatment Package", descriptionZh: "針灸＋紅外照燈＋電針＋拔罐＋手法拉伸＋耳穴。買5贈1。", descriptionEn: "Acupuncture, infrared lamp, electroacupuncture, cupping, manual stretching and auricular acupuncture. Buy 5, get 1 free.", durationMin: "60", priceHkd: "660" },
  // 推拿治療
  { nameZh: "痛症手法治療（15分鐘）", nameEn: "Pain Relief Manual Therapy (15 min)", descriptionZh: "包括關節鬆動及拉伸。首次體驗價 HK$180；診金半價；買5贈1。", descriptionEn: "Includes joint mobilisation and stretching. First trial HK$180; 50% off consultation; buy 5, get 1 free.", durationMin: "15", priceHkd: "280" },
  { nameZh: "腹部推拿（15分鐘）", nameEn: "Abdominal Tuina (15 min)", descriptionZh: "首次體驗價 HK$180；診金半價；買5贈1。", descriptionEn: "First trial HK$180; 50% off consultation; buy 5, get 1 free.", durationMin: "15", priceHkd: "280" },
  { nameZh: "頭部撥筋推拿（15分鐘）", nameEn: "Head Meridian Tuina (15 min)", descriptionZh: "首次體驗價 HK$180；診金半價；買5贈1。", descriptionEn: "First trial HK$180; 50% off consultation; buy 5, get 1 free.", durationMin: "15", priceHkd: "280" },
  { nameZh: "中醫穴位推拿（手法放鬆）", nameEn: "Chinese Acupoint Tuina (Relaxation)", descriptionZh: "30／45／60分鐘。首次體驗價 HK$430；診金半價；買5贈1。", descriptionEn: "30 / 45 / 60 min. First trial HK$430; 50% off consultation; buy 5, get 1 free.", durationMin: "30/45/60", priceHkd: "380/480/580" },
  { nameZh: "痛症舒緩推拿", nameEn: "Pain Relief Tuina", descriptionZh: "包括物理治療手法、關節鬆動術及拉伸等；30／45／60分鐘。首次體驗價 HK$430；診金半價；買5贈1。", descriptionEn: "Includes manual therapy, joint mobilisation and stretching; 30 / 45 / 60 min. First trial HK$430; 50% off consultation; buy 5, get 1 free.", durationMin: "30/45/60", priceHkd: "430/530/630" },
  { nameZh: "磁叉經絡按摩（60分鐘）", nameEn: "Magnetic Meridian Massage (60 min)", descriptionZh: "免診金。首次體驗價 HK$430；買5贈1。", descriptionEn: "Consultation fee waived. First trial HK$430; buy 5, get 1 free.", durationMin: "60", priceHkd: "680" },
  { nameZh: "筋膜刀", nameEn: "Fascial Tool Therapy", descriptionZh: "首次體驗價 HK$330；診金半價；買5贈1。", descriptionEn: "First trial HK$330; 50% off consultation; buy 5, get 1 free.", durationMin: "30", priceHkd: "430" },
  { nameZh: "刮痧", nameEn: "Gua Sha", descriptionZh: "首次體驗價 HK$330；診金半價；買5贈1。", descriptionEn: "First trial HK$330; 50% off consultation; buy 5, get 1 free.", durationMin: "30", priceHkd: "430" },
  { nameZh: "小兒推拿", nameEn: "Paediatric Tuina", descriptionZh: "首次體驗價 HK$330；診金半價；買5贈1。", descriptionEn: "First trial HK$330; 50% off consultation; buy 5, get 1 free.", durationMin: "30", priceHkd: "430" },
  // 美容養顏／頭皮調理
  { nameZh: "減肥埋線", nameEn: "Weight Management Thread Embedding", descriptionZh: "首次體驗價 HK$830。", descriptionEn: "First trial HK$830.", durationMin: "60", priceHkd: "930" },
  { nameZh: "美容針灸", nameEn: "Facial Acupuncture", descriptionZh: "首次體驗價 HK$430。", descriptionEn: "First trial HK$430.", durationMin: "60", priceHkd: "530" },
  { nameZh: "美容針灸＋全身針灸（免診金）", nameEn: "Facial + Full-body Acupuncture (Consultation Included)", descriptionZh: "免診金。", descriptionEn: "Consultation fee waived.", durationMin: "75", priceHkd: "960" },
  { nameZh: "頭皮針灸", nameEn: "Scalp Acupuncture", descriptionZh: "頭皮調理療程。", descriptionEn: "Scalp care treatment.", durationMin: "45", priceHkd: "430" },
  { nameZh: "頭皮微針＋精華導入", nameEn: "Scalp Microneedling + Serum Infusion", descriptionZh: "首次體驗價 HK$680。", descriptionEn: "First trial HK$680.", durationMin: "60", priceHkd: "830" },
  { nameZh: "頭皮梅花針＋精華導入", nameEn: "Plum Blossom Scalp Needling + Serum Infusion", descriptionZh: "首次體驗價 HK$430。", descriptionEn: "First trial HK$430.", durationMin: "45", priceHkd: "530" },
  // 美容儀器
  { nameZh: "黃金微針＋水光導入", nameEn: "Gold Microneedling + Hydrating Infusion", descriptionZh: "首次體驗價 HK$3,000；買3送1。", descriptionEn: "First trial HK$3,000; buy 3, get 1 free.", durationMin: "60", priceHkd: "4000" },
  { nameZh: "韓版超聲刀", nameEn: "Korean Ultrasound Lifting", descriptionZh: "首次體驗價 HK$2,250；買3送1。", descriptionEn: "First trial HK$2,250; buy 3, get 1 free.", durationMin: "60", priceHkd: "3000" },
] as const;

async function seed() {
  const db = getDb();
  console.log("Seeding database...");

  const staffUserUnionId = "staff:1";
  let staffUser = (await db.select().from(users).where(eq(users.unionId, staffUserUnionId)))[0];
  if (!staffUser) {
    await db.insert(users).values({ unionId: staffUserUnionId, name: "智明诊所管理员", role: "admin" });
    staffUser = (await db.select().from(users).where(eq(users.unionId, staffUserUnionId)))[0];
    console.log("Staff user created.");
  }
  const existingAccount = (await db.select().from(staffAccounts).where(eq(staffAccounts.username, "admin")))[0];
  if (!existingAccount) {
    await db.insert(staffAccounts).values({ username: "admin", passwordHash: await hashPassword("zhiming2026"), userId: staffUser.id });
    console.log("Staff account 'admin' created (please change the default password).");
  }

  const existingServices = await db.select().from(services);
  for (const item of catalog) {
    const values = { ...item, active: "true" };
    const current = existingServices.find((s) => s.nameZh === item.nameZh);
    if (current) {
      await db.update(services).set(values).where(eq(services.id, current.id));
    } else {
      await db.insert(services).values(values);
    }
  }

  // 舊示例項目不刪除，避免影響歷史預約；只下架。
  const currentNames = new Set<string>(catalog.map((s) => s.nameZh));
  for (const old of existingServices) {
    if (!currentNames.has(old.nameZh) && old.active === "true") {
      await db.update(services).set({ active: "false" }).where(eq(services.id, old.id));
    }
  }

  console.log(`Done. ${catalog.length} price-list items synced.`);
  process.exit(0);
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
