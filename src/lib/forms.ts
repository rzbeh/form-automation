import { day, formatJalali, formatToman, fromFaDigits, parseAmount, toFa, type Jalali } from "./dates"
import { companies, companyManager, companyOrder, COMPANY_CEILING, GROUP_CEILING, userById, type User } from "./org"
import type { CompanyId, FormField, FormTemplate, Letter, PreparedLetter, RouteRule, Step } from "./types"
import { operationalForm, operationalScenarios } from "./operational-scenarios"
import { makeStep, registerLetter, type Result } from "./workflow"

export const SYSTEM_VARIABLES = ["نام", "سمت", "شرکت", "امروز"] as const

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

export const policyNames = { expense: "تأیید هزینه‌های شرکت", internal: "تأیید داخلی شرکت" }

export function rulesForForm(form: FormTemplate): RouteRule[] {
  if (!form.policy) return form.route
  const rules: RouteRule[] = []
  if (form.companyId === "farm" || form.companyId === "all") {
    rules.push({ id: "supervisor", title: "تأیید سرپرست سالن", kind: "supervisor", when: "always" })
  }
  const managerTitle = { hatchery: "تأیید مدیر جوجه‌کشی", distribution: "تأیید مدیر فروش و پخش", breeder: "تأیید مدیر واحد مرغ مادر", farm: "تأیید مدیر مجتمع", slaughter: "تأیید مدیر کشتارگاه", feed: "تأیید مدیر کارخانه خوراک", holding: "تأیید مدیر شرکت", all: "تأیید مدیر شرکت" }
  rules.push({ id: "manager", title: managerTitle[form.companyId], kind: "company-manager", when: "always" })
  if (form.policy === "expense") {
    rules.push(
      { id: "holding", title: "تأیید مالی و بازرگانی ستاد", kind: "holding-pair", when: "above-company" },
      { id: "ceo", title: "تأیید مدیرعامل هلدینگ", kind: "ceo", when: "above-group" },
    )
  }
  return rules
}

