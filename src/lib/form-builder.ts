import { dateValue, shiftDate, TODAY } from "./dates"
import { initialForms, prepareTemplate, previewTemplate, rulesForForm } from "./forms"
import type { Directory, User } from "./org"
import type { Jalali, FieldType, FormField, FormTemplate } from "./types"

export type Starter = NonNullable<FormTemplate["starter"]>
export const builderSteps = ["پرسش‌ها", "امضاها", "انتشار"]
export const fieldTypes: { id: FieldType; label: string }[] = [
  { id: "text", label: "متن کوتاه" },
  { id: "textarea", label: "متن بلند" },
  { id: "number", label: "عدد" },
  { id: "amount", label: "مبلغ" },
  { id: "date", label: "تاریخ" },
  { id: "select", label: "انتخاب یک گزینه" },
  { id: "multiselect", label: "انتخاب چند گزینه" },
]
export const starters: { kind: Starter; label: string; description: string }[] = [
  { kind: "repair", label: "تعمیر تجهیزات", description: "محل خرابی، شرح مشکل و هزینه تعمیر" },
  { kind: "purchase", label: "درخواست خرید", description: "نام کالا، تعداد و مبلغ برآوردی" },
  { kind: "leave", label: "مرخصی", description: "نوع مرخصی و تاریخ شروع و پایان" },
  { kind: "letter", label: "نامهٔ اداری", description: "موضوع، متن رسمی و ترتیب امضا" },
  { kind: "general", label: "درخواست عمومی", description: "شرح درخواست و ترتیب امضا" },
]

function field(variable: string, label: string, type: FormField["type"], options: string[] = []): FormField {
  return { id: variable, variable, label, type, required: true, options }
}

function draftId() {
  return "form-" + Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join("-")
}

export function blankForm(manager: User): FormTemplate {
  return {
    id: draftId(), ownerId: manager.id, companyId: manager.companyId,
    title: "", summary: "", fields: [], route: [],
    body: "درخواست {{نام}} از {{شرکت}} در تاریخ {{امروز}}",
  }
}

export function startFromPreset(kind: Starter, manager: User): FormTemplate {
  const base = { id: draftId(), starter: kind, ownerId: manager.id, companyId: manager.companyId, route: [] }
  if (kind === "letter") {
    return { ...base, policy: "internal", title: "نامهٔ اداری", summary: "قالب مکاتبهٔ تکرارشونده",
      fields: [field("موضوع", "موضوع نامه", "text"), field("متن", "متن نامه", "textarea")],
      body: "با سلام و احترام،\n{{متن}}\nبا سپاس\n{{نام}} · {{سمت}}",
    }
  }
  if (kind === "general") {
    return { ...base, policy: "internal", title: "درخواست عمومی", summary: "پیگیری درخواست‌های واحد",
      fields: [field("شرح", "شرح درخواست", "textarea")], body: "درخواست {{نام}} از {{شرکت}} در تاریخ {{امروز}}\n{{شرح}}",
    }
  }
  if (kind === "repair") {
    const repair = initialForms().find((form) => form.id === "repair")!
    return { ...repair, ...base, title: "درخواست تعمیر تجهیزات", summary: "ثبت خرابی تجهیزات و برآورد هزینه تعمیر" }
  }
  if (kind === "purchase") {
    return { ...base, policy: "expense", title: "درخواست خرید کالا", summary: "خرید کالا و تجهیزات مورد نیاز واحد",
      fields: [field("کالا", "نام کالا", "text"), field("تعداد", "تعداد مورد نیاز", "number"), field("مبلغ", "مبلغ برآوردی (تومان)", "amount")],
      body: "{{نام}} از {{شرکت}} در تاریخ {{امروز}} درخواست خرید {{تعداد}} عدد {{کالا}} را ثبت کرده است.\nمبلغ برآوردی خرید: {{مبلغ}}",
    }
  }
  return { ...base, policy: "internal", title: "مرخصی کارکنان", summary: "ثبت مرخصی و هماهنگی حضور کارکنان",
    fields: [field("نوع", "نوع مرخصی", "select", ["استحقاقی", "استعلاجی", "بدون حقوق"]), field("شروع", "تاریخ شروع", "date"), field("پایان", "تاریخ پایان", "date")],
    body: "{{نام}}، {{سمت}} در {{شرکت}}، برای بازهٔ {{شروع}} تا {{پایان}} درخواست مرخصی {{نوع}} دارد.",
  }
}

export function copyForm(source: FormTemplate, manager: User): FormTemplate {
  return { ...structuredClone(source), id: draftId(), ownerId: manager.id,
    companyId: manager.companyId === "holding" ? source.companyId : manager.companyId,
    title: `نسخه جدید ${source.title}`,
  }
}

// Only attach the old demonstration forms to a shared policy when their rules still match.
export function adoptSeedPolicy(form: FormTemplate): FormTemplate {
  if (form.policy || !["repair", "petty"].includes(form.id) || !form.fields.some((f) => f.type === "amount" && f.required)) return form
  const shared = { ...form, policy: "expense" as const }
  const rules = rulesForForm(shared)
  if (form.route.length !== rules.length || !form.route.every((rule, i) =>
    rule.id.startsWith(form.id + "-") && rule.kind === rules[i].kind && rule.when === rules[i].when && rule.title === rules[i].title && !rule.userId
  )) return form
  return { ...shared, starter: form.id === "repair" ? "repair" : form.starter, route: [] }
}

const equipment = field("دستگاه", "نام دستگاه", "text")
const needed = field("نیازتا", "تاریخ مورد نیاز", "date")
const cover = field("جایگزین", "نام همکار جایگزین", "text")
const note = { ...field("توضیح", "توضیحات تکمیلی", "textarea"), required: false }

