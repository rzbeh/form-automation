import type { CompanyId, CreatableKind } from "./types"

export type User = {
  id: string
  name: string
  title: string
  username?: string
  roleId?: string
  companyId: CompanyId
  bg: string
  fg: string
}

export type Company = {
  id: CompanyId
  name: string
  full: string
  place: string
  photoKey?: string | null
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

export type Permission = "admin" | "forms" | "reports"
export type Role = { id: string; name: string; permissions: Permission[] }
export type WorkflowSettings = { companyCeiling: number; groupCeiling: number; hiddenForms: CreatableKind[] }

const defaultSettings: WorkflowSettings = {
  companyCeiling: COMPANY_CEILING, groupCeiling: GROUP_CEILING, hiddenForms: [],
}

export type Organization = {
  workflow?: WorkflowSettings
  companies: Record<CompanyId, Company>
  companyOrder: CompanyId[]
  companyManager: Record<CompanyId, string>
  users: User[]
  roles: Role[]
}

const initialRoles: Role[] = [
  { id: "admin", name: "مدیر سامانه", permissions: ["admin", "forms", "reports"] },
  { id: "manager", name: "مدیر واحد", permissions: ["forms", "reports"] },
  { id: "publisher", name: "مسئول فرم‌ها", permissions: ["forms"] },
  { id: "employee", name: "کارمند", permissions: [] },
]

export function initialOrganization(): Organization {
  return {
    companies, companyOrder, companyManager, roles: initialRoles,
    users: users.map((user) => ({ ...user, roleId: user.id === companyManager.holding ? "admin"
      : managesCompany(user) ? "manager" : /مدیر|معاون|دبیرخانه/.test(user.title) ? "publisher" : "employee" })),
  }
}

export function makeDirectory(organization: Organization) {
  const people = new Map(organization.users.map((user) => [user.id, user]))
  const roles = new Map(organization.roles.map((role) => [role.id, role]))
  return {
    ...organization,
    workflow: organization.workflow ?? defaultSettings,
    userById: (id: string) => people.get(id),
    actorName: (id: string) => id === "system" ? "سامانه" : people.get(id)?.name ?? "کاربر",
    hasPermission: (user: User, permission: Permission) => roles.get(people.get(user.id)?.roleId ?? "")?.permissions.includes(permission) ?? false,
  }
}

export type Directory = ReturnType<typeof makeDirectory>
export const defaultDirectory = makeDirectory(initialOrganization())

export type OrganizationChange =
  | { kind: "workflow"; settings: WorkflowSettings }
  | { kind: "role"; role: Role }
  | { kind: "user"; user: User; password?: string }
  | { kind: "company"; company: Company; managerId: string; photo?: string | null }

export function changeOrganization(organization: Organization, change: OrganizationChange): Organization | string {
  function upsert<T extends { id: string }>(items: T[], item: T) {
    return items.some((entry) => entry.id === item.id) ? items.map((entry) => entry.id === item.id ? item : entry) : [...items, item]
  }

  if (change.kind === "workflow") {
    const { companyCeiling, groupCeiling } = change.settings
    if (!Number.isSafeInteger(companyCeiling) || !Number.isSafeInteger(groupCeiling) || companyCeiling <= 0 || groupCeiling <= companyCeiling) {
      return "سقف شرکت باید مثبت و کمتر از سقف گروه باشد. هر دو مبلغ را به تومان وارد کنید."
    }
    return { ...organization, workflow: change.settings }
  }

  if (change.kind === "company") {
    const { company, managerId } = change
    const oldManager = organization.companyManager[company.id]
    if (company.name.trim().length < 2 || company.full.trim().length < 2) return "نام کوتاه و نام کامل واحد را وارد کنید."
    if (managerId && !organization.users.some((user) => user.id === managerId && user.companyId === company.id)) return "مدیر باید از کارکنان همان واحد باشد."
    if (oldManager && !managerId) return "مدیر جایگزین واحد را انتخاب کنید."
    return {
      ...organization, companies: { ...organization.companies, [company.id]: company },
      companyOrder: organization.companies[company.id] ? organization.companyOrder : [...organization.companyOrder, company.id],
      companyManager: { ...organization.companyManager, [company.id]: managerId },
    }
  }
  if (change.kind === "role" && change.role.name.trim().length < 2) return "نام نقش را وارد کنید."
  if (change.kind === "user") {
    const { user } = change
    if (user.name.trim().length < 2 || user.title.trim().length < 2) return "نام و سمت کاربر را وارد کنید."
    if (!organization.companies[user.companyId] || !organization.roles.some((role) => role.id === user.roleId)) return "واحد و نقش کاربر را مشخص کنید."
    if (organization.companyOrder.some((id) => organization.companyManager[id] === user.id && id !== user.companyId)) return "پیش از جابه‌جایی مدیر، جایگزین او را در واحد مبدأ تعیین کنید."
  }
  const next = change.kind === "role" ? { ...organization, roles: upsert(organization.roles, change.role) }
    : { ...organization, users: upsert(organization.users, change.user) }
  const directory = makeDirectory(next)
  if (!next.users.some((user) => directory.hasPermission(user, "admin"))) return "حداقل یک کاربر باید دسترسی مدیریت سامانه داشته باشد."
  return next
}
