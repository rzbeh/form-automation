import { companyManager } from "./org"
import type { CompanyId, FieldType, FormTemplate } from "./types"

type SampleQuestion = { variable: string; label: string; type: FieldType; value: string; options?: string[] }
type Signature = { userId: string; title: string }
type SampleDecision = { actor: string; action: "approve" | "return" | "reject"; note: string; time: string }

type Scenario = {
  id: string
  code: string
  companyId: CompanyId
  title: string
  summary: string
  requesterId: string
  filedDay: number
  questions: SampleQuestion[]
  signers: Signature[]
  decisions?: SampleDecision[]
}

function question(variable: string, label: string, type: FieldType, value: string, options?: string[]): SampleQuestion {
  return { variable, label, type, value, options }
}

// The accounts, requests and decisions below are fictional administrative examples.
export const operationalScenarios: Scenario[] = [
  {
    id: "egg-receipt", code: "OP-1405-001", companyId: "breeder", title: "تحویل تخم نطفه‌دار به جوجه‌کشی",
    summary: "تطبیق حوالهٔ مزرعه با تعداد سینی‌های تحویلی در مرکز جوجه‌کشی.",
    requesterId: "breeder-flock", filedDay: 12,
    questions: [question("گله", "شناسه گله", "text", "گله مادر ۰۴"), question("سینی", "تعداد سینی", "number", "۹۶"), question("حواله", "شماره حواله مزرعه", "text", "م-۲۱۸"), question("روز", "تاریخ تحویل", "date", "15")],
    signers: [{ userId: "breeder-manager", title: "تأیید حواله مزرعه" }, { userId: "hatch-intake", title: "تطبیق تعداد و ثبت پذیرش" }],
    decisions: [{ actor: "breeder-manager", action: "approve", note: "تعداد سینی‌ها با حواله خروج مزرعه تطبیق دارد.", time: "09:10" }],
  },
  {
    id: "chick-placement", code: "OP-1405-002", companyId: "hatchery", title: "هماهنگی تحویل جوجه یک‌روزه",
    summary: "مرکز جوجه‌کشی ساعت تحویل را با ورودی مجتمع و سرپرست سالن هماهنگ می‌کند.",
    requesterId: "hatch-planner", filedDay: 13,
    questions: [
      question("سالن", "سالن مقصد", "select", "سالن ۲ مجتمع", ["سالن ۱ مجتمع", "سالن ۲ مجتمع", "سالن ۳ مجتمع", "سالن ۴ مجتمع", "سالن ۵ مجتمع"]),
      question("تعداد", "تعداد جوجه", "number", "۱۲۰۰۰"),
      question("نوبت", "بازه تحویل", "select", "نوبت صبح", ["نوبت صبح", "نوبت عصر", "نوبت شب"]),
      question("روز", "تاریخ تحویل", "date", "16"),
    ],
    signers: [{ userId: "hatch-manager", title: "تأیید برنامه تحویل" }, { userId: "farm-quarantine", title: "هماهنگی ورود محموله" }, { userId: "reza", title: "تأیید دریافت سالن" }],
    decisions: [{ actor: "hatch-manager", action: "approve", note: "ظرفیت تحویل برای نوبت صبح تأیید شد.", time: "10:20" }],
  },
  {
    id: "feed-dispatch", code: "OP-1405-003", companyId: "feed", title: "ارسال دان به انبار مجتمع",
    summary: "کنترل کیفیت کارخانه مجوز خروج را ثبت می‌کند و انباردار مجتمع دریافت را تأیید می‌کند.",
    requesterId: "feed-warehouse", filedDay: 13,
    questions: [question("بار", "شماره بارنامه", "text", "د-۴۱۰"), question("وزن", "وزن بار (تن)", "number", "۲۴"), question("مقصد", "سیلوی مقصد", "text", "سیلوی شماره ۳"), question("روز", "تاریخ تحویل", "date", "15")],
    signers: [{ userId: "feed-quality", title: "تأیید خروج محموله دان" }, { userId: "farm-store", title: "ثبت رسید انبار مجتمع" }],
  },
  {
    id: "feed-discrepancy", code: "OP-1405-004", companyId: "farm", title: "اعلام مغایرت محموله دان",
    summary: "انبار مجتمع اختلاف وزن را برای بررسی بارنامه و پاسخ کارخانه ثبت می‌کند.",
    requesterId: "farm-store", filedDay: 12,
    questions: [question("بار", "شماره بارنامه", "text", "د-۳۹۷"), question("اختلاف", "اختلاف وزن (کیلوگرم)", "number", "۱۲۰"), question("شرح", "شرح مغایرت", "textarea", "وزن ثبت‌شده در رسید مقصد با بارنامه کارخانه اختلاف دارد.")],
    signers: [{ userId: "feed-warehouse", title: "تطبیق باسکول و بارنامه" }, { userId: "parisa", title: "ثبت اصلاح در حساب مجتمع" }],
    decisions: [{ actor: "feed-warehouse", action: "return", note: "شماره قبض باسکول مقصد را هم در شرح مغایرت ثبت کنید.", time: "11:25" }],
  },
  {
    id: "slaughter-slot", code: "OP-1405-005", companyId: "farm", title: "رزرو نوبت کشتار",
    summary: "مجتمع برای یک گله نوبت می‌گیرد و برنامه‌ریز کشتارگاه بازه پذیرش را تأیید می‌کند.",
    requesterId: "reza", filedDay: 12,
    questions: [question("گله", "شناسه گله", "text", "گله سالن ۵"), question("تعداد", "تعداد قطعه", "number", "۸۴۰۰"), question("روز", "تاریخ پیشنهادی پذیرش", "date", "18")],
    signers: [{ userId: "kamran", title: "تأیید آمادگی مجتمع" }, { userId: "plant-planner", title: "تخصیص نوبت پذیرش" }],
    decisions: [{ actor: "kamran", action: "approve", note: "آمادگی مجتمع برای تحویل گله ثبت شد.", time: "12:10" }],
  },
  {
    id: "cold-dispatch", code: "OP-1405-006", companyId: "slaughter", title: "تحویل محصول سردخانه به پخش",
    summary: "سردخانه حواله خروج محصول بسته‌بندی‌شده را برای تخصیص خودرو به واحد پخش می‌فرستد.",
    requesterId: "plant-coldstore", filedDay: 13,
    questions: [question("حواله", "حواله خروج", "text", "س-۱۷۲"), question("مقدار", "تعداد کارتن", "number", "۱۶۰"), question("مقصد", "مقصد بار", "text", "مرکز توزیع شرق"), question("روز", "تاریخ بارگیری", "date", "15")],
    signers: [{ userId: "javad", title: "اجازه خروج از سردخانه" }, { userId: "dispatch", title: "تخصیص خودرو و تأیید تحویل" }],
    decisions: [{ actor: "javad", action: "approve", note: "حواله و تعداد کارتن‌ها با موجودی آماده ارسال تطبیق دارد.", time: "13:15" }],
  },
  {
    id: "sales-allocation", code: "OP-1405-007", companyId: "distribution", title: "تخصیص موجودی به سفارش فروش",
    summary: "فروش تعداد و نوع بسته را درخواست می‌کند و سردخانه موجودی قابل تحویل را تأیید می‌کند.",
    requesterId: "sales-orders", filedDay: 10,
    questions: [question("سفارش", "شناسه سفارش", "text", "ف-۳۲۸"), question("محصول", "محصول درخواستی", "text", "مرغ کامل بسته‌بندی"), question("مقدار", "تعداد کارتن", "number", "۹۰"), question("روز", "تاریخ تحویل", "date", "13")],
    signers: [{ userId: "sales-manager", title: "تأیید سفارش فروش" }, { userId: "plant-coldstore", title: "رزرو موجودی سردخانه" }],
    decisions: [
      { actor: "sales-manager", action: "approve", note: "سفارش مشتری تأیید شد.", time: "09:30" },
      { actor: "plant-coldstore", action: "approve", note: "۹۰ کارتن به نام سفارش کنار گذاشته شد.", time: "11:40" },
    ],
  },
  {
    id: "intercompany-settlement", code: "OP-1405-008", companyId: "distribution", title: "تطبیق صورت‌حساب بین‌شرکتی",
    summary: "فروش صورت‌حساب حمل را با رسید تحویل به حسابداری ستاد ارجاع می‌دهد.",
    requesterId: "sales-orders", filedDay: 13,
    questions: [question("سند", "شماره صورت‌حساب", "text", "ص-۹۶"), question("مبلغ", "مبلغ صورت‌حساب (تومان)", "amount", "۲۶۰۰۰۰۰۰"), question("رسید", "شماره رسید تحویل", "text", "ر-۱۷۹")],
    signers: [{ userId: "group-accounts", title: "تطبیق رسید و صورت‌حساب" }, { userId: "homayoun", title: "تأیید تسویه ستاد" }],
  },
  {
    id: "spare-part", code: "OP-1405-009", companyId: "feed", title: "درخواست خرید قطعه یدکی",
    summary: "تعمیرات کارخانه پس از تأیید مدیر، نیاز خرید قطعه را به تدارکات ستاد می‌فرستد.",
    requesterId: "feed-electrician", filedDay: 14,
    questions: [question("قطعه", "قطعه درخواستی", "text", "کنتاکتور تابلو برق"), question("تعداد", "تعداد", "number", "۲"), question("تجهیز", "شناسه تجهیز", "text", "تابلو ۰۳ خط تولید"), question("روز", "تاریخ مورد نیاز", "date", "18")],
    signers: [{ userId: "bahram", title: "تأیید نیاز کارخانه" }, { userId: "group-procurement", title: "ثبت سفارش خرید قطعه" }],
  },
  {
    id: "shift-cover", code: "OP-1405-010", companyId: "farm", title: "درخواست نیروی جایگزین شیفت",
    summary: "مجتمع درخواست پوشش شیفت را با تأیید مدیر برای منابع انسانی ستاد ارسال می‌کند.",
    requesterId: "farm-gate", filedDay: 14,
    questions: [question("پست", "پست مورد نیاز", "text", "نگهبانی ورودی"), question("شیفت", "شیفت مورد نظر", "text", "نوبت عصر"), question("روز", "تاریخ شیفت", "date", "17")],
    signers: [{ userId: "kamran", title: "تأیید برنامه شیفت مجتمع" }, { userId: "mina", title: "هماهنگی نیروی جایگزین" }],
  },
]

