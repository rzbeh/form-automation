import type { CompanyId } from "./types"

export type User = {
  id: string
  name: string
  title: string
  companyId: CompanyId
  bg: string
  fg: string
}

export type Company = {
  id: CompanyId
  name: string
  full: string
  place: string
}

export const companies: Record<CompanyId, Company> = {
  holding: {
    id: "holding",
    name: "ستاد هلدینگ",
    full: "هلدینگ نامی طیور",
    place: "دفتر مرکزی",
  },
  farm: {
    id: "farm",
    name: "مجتمع گوشتی",
    full: "مجتمع مرغ گوشتی نامی",
    place: "واحد پرورش",
  },
  feed: {
    id: "feed",
    name: "کارخانه خوراک",
    full: "کارخانه خوراک دام و طیور نامی",
    place: "واحد تولید دان",
  },
  breeder: { id: "breeder", name: "مرغ مادر", full: "واحد مرغ مادر", place: "مزرعه مرغ مادر" },
  hatchery: { id: "hatchery", name: "جوجه‌کشی", full: "مرکز جوجه‌کشی", place: "پذیرش تخم و تحویل جوجه" },
  distribution: { id: "distribution", name: "فروش و پخش", full: "واحد فروش و پخش سرد", place: "سفارش و حمل سرد" },
  slaughter: {
    id: "slaughter",
    name: "کشتارگاه",
    full: "کشتارگاه صنعتی نامی",
    place: "واحد کشتار",
  },
}

export const companyOrder: CompanyId[] = ["holding", "breeder", "hatchery", "feed", "farm", "slaughter", "distribution"]

export const companyManager: Record<CompanyId, string> = {
  hatchery: "hatch-manager", distribution: "sales-manager",
  breeder: "breeder-manager", farm: "kamran", feed: "bahram", slaughter: "javad", holding: "amirhossein",
}

export function managesCompany(user: User) {
  return companyManager[user.companyId] === user.id
}

