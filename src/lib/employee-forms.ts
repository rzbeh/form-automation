import { compareJalali, fromFaDigits, parseDateValue, parseAmount, TODAY, toFa } from "./dates"
import { canFileForm, parseMultipleChoices, prepareTemplate } from "./forms"
import { defaultDirectory, type Directory, type User } from "./org"
import type { CreatableKind, FormField, FormTemplate, Letter, PreparedLetter } from "./types"
import { canCreate, makeStep, prepareLetter, type Result } from "./workflow"

export type RequestField = Pick<FormField, "variable" | "label" | "type" | "required"> & {
  options?: readonly string[]
  integer?: boolean
  minLength?: number
}

type FormChoice = {
  title: string
  description: string
  fields: readonly RequestField[]
}

export type EmployeeForm = FormChoice & (
  | { kind: "correspondence" }
  | { kind: CreatableKind }
  | { kind: "custom"; template: FormTemplate }
)

export const correspondenceFields = {
  company: { variable: "company", label: "شرکت‌های مقصد", type: "multiselect", required: true },
  recipient: { variable: "recipient", label: "گیرندگان", type: "multiselect", required: true },
  subject: { variable: "subject", label: "موضوع نامه", type: "text", required: true },
  body: { variable: "body", label: "متن نامه", type: "textarea", required: true, minLength: 8 },
  needed: { variable: "needed", label: "مهلت پاسخ", type: "date", required: true },
} satisfies Record<string, RequestField>

export const correspondenceForm: EmployeeForm = {
  kind: "correspondence",
  title: "نامه جدید",
  description: "",
  fields: Object.values(correspondenceFields),
}

const amount: RequestField = { variable: "amount", label: "مبلغ برآوردی (تومان)", type: "amount", required: true }
const needed: RequestField = { variable: "needed", label: "تاریخ مورد نیاز", type: "date", required: true }
const note: RequestField = { variable: "note", label: "شرح نیاز", type: "textarea", required: true, minLength: 8 }

export const standardForms: (FormChoice & { kind: CreatableKind })[] = [
  {
    kind: "leave",
    title: "درخواست مرخصی",
    description: "نوع مرخصی و روزهای غیبت خود را مشخص کنید.",
    fields: [
      { variable: "leaveType", label: "نوع مرخصی", type: "select", required: true, options: ["استحقاقی", "استعلاجی", "بدون حقوق"] },
      { variable: "start", label: "تاریخ شروع", type: "date", required: true },
      { variable: "end", label: "تاریخ پایان", type: "date", required: true },
      { variable: "cover", label: "نام همکار جایگزین", type: "text", required: false },
      { variable: "reason", label: "دلیل مرخصی", type: "textarea", required: true, minLength: 8 },
    ],
  },
  {
    kind: "feed",
    title: "درخواست خرید دان",
    description: "مقدار دان، هزینه و تاریخ مورد نیاز را بنویسید.",
    fields: [
      { variable: "tons", label: "مقدار دان (تن)", type: "number", required: true },
      needed, amount, note,
    ],
  },
  {
    kind: "vaccine",
    title: "درخواست واکسن یا دارو",
    description: "کسری دارو و تعداد دُز مورد نیاز را اعلام کنید.",
    fields: [
      { variable: "vaccineName", label: "نام واکسن یا دارو", type: "text", required: true },
      { variable: "doses", label: "تعداد دُز", type: "number", integer: true, required: true },
      needed, amount, note,
    ],
  },
]

export function templateChoice(template: FormTemplate): EmployeeForm {
  return {
    kind: "custom",
    template,
    title: template.title,
    description: template.fields.map((field) => field.label).join("، "),
    fields: template.fields,
  }
}

export function availableForms(user: User, templates: FormTemplate[], directory = defaultDirectory): EmployeeForm[] {
  const custom = templates.filter((form) => canFileForm(form, user)).map(templateChoice)
  return [...standardForms.filter((form) => canCreate(user.id, form.kind) && !directory.workflow.hiddenForms.includes(form.kind)), ...custom]
}

export function formHref(form: EmployeeForm) {
  const query = form.kind === "custom" ? `form=${encodeURIComponent(form.template.id)}` : `kind=${form.kind}`
  return `/letters/new?${query}`
}

// Existing correspondence stores a single company and recipient as plain IDs.
export function readCorrespondenceSelection(value = "") {
  const saved = value.trim()
  return saved.startsWith("[") ? parseMultipleChoices(saved) : saved ? [saved] : []
}