export function operationalForm(scenario: Scenario): FormTemplate {
  return {
    id: scenario.id, companyId: scenario.companyId, ownerId: companyManager[scenario.companyId],
    title: scenario.title, summary: scenario.summary,
    fields: scenario.questions.map(({ variable, label, type, options = [] }) => ({ id: variable, variable, label, type, required: true, options: [...options] })),
    body: [
      `درخواست «${scenario.title}» از طرف {{نام}} در {{شرکت}} در تاریخ {{امروز}} ثبت می‌شود.`,
      ...scenario.questions.map(({ label, variable }) => `${label}: {{${variable}}}`),
    ].join("\n"),
    route: scenario.signers.map(({ userId, title }) => ({ id: userId, title, userId, kind: "person", when: "always" })),
  }
}

export function adoptDeliveryChoices(form: FormTemplate): FormTemplate {
  if (form.id !== "chick-placement") return form
  const sample = operationalScenarios.find((scenario) => scenario.id === form.id)
  const fields = form.fields.map((field) => {
    const question = sample?.questions.find((question) => question.variable === field.id && question.options)
    if (!question?.options || field.type !== "text" || field.variable !== field.id || field.label !== question.label ||
        !field.required || field.options.length) return field
    return { ...field, type: question.type, options: [...question.options] }
  })
  return { ...form, fields }
}
