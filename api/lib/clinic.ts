// 诊所业务规则（单人诊所）—— 营业时间与可用时段计算
// 时区固定为香港时间（Asia/Hong_Kong, UTC+8）

export const ClinicInfo = {
  nameZh: "智明中医诊疗中心",
  nameEn: "Chi Ming Chinese Medicine Centre",
  addressZh: "香港九龙旺角示例街 1 号 2 楼（请替换为实际地址）",
  addressEn: "1/F, 1 Example Street, Mong Kok, Kowloon, Hong Kong (replace with real address)",
  phone: "+852 2345 6789（请替换）",
  // 营业时间：周二至周六，午市 + 晚市；周日、周一休息
  hours: [
    { days: [2, 3, 4, 5, 6], label: "Tue – Sat", open: "10:00", close: "13:00" },
    { days: [2, 3, 4, 5, 6], label: "Tue – Sat", open: "14:00", close: "19:00" },
  ],
  closedDays: [0, 1], // Sun, Mon
  slotStepMin: 30,
  maxAdvanceDays: 30, // 最多提前 30 天预约
} as const;

export function hkNow(): Date {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Hong_Kong" }));
}

export function hkDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function hkDateFromStr(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function weekdayOf(dateStr: string): number {
  return hkDateFromStr(dateStr).getDay();
}

export function isOpenDay(dateStr: string): boolean {
  return !(ClinicInfo.closedDays as readonly number[]).includes(weekdayOf(dateStr));
}

// 某一天的营业时段列表 ["10:00-13:00", "14:00-19:00"]，休息日返回 []
export function openWindows(dateStr: string): { open: string; close: string }[] {
  const wd = weekdayOf(dateStr);
  return ClinicInfo.hours
    .filter((h) => (h.days as readonly number[]).includes(wd))
    .map((h) => ({ open: h.open, close: h.close }));
}

export function isDateBookable(dateStr: string): boolean {
  if (!isOpenDay(dateStr)) return false;
  const today = hkDateStr(hkNow());
  if (dateStr < today) return false;
  const max = hkDateStr(
    new Date(hkNow().getFullYear(), hkNow().getMonth(), hkNow().getDate() + ClinicInfo.maxAdvanceDays),
  );
  return dateStr <= max;
}

// 该日期所有起始时间点（HH:mm），供占用过滤
export function allStartTimes(dateStr: string, durationMin: number): string[] {
  const out: string[] = [];
  for (const w of openWindows(dateStr)) {
    const [oh, om] = w.open.split(":").map(Number);
    const [ch, cm] = w.close.split(":").map(Number);
    const openMin = oh * 60 + om;
    const closeMin = ch * 60 + cm;
    for (let t = openMin; t + durationMin <= closeMin; t += ClinicInfo.slotStepMin) {
      out.push(`${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`);
    }
  }
  return out;
}

// 占用区间是否重叠（同一天内，分钟）
export function overlaps(aStart: number, aDur: number, bStart: number, bDur: number): boolean {
  return aStart < bStart + bDur && bStart < aStart + aDur;
}

export function toMin(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
