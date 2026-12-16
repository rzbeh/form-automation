import type { DeskCompany } from "./nami-companies"

export const originalAccounts = [
  { id: "reza", username: "farm", password: "Farm-4178", name: "رضا مرادی", companyId: "farm", sign: "ر. مرادی" },
  { id: "bahram", username: "feed", password: "Feed-4178", name: "بهرام قاسمی", companyId: "feed", sign: "ب. قاسمی" },
  { id: "hatch-manager", username: "hatch", password: "Hatch-4178", name: "پویا رستمی", companyId: "hatchery", sign: "پ. رستمی" },
  { id: "javad", username: "plant", password: "Plant-4178", name: "جواد صالحی", companyId: "slaughter", sign: "ج. صالحی" },
  { id: "amirhossein", username: "holding", password: "Holding-4178", name: "جعفر میرزایی", companyId: "holding", sign: "ج. میرزایی" },
] as const

// Fictional delegates only. No personal records are taken from the filings.
function delegate(companyId: DeskCompany, name: string, title: string) {
  return {
    id: "demo-" + companyId, companyId, name, title, username: companyId,
    password: companyId[0].toUpperCase() + companyId.slice(1) + "-4178",
    sign: name[0] + ". " + name.slice(name.indexOf(" ") + 1),
  }
}

export const delegates = [
  delegate("setareh", "نازنین توکلی", "مدیر زنجیره تأمین"),
  delegate("breeder", "کامران نظری", "مدیر مزرعه مرغ مادر"),
  delegate("mina", "الهام زمانی", "مدیر پرورش"),
  delegate("arad", "کیوان سلیمی", "سرپرست سالن‌ها"),
  delegate("mahsan", "شیما راد", "مسئول تدارکات تعاونی"),
  delegate("persian", "فرهاد اکبری", "مدیر مرغداری"),
  delegate("khazar", "مونا عسگری", "مدیر خدمات کشاورزی"),
  delegate("peygard", "حسین مهدوی", "مسئول حمل"),
  delegate("chagh", "حامد فتحی", "مدیر مزرعه"),
  delegate("sarma", "احسان شاکری", "مدیر سردخانه"),
  delegate("daneh", "حمید فراهانی", "مدیر سیلو"),
  delegate("touska", "علی بابایی", "مدیر انبار غلات"),
  delegate("silo", "سارا صالحی", "مسئول باسکول"),
  delegate("afra", "آرش نوری", "مدیر تولید کشاورزی"),
  delegate("ahoora", "نگین کریمی", "مدیر خرید"),
  delegate("rahnavard", "نیما صادقی", "مسئول ترخیص"),
  delegate("doostan", "نگار شعبانی", "مدیر صادرات"),
  delegate("recycling", "امید عابدی", "مدیر بازیافت"),
  delegate("rose", "پریسا حیدری", "مدیر خدمات رفاهی"),
]
export const demoAccounts = [...originalAccounts, ...delegates]
