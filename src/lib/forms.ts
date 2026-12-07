import { day, formatJalali, formatToman, fromFaDigits, parseAmount, toFa, type Jalali } from "./dates"
import { companies, COMPANY_CEILING, GROUP_CEILING, userById, type User } from "./org"
import type { CompanyId, FormField, FormTemplate, RouteRule, Step } from "./types"
import { createCustomLetter, makeStep, type Result } from "./workflow"

export const SYSTEM_VARIABLES = ["نام", "سمت", "شرکت", "امروز"] as const

const MANAGER: Record<CompanyId, string> = {
  farm: "kamran",
  feed: "bahram",
  slaughter: "javad",
  holding: "amirhossein",
}

const VAR_NAME = /^[\u0600-\u06FFa-zA-Z][\u0600-\u06FFa-zA-Z0-9]*$/

export function canBuildForms(userId: string): boolean {
  const user = userById(userId)
  if (!user) return false
  return /مدیر|معاون|دبیرخانه/.test(user.title)
}

export function canEditForm(user: User, form: FormTemplate): boolean {
  if (!canBuildForms(user.id)) return false
  if (user.companyId === "holding") return true
  return form.companyId === user.companyId
}

export function canFileForm(form: FormTemplate, user: User): boolean {
  return form.companyId === "all" || form.companyId === user.companyId
}

export function tokensIn(body: string): string[] {
  return [...body.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)].map((match) => match[1]?.trim() ?? "")
}

export function renderTemplate(body: string, vars: Record<string, string>): string {
  return body.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, key: string) => {
    const value = vars[key.trim()]
    return value && value.trim() ? value : "—"
  })
}

export function routeSummary(form: FormTemplate): string {
  return form.route
    .map((rule) => {
      if (rule.when === "above-company") return `${rule.title} (بالای سقف شرکت)`
      if (rule.when === "above-group") return `${rule.title} (بالای سقف گروه)`
      return rule.title
    })
    .join(" · ")
}

function letterCompany(form: FormTemplate, requesterId: string): CompanyId {
  if (form.companyId !== "all") return form.companyId
  return userById(requesterId)?.companyId ?? "holding"
}

export function stepsForForm(form: FormTemplate, requesterId: string, amount: number | null): Step[] {
  const companyId = letterCompany(form, requesterId)
  const steps: Step[] = []
  for (const rule of form.route) {
    if (rule.when === "above-company" && !(amount != null && amount > COMPANY_CEILING)) continue
    if (rule.when === "above-group" && !(amount != null && amount > GROUP_CEILING)) continue
    const resolved = resolveRule(rule, companyId, requesterId)
    if (!resolved) continue
    const stepId = rule.kind === "holding-pair" ? "holding" : rule.kind === "ceo" ? "ceo" : rule.id
    steps.push(makeStep(stepId, rule.title, resolved.mode, resolved.ids))
  }
  if (steps.length === 0) {
    const manager = MANAGER[companyId]
    const who = manager === requesterId ? "mina" : manager
    steps.push(makeStep("file", "ثبت در دبیرخانه", "sequential", [who]))
  }
  return steps
}

function resolveRule(
  rule: RouteRule,
  companyId: CompanyId,
  requesterId: string
): { ids: string[]; mode: Step["mode"] } | null {
  let ids: string[] = []
  let mode: Step["mode"] = "sequential"
  if (rule.kind === "supervisor") {
    if (companyId === "farm" && requesterId !== "reza" && requesterId !== "kamran") ids = ["reza"]
  } else if (rule.kind === "company-manager") {
    const manager = MANAGER[companyId]
    if (manager !== requesterId) ids = [manager]
  } else if (rule.kind === "holding-pair") {
    ids = ["homayoun", "shahram"].filter((id) => id !== requesterId)
    mode = ids.length > 1 ? "parallel" : "sequential"
  } else if (rule.kind === "ceo") {
    if (requesterId !== "amirhossein") ids = ["amirhossein"]
  } else if (rule.kind === "person" && rule.userId && rule.userId !== requesterId) {
    ids = [rule.userId]
  }
  if (ids.length === 0) return null
  return { ids, mode }
}