export function routeSummary(form: FormTemplate): string {
  return rulesForForm(form)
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
  for (const rule of rulesForForm(form)) {
    if (rule.when === "above-company" && !(amount != null && amount > COMPANY_CEILING)) continue
    if (rule.when === "above-group" && !(amount != null && amount > GROUP_CEILING)) continue
    const resolved = resolveRule(rule, companyId, requesterId)
    if (!resolved) continue
    const stepId = rule.kind === "holding-pair" ? "holding" : rule.kind === "ceo" ? "ceo" : rule.id
    steps.push(makeStep(stepId, rule.title, resolved.mode, resolved.ids))
  }
  if (steps.length === 0) {
    const manager = companyManager[companyId]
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
    const manager = companyManager[companyId]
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
  if (form.policy === "expense" && !form.fields.some((field) => field.type === "amount" && field.required)) {
    return "برای روال هزینه‌ها، یک پرسش الزامی برای مبلغ لازم است."
  }
  if (rulesForForm(form).length === 0) return "حداقل یک ایستگاه برای مسیر بگذارید."
  const unknown = tokensIn(form.body).filter(
    (token) => !names.has(token) && !(SYSTEM_VARIABLES as readonly string[]).includes(token)
  )
  if (unknown.length > 0) return `این متغیرها در فیلدها نیستند: ${unknown.join("، ")}`
  return null
}

export function prepareTemplate(
  form: FormTemplate,
  requesterId: string,
  raw: Record<string, string>,
  today: Jalali
): Result<PreparedLetter> {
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
    if (!entered) {
      values[field.variable] = "—"
      continue
    }
    if (field.type === "amount") {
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
    if (field.type === "number" && parseAmount(entered, true) == null) {
      return { ok: false, error: `«${field.label}» را با عدد بنویسید.` }
    }
    if (field.type === "select" && !field.options.includes(entered)) {
      return { ok: false, error: `یکی از گزینه‌های «${field.label}» را انتخاب کنید.` }
    }
    values[field.variable] = entered
  }

  const textField = form.fields.find((field) => field.type === "text" || field.type === "textarea")
  let subject = textField ? raw[textField.variable]?.trim() : ""
  if (form.starter === "repair") {
    if (textField?.variable === "سالن" && subject) subject = `سالن ${subject}`
    if (form.fields.some((f) => f.variable === "دستگاه") && raw["دستگاه"]?.trim()) subject = raw["دستگاه"].trim()
  }
  if (form.starter === "leave") {
    const start = form.fields.find((f) => f.id === "شروع" && f.type === "date")
    const end = form.fields.find((f) => f.id === "پایان" && f.type === "date")
    subject = ""
    if (start && end && raw[start.variable] && raw[end.variable]) {
      if (Number(fromFaDigits(raw[end.variable])) < Number(fromFaDigits(raw[start.variable]))) {
        return { ok: false, error: "تاریخ پایان مرخصی باید برابر یا بعد از تاریخ شروع باشد." }
      }
      subject = `${values[start.variable]} تا ${values[end.variable]}`
    }
  }

  const title = subject ? `${form.title}، ${subject.slice(0, 42)}` : form.title
  const priority =
    amount != null && amount > GROUP_CEILING
      ? "immediate"
      : amount != null && amount > COMPANY_CEILING
        ? "urgent"
        : "normal"
  const companyId = letterCompany(form, requesterId)

  const body = renderTemplate(form.body, values)
  if (body.trim().length < 8) return { ok: false, error: "متن نامه کوتاه است." }
  return {
    ok: true,
    message: "درخواست شما ارسال شد.",
    letter: {
      kind: "custom",
      requesterId,
      companyId,
      title,
      summary: form.summary,
      body,
      createdAt: today,
      additionalFields: unusedFields(form).map((field) => ({ label: field.label, value: values[field.variable]! })),
      formTitle: form.title,
      requestValues: { ...raw },
      templateSnapshot: structuredClone(form),
      amount: amount ?? undefined,
      priority,
      deadline,
      steps: stepsForForm(form, requesterId, amount),
    },
  }
}

export function fileTemplate(existing: Letter[], form: FormTemplate, requesterId: string, raw: Record<string, string>, today: Jalali): Result {
  const result = prepareTemplate(form, requesterId, raw, today)
  if (!result.ok) return result
  return { ...result, letter: registerLetter(existing, result.letter) }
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
      starter: "repair",
      policy: "expense",
      fields: [
        { id: "repair-hall", label: "سالن", variable: "سالن", type: "text", required: true, options: [] },
        { id: "repair-note", label: "شرح خرابی", variable: "شرح", type: "textarea", required: true, options: [] },
        { id: "repair-amount", label: "برآورد هزینه", variable: "مبلغ", type: "amount", required: true, options: [] },
      ],
      body: "با سلام\n{{نام}}، {{سمت}} در {{شرکت}}، درخواست تعمیر سالن {{سالن}} را در تاریخ {{امروز}} ثبت می‌کند.\nشرح خرابی: {{شرح}}\nبرآورد هزینه: {{مبلغ}}",
      route: [],
    },
    {
      id: "petty",
      title: "تنخواه اضطراری کشتار",
      companyId: "slaughter",
      summary: "هزینه فوری خط کشتار. زیر سقف شرکت روی میز مدیر کشتارگاه می‌ماند.",
      ownerId: "javad",
      policy: "expense",
      fields: [
        { id: "petty-note", label: "شرح هزینه", variable: "شرح", type: "textarea", required: true, options: [] },
        { id: "petty-amount", label: "مبلغ", variable: "مبلغ", type: "amount", required: true, options: [] },
        { id: "petty-day", label: "نیاز تا", variable: "روز", type: "date", required: true, options: [] },
      ],
      body: "با سلام\n{{نام}} از {{شرکت}} برای {{روز}} درخواست تنخواه دارد.\nشرح: {{شرح}}\nمبلغ: {{مبلغ}}",
      route: [],
    },
    {
      id: "mission",
      title: "مأموریت بین شرکت‌ها",
      companyId: "all",
      summary: "مأموریت کارکنان بین واحدهای زنجیره. مدیر شرکت مبدأ تأیید می‌کند و دبیرخانه هلدینگ ثبت می‌کند.",
      ownerId: "mina",
      fields: [
        {
          id: "mission-dest",
          label: "مقصد",
          variable: "مقصد",
          type: "select",
          required: true,
          options: companyOrder.map((id) => companies[id].name),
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
    ...operationalScenarios.map(operationalForm),
  ]
}