export function encodeSelection(selected: string[]) {
  return selected.length ? JSON.stringify(selected) : ""
}

export function changeDestination(values: Record<string, string>, company: string, directory: Directory) {
  const destinations = readCorrespondenceSelection(company) ?? []
  const recipients = (readCorrespondenceSelection(values.recipient) ?? []).filter((id) => {
    const person = directory.userById(id)
    return person && destinations.includes(person.companyId)
  })
  return { ...values, company, recipient: encodeSelection(recipients) }
}

export function correspondenceAddress(values: Record<string, string>, user: User, directory: Directory) {
  const destinations = readCorrespondenceSelection(values.company) ?? []
  const recipientIds = readCorrespondenceSelection(values.recipient) ?? []
  const colleagues = directory.users.filter((person) => person.id !== user.id)
  const companies = directory.companyOrder.filter((id) => colleagues.some((person) => person.companyId === id))
  const available = colleagues.filter((person) => destinations.includes(person.companyId))
  const recipients = recipientIds.flatMap((id) => available.find((person) => person.id === id) ?? [])
  const missing = destinations.filter((id) => !recipients.some((person) => person.companyId === id))
  const errors: Record<string, string> = {}
  if (!destinations.length || destinations.some((id) => !companies.includes(id))) {
    errors.company = "شرکت‌های مقصد را از فهرست انتخاب کنید."
  } else if (recipients.length !== recipientIds.length) {
    errors.recipient = "گیرندگان را از میان کارکنان شرکت‌های مقصد انتخاب کنید."
  } else if (missing.length) {
    errors.recipient = `برای ${missing.map((id) => directory.companies[id].name).join("، ")} گیرنده انتخاب کنید.`
  }
  return { companies, destinations, available, recipients, errors }
}

export function inputErrors(form: EmployeeForm, values: Record<string, string>) {
  const errors: Record<string, string> = {}
  for (const field of form.fields) {
    const value = values[field.variable]?.trim() ?? ""
    if (!value) {
      if (field.required) errors[field.variable] = `«${field.label}» را تکمیل کنید.`
      continue
    }
    if (field.type === "date" && !parseDateValue(value)) errors[field.variable] = "تاریخ معتبر انتخاب کنید."
    if (field.type === "multiselect") {
      const selected = form.kind === "correspondence" ? readCorrespondenceSelection(value) : parseMultipleChoices(value)
      if (!selected || (field.options && selected.some((option) => !field.options?.includes(option)))) errors[field.variable] = `گزینه‌های معتبر «${field.label}» را انتخاب کنید.`
      else if (field.required && !selected.length) errors[field.variable] = `«${field.label}» را تکمیل کنید.`
    }
    if (field.type === "amount" || field.type === "number") {
      const decimal = field.type === "number" && !field.integer
      if (parseAmount(value, decimal) == null) {
        errors[field.variable] = decimal ? "یک عدد بزرگ‌تر از صفر بنویسید." : "یک عدد صحیح بزرگ‌تر از صفر بنویسید."
      }
    }
    if (field.minLength && value.length < field.minLength) {
      errors[field.variable] = "لطفاً توضیح بیشتری بنویسید (حداقل ۸ حرف)."
    }
  }
  const start = parseDateValue(values.start)
  const end = parseDateValue(values.end)
  if (form.kind === "leave" && start && end && compareJalali(end, start) < 0) {
    errors.end = "تاریخ پایان باید برابر یا بعد از تاریخ شروع باشد."
  }
  return errors
}