export function validateForm(form: FormTemplate): string | null {
  if (form.title.trim().length < 3) return "نام فرم را کامل‌تر بنویسید."
  if (form.fields.length === 0) return "حداقل یک فیلد لازم است."
  const names = new Set<string>()
  for (const field of form.fields) {
    if (field.label.trim().length < 2) return "هر فیلد یک عنوان می‌خواهد."
    if (!VAR_NAME.test(field.variable)) return `متغیر «${field.variable || field.label}» فقط حرف و عدد باشد.`
    if ((SYSTEM_VARIABLES as readonly string[]).includes(field.variable)) {
      return `«${field.variable}» متغیر سامانه است و روی فیلد تکرار نمی‌شود.`
    }
    if (names.has(field.variable)) return `متغیر «${field.variable}» دو بار آمده است.`
    names.add(field.variable)
    if (field.type === "select" && field.options.filter(Boolean).length < 2) {
      return `فهرست «${field.label}» حداقل دو گزینه می‌خواهد.`
    }
  }
  if (form.body.trim().length < 8) return "متن نامه را بنویسید."
  if (form.route.length === 0) return "حداقل یک ایستگاه برای مسیر بگذارید."
  const unknown = tokensIn(form.body).filter(
    (token) => !names.has(token) && !(SYSTEM_VARIABLES as readonly string[]).includes(token)
  )
  if (unknown.length > 0) return `این متغیرها در فیلدها نیستند: ${unknown.join("، ")}`
  return null
}

export function blankForm(user: User): FormTemplate {
  const stamp = Date.now().toString(36)
  return {
    id: `form-${stamp}`,
    title: "درخواست تازه",
    companyId: user.companyId,
    summary: "فرم این شرکت. متغیرها را در متن بگذارید و سقف مسیر را مشخص کنید.",
    fields: [
      { id: `f-${stamp}-1`, label: "شرح", variable: "شرح", type: "textarea", required: true, options: [] },
      { id: `f-${stamp}-2`, label: "مبلغ", variable: "مبلغ", type: "amount", required: false, options: [] },
    ],
    body: "با سلام\n{{نام}}، {{سمت}} در {{شرکت}}:\n{{شرح}}\nبرآورد: {{مبلغ}}",
    route: [
      { id: `r-${stamp}-1`, title: "تأیید مدیر شرکت", kind: "company-manager", when: "always" },
      { id: `r-${stamp}-2`, title: "تأیید مالی و بازرگانی ستاد", kind: "holding-pair", when: "above-company" },
      { id: `r-${stamp}-3`, title: "تأیید مدیرعامل هلدینگ", kind: "ceo", when: "above-group" },
    ],
    ownerId: user.id,
  }
}

export function fileTemplate(
  existing: Parameters<typeof createCustomLetter>[0],
  form: FormTemplate,
  requesterId: string,
  raw: Record<string, string>,
  today: Jalali
): Result {
  const user = userById(requesterId)
  if (!user) return { ok: false, error: "کاربر پیدا نشد." }
  if (!canFileForm(form, user)) return { ok: false, error: "این فرم برای شرکت شما باز نیست." }
  const problem = validateForm(form)
  if (problem) return { ok: false, error: problem }

  const values: Record<string, string> = {
    نام: user.name,
    سمت: user.title,
    شرکت: companies[user.companyId].name,
    امروز: formatJalali(today),
  }
  let amount: number | null = null
  let deadline = day(21)

  for (const field of form.fields) {
    const entered = (raw[field.variable] ?? "").trim()
    if (field.required && entered.length < 1) return { ok: false, error: `«${field.label}» را پر کنید.` }
    if (field.type === "amount") {
      if (!entered && !field.required) {
        values[field.variable] = "—"
        continue
      }
      const parsed = parseAmount(entered)
      if (parsed == null) return { ok: false, error: `مبلغ «${field.label}» را با عدد بنویسید.` }
      amount = parsed
      values[field.variable] = formatToman(parsed)
      continue
    }
    if (field.type === "date") {
      const dayNumber = Number(fromFaDigits(entered))
      if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 30) {
        return { ok: false, error: `«${field.label}» یک روز از آذر باشد.` }
      }
      deadline = day(dayNumber)
      values[field.variable] = `${toFa(dayNumber)} آذر`
      continue
    }
    if (field.type === "number" && entered && parseAmount(entered) == null) {
      return { ok: false, error: `«${field.label}» را با عدد بنویسید.` }
    }
    values[field.variable] = entered || "—"
  }

  const textField = form.fields.find((field) => field.type === "text" || field.type === "textarea")
  const extra = textField ? (raw[textField.variable] ?? "").trim() : ""
  const title = extra ? `${form.title}، ${extra.slice(0, 42)}` : form.title
  const priority =
    amount != null && amount > GROUP_CEILING
      ? "immediate"
      : amount != null && amount > COMPANY_CEILING
        ? "urgent"
        : "normal"
  const companyId = letterCompany(form, requesterId)

  return createCustomLetter(
    existing,
    {
      requesterId,
      companyId,
      title,
      summary: form.summary,
      body: renderTemplate(form.body, values),
      formTitle: form.title,
      amount: amount ?? undefined,
      priority,
      deadline,
      steps: stepsForForm(form, requesterId, amount),
    },
    today
  )
}