export function suggestedFields(form: FormTemplate) {
  const choices = form.starter === "leave" ? [cover, note] : [equipment, needed, note]
  return choices.filter((item) => !form.fields.some((f) => f.variable === item.variable || f.label === item.label))
}

export function addSuggestedField(form: FormTemplate, suggestion: FormField): FormTemplate {
  if (!suggestedFields(form).some((f) => f.variable === suggestion.variable)) return form
  return appendQuestion(form, suggestion)
}

export function addWrittenQuestion(form: FormTemplate, question: Pick<FormField, "label" | "type" | "required" | "options">): FormTemplate {
  const title = question.label.trim()
  if (title.length < 2 || form.fields.some((f) => f.label === title)) return form
  const isChoice = question.type === "select" || question.type === "multiselect"
  const options = isChoice ? [...new Set(question.options.map((option) => option.trim()).filter(Boolean))] : []
  if (isChoice && options.length < 2) return form
  let index = form.fields.length + 1
  while (form.fields.some((f) => f.variable === "پرسش" + index)) index++
  return appendQuestion(form, { ...field("پرسش" + index, title, question.type, options), required: question.required })
}

function appendQuestion(form: FormTemplate, suggestion: FormField): FormTemplate {
  let id = "quick-" + suggestion.variable
  while (form.fields.some((item) => item.id === id)) id += "-new"
  const added = { ...suggestion, id }
  return { ...form, fields: [...form.fields, added], body: form.body.trimEnd() + "\n" + added.label + ": {{" + added.variable + "}}" }
}

export function exampleValues(form: FormTemplate, amount: number, today = TODAY): Record<string, string> {
  const examples: Record<string, string> = {
    سالن: "۲", شرح: form.starter === "repair" || form.id === "repair" ? "موتور هواکش روشن نمی‌شود." : "بررسی و پیگیری درخواست واحد",
    دستگاه: "هواکش سالن ۲", کالا: "تسمه هواکش", جایگزین: "رضا مرادی", توضیح: "با سرپرست واحد هماهنگ شده است.",
  }
  return Object.fromEntries(form.fields.map((f) => {
    if (f.type === "amount") return [f.variable, String(amount)]
    if (f.type === "date") return [f.variable, dateValue(shiftDate(today, f.id === "پایان" ? 6 : 4))]
    if (f.type === "number") return [f.variable, "۲"]
    if (f.type === "multiselect") return [f.variable, JSON.stringify(f.options.filter(Boolean).slice(0, 2))]
    if (f.type === "select") return [f.variable, f.options.find(Boolean) ?? ""]
    return [f.variable, examples[f.variable] ?? `نمونهٔ ${f.label}`]
  }))
}

export function updateQuestion(form: FormTemplate, previous: FormField, next: FormField): FormTemplate {
  const line = previous.label + ": {{" + previous.variable + "}}"
  const replacement = next.label + ": {{" + next.variable + "}}"
  const body = form.body.split("\n").map((text) => text === line ? replacement :
    text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (token, name: string) =>
      name.trim() === previous.variable ? "{{" + next.variable + "}}" : token)).join("\n")
  return { ...form, body, fields: form.fields.map((field) => field.id === previous.id ? next : field) }
}

export function deleteQuestion(form: FormTemplate, field: FormField): FormTemplate {
  const line = field.label + ": {{" + field.variable + "}}"
  const body = form.body.split("\n").filter((text) => text !== line).join("\n")
    .replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (token, name: string) => name.trim() === field.variable ? "—" : token)
  return { ...form, body, fields: form.fields.filter((item) => item.id !== field.id) }
}

export function moveBuilderItem<T>(items: T[], index: number, offset: -1 | 1): T[] {
  const target = index + offset
  if (target < 0 || target >= items.length) return items
  const reordered = [...items]
  reordered[index] = items[target]
  reordered[target] = items[index]
  return reordered
}

export function moveQuestion(form: FormTemplate, index: number, offset: -1 | 1): FormTemplate {
  const fields = moveBuilderItem(form.fields, index, offset)
  if (fields === form.fields) return form
  // Only reorder the generated answer lines, preserving custom paragraphs.
  const lines = form.body.split("\n")
  const generated = fields.map((field) => field.label + ": {{" + field.variable + "}}")
    .filter((line) => lines.includes(line) && lines.indexOf(line) === lines.lastIndexOf(line))
  const slots = new Set(generated)
  let position = 0
  const body = lines.map((line) => slots.has(line) ? generated[position++] : line).join("\n")
  return { ...form, fields, body }
}

// An edited hierarchy is authoritative, even on a template with a legacy policy.
export function withApprovalRoute(form: FormTemplate, route: FormTemplate["route"]): FormTemplate {
  return { ...form, policy: undefined, route }
}

export function newPresetDraft(kind: Starter, manager: User) {
  return withApprovalRoute(startFromPreset(kind, manager), [])
}

export function sampleForm(form: FormTemplate, directory: Directory, today: Jalali, selected: string, answers: Record<string, string>, stage: 1 | 3) {
  const eligible = directory.users.filter((user) => form.companyId === "all" || user.companyId === form.companyId)
  const defaults = exampleValues(form, 145_000_000, today)
  const values = { ...defaults, ...answers }
  const prepare = stage === 1 ? previewTemplate : prepareTemplate
  const requester = eligible.find((user) => user.id === selected) ??
    eligible.find((user) => prepare(form, user.id, values, today, directory).ok) ?? eligible[0]
  const result = requester ? prepare(form, requester.id, values, today, directory) : null
  return { eligible, requester, values, result }
}
