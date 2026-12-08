import { initialForms, rulesForForm, tokensIn } from "./forms"
import type { User } from "./org"
import type { FieldType, FormField, FormTemplate } from "./types"

export type Starter = NonNullable<FormTemplate["starter"]>
export const builderSteps = ["انتخاب الگو", "تنظیم پرسش‌ها", "بازبینی و انتشار"]
export const fieldTypes: { id: FieldType; label: string }[] = [
  { id: "text", label: "متن کوتاه" },
  { id: "textarea", label: "متن بلند" },
  { id: "number", label: "عدد" },
  { id: "amount", label: "مبلغ" },
  { id: "date", label: "تاریخ" },
  { id: "select", label: "فهرست انتخابی" },
]
export const starters: { kind: Starter; label: string; description: string }[] = [
  { kind: "repair", label: "تعمیر تجهیزات", description: "محل خرابی، شرح مشکل و هزینه تعمیر" },
  { kind: "purchase", label: "درخواست خرید", description: "نام کالا، تعداد و مبلغ برآوردی" },
  { kind: "leave", label: "مرخصی", description: "نوع مرخصی و تاریخ شروع و پایان" },
  { kind: "general", label: "درخواست عمومی", description: "شرح درخواست با تأیید مدیر واحد" },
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
    title: "", summary: "", fields: [], policy: "internal", route: [],
    body: "درخواست {{نام}} از {{شرکت}} در تاریخ {{امروز}}",
  }
}

export function startFromPreset(kind: Starter, manager: User): FormTemplate {
  const base = { id: draftId(), starter: kind, ownerId: manager.id, companyId: manager.companyId, route: [] }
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
  const options = question.type === "select" ? [...new Set(question.options.map((option) => option.trim()).filter(Boolean))] : []
  if (question.type === "select" && options.length < 2) return form
  let index = form.fields.length + 1
  while (form.fields.some((f) => f.variable === "پرسش" + index)) index++
  return appendQuestion(form, { ...field("پرسش" + index, title, question.type, options), required: question.required })
}

function appendQuestion(form: FormTemplate, suggestion: FormField): FormTemplate {
  const added = { ...suggestion, id: "quick-" + suggestion.variable }
  return { ...form, fields: [...form.fields, added], body: form.body.trimEnd() + "\n" + added.label + ": {{" + added.variable + "}}" }
}

export function removeSuggestedField(form: FormTemplate, added: FormField): FormTemplate {
  if (!added.id.startsWith("quick-")) return form
  const line = added.label + ": {{" + added.variable + "}}"
  const body = form.body.split("\n").filter((text) => text !== line).join("\n")
  if (tokensIn(body).includes(added.variable)) return form
  return { ...form, fields: form.fields.filter((f) => f.id !== added.id), body }
}

export const exampleAmounts = [145_000_000, 250_000_000, 860_000_000]

export function exampleValues(form: FormTemplate, amount: number): Record<string, string> {
  const examples: Record<string, string> = {
    سالن: "۲", شرح: form.starter === "repair" || form.id === "repair" ? "موتور هواکش روشن نمی‌شود." : "بررسی و پیگیری درخواست واحد",
    دستگاه: "هواکش سالن ۲", کالا: "تسمه هواکش", جایگزین: "رضا مرادی", توضیح: "با سرپرست واحد هماهنگ شده است.",
  }
  return Object.fromEntries(form.fields.map((f) => {
    if (f.type === "amount") return [f.variable, String(amount)]
    if (f.type === "date") return [f.variable, f.id === "پایان" ? "20" : "18"]
    if (f.type === "number") return [f.variable, "۲"]
    if (f.type === "select") return [f.variable, f.options.find(Boolean) ?? ""]
    return [f.variable, examples[f.variable] ?? `نمونهٔ ${f.label}`]
  }))
}