export function unusedFields(form: FormTemplate): FormField[] {
  const used = new Set(tokensIn(form.body))
  return form.fields.filter((field) => !used.has(field.variable))
}

export function initialForms(): FormTemplate[] {
  return [
    {
      id: "repair",
      title: "تعمیر اضطراری سالن",
      companyId: "farm",
      summary: "خرابی تجهیزات سالن. تا سقف شرکت داخل مجتمع می‌ماند و بعد از آن به ستاد می‌رود.",
      ownerId: "kamran",
      fields: [
        { id: "repair-hall", label: "سالن", variable: "سالن", type: "text", required: true, options: [] },
        { id: "repair-note", label: "شرح خرابی", variable: "شرح", type: "textarea", required: true, options: [] },
        { id: "repair-amount", label: "برآورد هزینه", variable: "مبلغ", type: "amount", required: true, options: [] },
      ],
      body: "با سلام\n{{نام}}، {{سمت}} در {{شرکت}}، درخواست تعمیر سالن {{سالن}} را در تاریخ {{امروز}} ثبت می‌کند.\nشرح خرابی: {{شرح}}\nبرآورد هزینه: {{مبلغ}}",
      route: [
        { id: "repair-sup", title: "تأیید سرپرست سالن", kind: "supervisor", when: "always" },
        { id: "repair-mgr", title: "تأیید مدیر مجتمع", kind: "company-manager", when: "always" },
        { id: "repair-hold", title: "تأیید مالی و بازرگانی ستاد", kind: "holding-pair", when: "above-company" },
        { id: "repair-ceo", title: "تأیید مدیرعامل هلدینگ", kind: "ceo", when: "above-group" },
      ],
    },
    {
      id: "petty",
      title: "تنخواه اضطراری کشتار",
      companyId: "slaughter",
      summary: "هزینه فوری خط کشتار. زیر سقف شرکت روی میز مدیر کشتارگاه می‌ماند.",
      ownerId: "javad",
      fields: [
        { id: "petty-note", label: "شرح هزینه", variable: "شرح", type: "textarea", required: true, options: [] },
        { id: "petty-amount", label: "مبلغ", variable: "مبلغ", type: "amount", required: true, options: [] },
        { id: "petty-day", label: "نیاز تا", variable: "روز", type: "date", required: true, options: [] },
      ],
      body: "با سلام\n{{نام}} از {{شرکت}} برای {{روز}} درخواست تنخواه دارد.\nشرح: {{شرح}}\nمبلغ: {{مبلغ}}",
      route: [
        { id: "petty-mgr", title: "تأیید مدیر کشتارگاه", kind: "company-manager", when: "always" },
        { id: "petty-hold", title: "تأیید مالی و بازرگانی ستاد", kind: "holding-pair", when: "above-company" },
        { id: "petty-ceo", title: "تأیید مدیرعامل هلدینگ", kind: "ceo", when: "above-group" },
      ],
    },
    {
      id: "mission",
      title: "مأموریت بین شرکت‌ها",
      companyId: "all",
      summary: "رفت‌وآمد نیرو بین مجتمع، خوراک و کشتارگاه. مدیر شرکت مبدأ تأیید می‌کند و دبیرخانه هلدینگ ثبت می‌کند.",
      ownerId: "mina",
      fields: [
        {
          id: "mission-dest",
          label: "مقصد",
          variable: "مقصد",
          type: "select",
          required: true,
          options: ["مجتمع گوشتی", "کارخانه خوراک", "کشتارگاه", "ستاد هلدینگ"],
        },
        { id: "mission-day", label: "روز حرکت", variable: "روز", type: "date", required: true, options: [] },
        { id: "mission-note", label: "شرح مأموریت", variable: "شرح", type: "textarea", required: true, options: [] },
      ],
      body: "با سلام\n{{نام}}، {{سمت}} در {{شرکت}}، برای {{روز}} به {{مقصد}} مأمور می‌شود.\nشرح مأموریت: {{شرح}}\nاین نامه در {{امروز}} ثبت شد.",
      route: [
        { id: "mission-mgr", title: "تأیید مدیر شرکت مبدأ", kind: "company-manager", when: "always" },
        { id: "mission-sec", title: "ثبت در دبیرخانه هلدینگ", kind: "person", when: "always", userId: "mina" },
      ],
    },
  ]
}