export const users: User[] = [
  { id: "sara", name: "سارا کیانی", title: "کارگر سالن ۲", companyId: "farm", bg: "#f6e7ec", fg: "#7a3148" },
  { id: "reza", name: "رضا مرادی", title: "سرپرست سالن ۲", companyId: "farm", bg: "#e7eef8", fg: "#1d4e86" },
  { id: "kamran", name: "کامران شریفی", title: "مدیر مجتمع گوشتی", companyId: "farm", bg: "#eceae4", fg: "#3f3a32" },
  { id: "elham", name: "الهام جعفری", title: "مسئول تغذیه", companyId: "farm", bg: "#e7f3ee", fg: "#0f6b45" },
  { id: "niloofar", name: "نیلوفر اسدی", title: "دامپزشک مجتمع", companyId: "farm", bg: "#f8efe4", fg: "#8a5a12" },
  { id: "parisa", name: "پریسا نعمتی", title: "مسئول مالی مجتمع", companyId: "farm", bg: "#f3e8f6", fg: "#7a3472" },
  { id: "kianoush", name: "کیانوش مرادی", title: "مسئول تدارکات", companyId: "farm", bg: "#e8eef2", fg: "#245066" },
  { id: "feed-office", name: "کارمند نمونه کارخانه", title: "کارمند دفتر کارخانه", companyId: "feed", bg: "#efe8dc", fg: "#6a4b22" },
  { id: "slaughter-office", name: "کارمند نمونه کشتارگاه", title: "کارمند دفتر کشتارگاه", companyId: "slaughter", bg: "#f8e8e4", fg: "#8a3d2f" },
  { id: "breeder-office", name: "کارمند نمونه مرغ مادر", title: "کارمند دفتر مزرعه", companyId: "breeder", bg: "#e7f3ee", fg: "#0f6b45" },
  { id: "breeder-manager", name: "مسئول نمونه مرغ مادر", title: "مدیر واحد مرغ مادر", companyId: "breeder", bg: "#e7f3ee", fg: "#0f6b45" },
  { id: "bahram", name: "بهرام قاسمی", title: "مدیر کارخانه خوراک", companyId: "feed", bg: "#efe8dc", fg: "#6a4b22" },
  { id: "javad", name: "جواد صالحی", title: "مدیر کشتارگاه", companyId: "slaughter", bg: "#f8e8e4", fg: "#8a3d2f" },
  { id: "homayoun", name: "همایون راد", title: "معاون مالی", companyId: "holding", bg: "#e8e8f4", fg: "#33336e" },
  { id: "shahram", name: "شهرام نیک‌پور", title: "معاون بازرگانی", companyId: "holding", bg: "#e5f0ea", fg: "#1d5c40" },
  { id: "amirhossein", name: "امیرحسین نامی", title: "مدیرعامل هلدینگ", companyId: "holding", bg: "#171717", fg: "#f5f5f5" },
  { id: "mina", name: "مینا توکلی", title: "دبیرخانه و منابع انسانی", companyId: "holding", bg: "#f7e7dc", fg: "#8a4b28" },
  { id: "breeder-flock", name: "مریم کاویانی", title: "سالندار مرغ مادر و مسئول ثبت گله", companyId: "breeder", bg: "#e7f3ee", fg: "#0f6b45" },
  { id: "hatch-manager", name: "پویا رستمی", title: "مدیر جوجه‌کشی", companyId: "hatchery", bg: "#e0f0ef", fg: "#245752" },
  { id: "hatch-intake", name: "لیلا عسگری", title: "مسئول پذیرش تخم نطفه‌دار", companyId: "hatchery", bg: "#e0f0ef", fg: "#245752" },
  { id: "hatch-planner", name: "حسام رضایی", title: "کارشناس برنامه‌ریزی و تحویل جوجه", companyId: "hatchery", bg: "#e0f0ef", fg: "#245752" },
  { id: "feed-quality", name: "نگار فراهانی", title: "کارشناس کنترل کیفیت دان", companyId: "feed", bg: "#efe8dc", fg: "#6a4b22" },
  { id: "feed-electrician", name: "سامان نوری", title: "کارشناس برق صنعتی", companyId: "feed", bg: "#efe8dc", fg: "#6a4b22" },
  { id: "feed-warehouse", name: "مجید کریمی", title: "انباردار مواد اولیه و محصول", companyId: "feed", bg: "#efe8dc", fg: "#6a4b22" },
  { id: "farm-store", name: "ناصر احمدی", title: "انباردار مجتمع", companyId: "farm", bg: "#e7eef8", fg: "#1d4e86" },
  { id: "farm-gate", name: "آرش بهرامی", title: "نگهبان ورودی مجتمع", companyId: "farm", bg: "#e7eef8", fg: "#1d4e86" },
  { id: "farm-quarantine", name: "مهسا طالبی", title: "مسئول قرنطینه و هماهنگی ورود", companyId: "farm", bg: "#e7eef8", fg: "#1d4e86" },
  { id: "plant-planner", name: "الهه زمانی", title: "مسئول برنامه‌ریزی کشتار", companyId: "slaughter", bg: "#f8e8e4", fg: "#8a3d2f" },
  { id: "plant-coldstore", name: "فرهاد رفیعی", title: "مسئول بسته‌بندی و سردخانه", companyId: "slaughter", bg: "#f8e8e4", fg: "#8a3d2f" },
  { id: "sales-manager", name: "آزاده امینی", title: "مدیر فروش و پخش", companyId: "distribution", bg: "#fff0ce", fg: "#73521c" },
  { id: "sales-orders", name: "هانیه صالحی", title: "کارشناس سفارشات فروش", companyId: "distribution", bg: "#fff0ce", fg: "#73521c" },
  { id: "dispatch", name: "آرمان توکلی", title: "مسئول ناوگان و پخش سرد", companyId: "distribution", bg: "#fff0ce", fg: "#73521c" },
  { id: "group-procurement", name: "شقایق میرزایی", title: "کارشناس خرید ستاد", companyId: "holding", bg: "#f7e7dc", fg: "#8a4b28" },
  { id: "group-accounts", name: "بهزاد بهشتی", title: "حسابدار تسویه بین‌شرکتی", companyId: "holding", bg: "#f7e7dc", fg: "#8a4b28" },
]

const byId = new Map(users.map((user) => [user.id, user]))

export function userById(id: string): User | undefined {
  return byId.get(id)
}

export function actorName(id: string): string {
  if (id === "system") return "سامانه"
  return byId.get(id)?.name ?? "کاربر"
}

export function personMark(name: string): string {
  const [first = ""] = name.split(" ")
  return first.slice(0, 2)
}

export const COMPANY_CEILING = 200_000_000
export const GROUP_CEILING = 500_000_000
