export type ServiceCategory = "internal" | "acupuncture" | "tuina" | "beauty" | "device";

const NON_BOOKABLE = new Set(["診金", "每日中藥費（農本方）"]);

const TUINA = new Set([
  "痛症手法治療（15分鐘）",
  "腹部推拿（15分鐘）",
  "頭部撥筋推拿（15分鐘）",
  "中醫穴位推拿（手法放鬆）",
  "痛症舒緩推拿",
  "磁叉經絡按摩（60分鐘）",
  "筋膜刀",
  "刮痧",
  "小兒推拿",
]);

const BEAUTY = new Set([
  "減肥埋線",
  "美容針灸",
  "美容針灸＋全身針灸（免診金）",
  "頭皮針灸",
  "頭皮微針＋精華導入",
  "頭皮梅花針＋精華導入",
]);

const DEVICE = new Set(["黃金微針＋水光導入", "韓版超聲刀"]);
const INTERNAL = new Set(["診金", "每日中藥費（農本方）", "內科6日藥連診金", "網上視診診金"]);

export function isBookableService(nameZh: string): boolean {
  return !NON_BOOKABLE.has(nameZh);
}

export function serviceCategory(nameZh: string): ServiceCategory {
  if (INTERNAL.has(nameZh)) return "internal";
  if (TUINA.has(nameZh)) return "tuina";
  if (BEAUTY.has(nameZh)) return "beauty";
  if (DEVICE.has(nameZh)) return "device";
  return "acupuncture";
}