export function revisionForm(letter: Letter, user: User, templates: FormTemplate[]) {
  if (letter.requesterId !== user.id) return null
  if (letter.kind === "correspondence" && letter.requestValues) return { form: correspondenceForm, values: letter.requestValues }
  if (letter.kind === "custom") {
    const template = letter.templateSnapshot ?? templates.find((item) => item.title === letter.formTitle && canFileForm(item, user))
    if (!template) return null
    const values: Record<string, string> = {}
    for (const field of template.fields) {
      const saved = letter.additionalFields?.find((entry) => entry.label === field.label)?.value
      if (field.type === "amount" && letter.amount != null) values[field.variable] = String(letter.amount)
      else if (field.type === "date" && saved) values[field.variable] = fromFaDigits(saved).split(" ")[0]!
      else if (saved && saved !== "—") values[field.variable] = saved
    }
    return { form: templateChoice(template), values: letter.requestValues ?? values }
  }
  const form = standardForms.find((item) => item.kind === letter.kind)
  if (!form) return null
  if (letter.requestValues) return { form, values: letter.requestValues }
  if (letter.kind !== "feed" && letter.kind !== "vaccine") return null
  const quantity = fromFaDigits(letter.quantity ?? "").split(" ")[0]!
  const seedNotes: Record<string, string> = {
    "feed-large": "تأمین دان پایانی جوجه‌ریزی آذر از کارخانه خوراک نامی.",
    "feed-small": "موجودی سیلوی سالن یک تا پایان هفته کفاف گله را نمی‌دهد.",
    "vaccine-nd": "موجودی واکسن یادآور نیوکاسل سالن سه تمام شده است.",
  }
  const values: Record<string, string> = {
    needed: String(letter.deadline.d), amount: String(letter.amount ?? ""),
    note: seedNotes[letter.id] ?? letter.body.split("\n")[2] ?? "",
  }
  if (letter.kind === "feed") values.tons = quantity
  else {
    values.doses = quantity
    values.vaccineName = letter.title.replace(/^کسری /, "").split("،")[0]!
  }
  return { form, values }
}

export function prepareRequest(form: EmployeeForm, user: User, values: Record<string, string>, today = TODAY, directory = defaultDirectory) {
  const result = prepareFromFields(form, user, values, today, directory)
  if (result.ok) result.letter.requestValues = { ...values }
  return result
}

function prepareFromFields(form: EmployeeForm, user: User, values: Record<string, string>, today: typeof TODAY, directory: Directory): Result<PreparedLetter> {
  if (form.kind === "correspondence") {
    const { destinations, recipients, errors } = correspondenceAddress(values, user, directory)
    if (errors.company || errors.recipient) return { ok: false, error: errors.company || errors.recipient }
    const title = values.subject?.trim()
    const body = values.body?.trim()
    const due = parseDateValue(values.needed)
    if (!title || !body || body.length < 8 || !due) {
      return { ok: false, error: "موضوع، متن و مهلت پاسخ را تکمیل کنید." }
    }
    const first = recipients[0]
    const multiple = recipients.length > 1
    return { ok: true, message: "نامه آماده ارسال است.", letter: {
      kind: "correspondence", title, body, requesterId: user.id, companyId: user.companyId,
      summary: multiple
        ? `${toFa(recipients.length)} گیرنده · ${toFa(destinations.length)} شرکت مقصد`
        : directory.companies[first.companyId].name + " · " + first.name,
      createdAt: today, deadline: due, priority: "normal",
      steps: [makeStep("recipient", "بررسی نامه", multiple ? "parallel" : "sequential", recipients.map((recipient) => recipient.id))],
      additionalFields: multiple ? destinations.map((id) => ({
        label: directory.companies[id].name,
        value: recipients.filter((recipient) => recipient.companyId === id).map((recipient) => recipient.name).join("، "),
      })) : undefined,
    } }
  }
  if (form.kind === "custom") return prepareTemplate(form.template, user.id, values, today, directory, user.companyId)
  if (form.kind === "leave") {
    const start = parseDateValue(values.start)
    const end = parseDateValue(values.end)
    if (!start || !end) return { ok: false, error: "تاریخ شروع و پایان مرخصی را انتخاب کنید." }
    return prepareLetter({
      kind: "leave",
      requesterId: user.id,
      start, end,
      leaveType: values.leaveType ?? "",
      cover: values.cover ?? "",
      reason: values.reason ?? "",
    }, today, directory)
  }
  const needed = parseDateValue(values.needed)
  if (!needed) return { ok: false, error: "تاریخ مورد نیاز را انتخاب کنید." }
  const purchase = {
    requesterId: user.id,
    needed,
    amount: parseAmount(values.amount ?? "") ?? 0,
    note: values.note ?? "",
  }
  if (form.kind === "feed") {
    return prepareLetter({ ...purchase, kind: "feed", tons: parseAmount(values.tons ?? "", true) ?? 0 }, today, directory)
  }
  return prepareLetter({
    ...purchase,
    kind: "vaccine",
    vaccineName: values.vaccineName?.trim() ?? "",
    doses: parseAmount(values.doses ?? "") ?? 0,
  }, today, directory)
}
