"use client"

import { ArrowRight, Trash2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useId, useRef, useState, type ReactNode } from "react"
import { RoutePreview } from "@/components/route-preview"
import { RequestEditor } from "@/components/new-letter-view"
import { GuidedForm } from "@/components/guided-form"
import { useAddedQuestionFocus } from "@/components/use-added-question-focus"
import { fieldTypes } from "@/lib/form-builder"
import { templateChoice } from "@/lib/employee-forms"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { formatJalali, formatToman, TODAY, toFa } from "@/lib/dates"
import {
  canEditForm,
  canFileForm,
  rulesForForm,
  stepsForForm,
  SYSTEM_VARIABLES,
  unusedFields,
  validateForm,
} from "@/lib/forms"
import type { Directory } from "@/lib/org"
import { useStore } from "@/lib/store"
import type { FieldType, FormField, FormTemplate, RouteKind, RouteRule, RouteWhen } from "@/lib/types"

const presets = [
  { amount: 145_000_000, label: "۱۴۵ میلیون" },
  { amount: 250_000_000, label: "۲۵۰ میلیون" },
  { amount: 860_000_000, label: "۸۶۰ میلیون" },
]

function stamp(): string {
  return Date.now().toString(36)
}

export function FormEditor({ id }: { id: string }) {
  const store = useStore()
  const user = store.currentUser
  const published = store.forms.find((item) => item.id === id)
  const draft = store.formDrafts.find((item) => item.id === id && canEditForm(user, item, store.directory))
  const form = draft ?? published
  if (form && canEditForm(user, form, store.directory)) {
    return <GuidedForm key={`${user.id}/${id}`} form={form} advanced={(panel) => <TemplateEditor form={form} initialPanel={panel} />} />
  }
  if (form && canFileForm(form, user) && !validateForm(form, store.directory)) {
    return <RequestEditor key={`${user.id}/${id}`} form={templateChoice(form)} />
  }
  return (
    <div className="surface px-6 py-16 text-center">
      <h1 className="text-lg font-semibold">این فرم در دسترس نیست</h1>
      <Link href="/forms" className="mt-4 inline-block text-sm font-medium">بازگشت به فرم‌های من</Link>
    </div>
  )
}

function TemplateEditor({ form, initialPanel }: { form: FormTemplate; initialPanel: string }) {
  const store = useStore()
  const user = store.currentUser
  const router = useRouter()
  const editorId = useId()
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const { focusAfterAdd, questionRef } = useAddedQuestionFocus()
  const [amount, setAmount] = useState(145_000_000)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [previewId, setPreviewId] = useState("")
  const [panel, setPanel] = useState(initialPanel)
  const { actorName, companies, companyOrder, roles } = store.directory
  const holding = user.companyId === "holding" || store.directory.hasPermission(user, "admin")
  const pool = store.users.filter((item) => form.companyId === "all" || item.companyId === form.companyId)
  const person = pool.some((item) => item.id === user.id) ? user.id : (pool[0]?.id ?? user.id)
  const requester = pool.some((item) => item.id === previewId) ? previewId : person
  const hasAmount = form.fields.some((field) => field.type === "amount")
  const steps = stepsForForm(form, requester, hasAmount ? amount : null, store.directory)
  const rules = rulesForForm(form)
  const problem = validateForm(form, store.directory)
  const unused = unusedFields(form)
  const scope = form.companyId === "all" ? "همه شرکت‌ها" : companies[form.companyId].name

  function save(next: FormTemplate) {
    store.saveDraft(next.route === form.route ? next : { ...next, policy: undefined })
  }

  function insertVariable(key: string) {
    const token = `{{${key}}}`
    const el = bodyRef.current
    const start = el?.selectionStart ?? form.body.length
    const end = el?.selectionEnd ?? start
    const body = form.body.slice(0, start) + token + form.body.slice(end)
    save({ ...form, body })
    requestAnimationFrame(() => {
      const node = bodyRef.current
      if (!node) return
      node.focus()
      const cursor = start + token.length
      node.setSelectionRange(cursor, cursor)
    })
  }

  function updateField(fieldId: string, patch: Partial<FormField>) {
    save({
      ...form,
      fields: form.fields.map((field) => (field.id === fieldId ? { ...field, ...patch } : field)),
    })
  }

  function addField() {
    const id = stamp()
    const field: FormField = {
      id: `f-${id}`,
      label: "فیلد تازه",
      variable: `فیلد${form.fields.length + 1}`,
      type: "text",
      required: true,
      options: [],
    }
    focusAfterAdd(field.id)
    save({ ...form, fields: [...form.fields, field] })
  }

  function addRule(kind: RouteKind, when: RouteWhen) {
    const titles: Record<RouteKind, string> = {
      supervisor: "تأیید سرپرست سالن",
      "company-manager": "تأیید مدیر شرکت",
      "holding-pair": "تأیید مالی و بازرگانی ستاد",
      ceo: "تأیید مدیرعامل هلدینگ",
      person: "ارجاع به شخص",
      role: "تأیید بر اساس نقش",
    }
    const rule: RouteRule = {
      id: `r-${stamp()}`,
      title: titles[kind],
      kind,
      when,
      userId: kind === "person" ? "mina" : undefined,
    }
    save({ ...form, route: [...rules, rule] })
  }

  function updateRule(id: string, patch: Partial<RouteRule>) {
    save({ ...form, route: rules.map((rule) => rule.id === id ? { ...rule, ...patch } : rule) })
  }

  function moveRule(index: number, direction: -1 | 1) {
    const next = [...rules]
    const target = index + direction
    const current = next[index]
    if (!current || target < 0 || target >= next.length) return
    next.splice(index, 1)
    next.splice(target, 0, current)
    save({ ...form, route: next })
  }

  const sample = sampleValues(form, requester, amount, store.directory)

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section className="surface p-5 md:p-6">
        <Link href="/forms/builder" className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <ArrowRight className="size-3.5" />
          فرم‌ساز
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">{form.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{scope}</span>
              {" · "}{actorName(form.ownerId)}
            </p>
          </div>
          {confirmDelete ? (
              <div className="flex gap-2">
                <Button variant="outline" className="rounded-xl" onClick={() => setConfirmDelete(false)}>
                  انصراف
                </Button>
                <Button
                  variant="destructive"
                  className="rounded-xl"
                  onClick={() => {
                    store.removeForm(form.id)
                    router.push("/forms/builder")
                  }}
                >
                  حذف شود
                </Button>
              </div>
            ) : (
              <Button variant="outline" className="rounded-xl" onClick={() => setConfirmDelete(true)}>
                {store.forms.some((item) => item.id === form.id) ? "حذف فرم منتشرشده" : "حذف پیش‌نویس"}
              </Button>
          )}
        </div>

        <div className="editor-sections" role="group" aria-label="بخش‌های تنظیم فرم">
          {["اطلاعات فرم", "پرسش‌ها", "متن نامه", "تأییدکنندگان"].map((name) => (
            <button type="button" key={name} aria-pressed={name === panel} onClick={() => setPanel(name)}>{name}</button>
          ))}
        </div>
        <section hidden={panel !== "اطلاعات فرم"}>
          <div className="mt-6 grid gap-4">
            <Field label="نام فرم">
              <Input
                value={form.title}
                onChange={(event) => save({ ...form, title: event.target.value })}
                className="h-10 rounded-xl bg-white"
              />
            </Field>
            <Field label="شرکت‌های استفاده‌کننده">
              {holding ? (
                <Select
                  value={form.companyId}
                  onValueChange={(value) => save({ ...form, companyId: (value ?? form.companyId) as FormTemplate["companyId"] })}
                >
                  <SelectTrigger className="h-10 w-full rounded-xl bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {companyOrder.map((id) => (
                      <SelectItem key={id} value={id}>
                        {companies[id].name}
                      </SelectItem>
                    ))}
                    <SelectItem value="all">همه شرکت‌ها</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm font-semibold">{scope}</p>
              )}
            </Field>
            <Field label="شرح کوتاه برای فهرست">
              <Textarea
                value={form.summary}
                onChange={(event) => save({ ...form, summary: event.target.value })}
                className="min-h-20 rounded-xl bg-white"
              />
            </Field>
          </div>

        </section>
        <section hidden={panel !== "پرسش‌ها"}>
          <div className="mt-6 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">پرسش‌های فرم</h2>
            <Button variant="outline" className="rounded-xl" onClick={addField}>
              افزودن پرسش
            </Button>
          </div>
          <div className="mt-3 grid gap-3">
            {form.fields.map((field) => (
              <div key={field.id} ref={questionRef} data-question-id={field.id} className="rounded-2xl bg-muted p-3 ring-1 ring-black/5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label htmlFor={`${editorId}-title-${field.id}`} className="text-sm font-medium">عنوان</label>
                  <button
                    type="button"
                    className="field-delete"
                    aria-label={`حذف این فیلد، ${field.label || field.variable}`}
                    onClick={() => save({ ...form, fields: form.fields.filter((item) => item.id !== field.id) })}
                  >
                    <Trash2 size={16} aria-hidden="true" />حذف این فیلد
                  </button>
                </div>
                <Input
                  id={`${editorId}-title-${field.id}`}
                  value={field.label}
                  onChange={(event) => updateField(field.id, { label: event.target.value })}
                  className="h-10 w-full rounded-xl bg-white"
                />
                <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                  <Field label="متغیر">
                    <Input
                      value={field.variable}
                      onChange={(event) => updateField(field.id, { variable: event.target.value.trim() })}
                      className="h-10 rounded-xl bg-white"
                      dir="rtl"
                    />
                  </Field>
                  <Field label="نوع">
                    <Select
                      value={field.type}
                      onValueChange={(value) =>
                        updateField(field.id, {
                          type: (value ?? field.type) as FieldType,
                          options: value === "select" && field.options.length < 2 ? ["گزینه اول", "گزینه دوم"] : field.options,
                        })
                      }
                    >
                      <SelectTrigger className="h-10 w-full rounded-xl bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {fieldTypes.map((type) => (
                          <SelectItem key={type.id} value={type.id}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <button
                    type="button"
                    onClick={() => updateField(field.id, { required: !field.required })}
                    className="h-10 rounded-xl bg-white px-3 text-xs font-medium ring-1 ring-black/10 disabled:opacity-50"
                  >
                    {field.required ? "الزامی" : "اختیاری"}
                  </button>
                </div>
                {field.type === "select" ? (
                  <div className="mt-3">
                    <Field label="گزینه‌ها، با ویرگول">
                      <Input
                        value={field.options.join("، ")}
                        onChange={(event) =>
                          updateField(field.id, {
                            options: event.target.value.split(/[،,]/).map((item) => item.trim()),
                          })
                        }
                        className="h-10 rounded-xl bg-white"
                      />
                    </Field>
                  </div>
                ) : null}
              </div>
            ))}
          </div>

        </section>
        <section hidden={panel !== "متن نامه"}>
          <h2 className="mt-6 text-sm font-semibold">متن نامه</h2>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            درج در متن
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[...SYSTEM_VARIABLES, ...form.fields.map((field) => field.variable)].filter(Boolean).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => insertVariable(key)}
                className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium ring-1 ring-black/5 disabled:opacity-60"
              >
                {`{{${key}}}`}
              </button>
            ))}
          </div>
          <Textarea
            ref={bodyRef}
            aria-label="متن نامه"
            value={form.body}
            onChange={(event) => save({ ...form, body: event.target.value })}
            className="mt-3 min-h-40 rounded-xl bg-white leading-8"
          />
          {problem ? <p className="mt-3 text-sm text-destructive">{problem}</p> : null}
          {!problem && unused.length > 0 ? (
            <p className="mt-3 text-xs leading-6 text-muted-foreground">
              این متغیرها هنوز داخل متن نیستند: {unused.map((field) => field.variable).join("، ")}
            </p>
          ) : null}

        </section>
        <section hidden={panel !== "تأییدکنندگان"}>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">مسیر</h2>
          </div>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            ترتیب امضاها
          </p>
          <ol className="mt-3 grid gap-2">
            {rules.map((rule, index) => (
              <li key={rule.id} className="rounded-2xl bg-muted p-3 ring-1 ring-black/5">
                <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                  <Field label={toFa(index + 1) + " · " + whenLabel(rule.when)}>
                    <Input
                      value={rule.title}
                      onChange={(event) =>
                        save({
                          ...form,
                          route: rules.map((item) => (item.id === rule.id ? { ...item, title: event.target.value } : item)),
                        })
                      }
                      className="h-10 rounded-xl bg-white"
                    />
                  </Field>
                  <div className="flex gap-2">
                    <button type="button" className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-black/10" disabled={index === 0} onClick={() => moveRule(index, -1)}>
                      بالاتر
                    </button>
                    <button type="button" className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-black/10" disabled={index === rules.length - 1} onClick={() => moveRule(index, 1)}>
                      پایین‌تر
                    </button>
                    <button
                      type="button"
                      className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-black/10"
                      onClick={() => save({ ...form, route: rules.filter((item) => item.id !== rule.id) })}
                    >
                      حذف
                    </button>
                  </div>
                </div>
                {rule.kind === "person" ? (
                  <div className="mt-3">
                    <Field label="شخص">
                      <Select
                        value={rule.userId ?? "mina"}
                        onValueChange={(value) =>
                          save({
                            ...form,
                            route: rules.map((item) =>
                              item.id === rule.id ? { ...item, userId: String(value ?? "mina") } : item
                            ),
                          })
                        }
                      >
                        <SelectTrigger className="h-10 w-full rounded-xl bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {store.users.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                              {item.name} · {companies[item.companyId].name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                ) : rule.kind === "role" ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-1 text-xs">نقش امضاکننده
                      <select aria-label="نقش امضاکننده" className="h-10 rounded-lg border bg-white px-2" value={rule.roleId ?? ""} onChange={(event) => updateRule(rule.id, { roleId: event.target.value })}>
                        <option value="">انتخاب نقش</option>
                        {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs">واحد امضاکننده
                      <select aria-label="واحد امضاکننده" className="h-10 rounded-lg border bg-white px-2" value={rule.companyId ?? ""} onChange={(event) => updateRule(rule.id, { companyId: event.target.value || undefined })}>
                        <option value="">واحد ثبت‌کننده</option>
                        {companyOrder.map((id) => <option key={id} value={id}>{companies[id].name}</option>)}
                      </select>
                    </label>
                    {hasAmount && <label className="grid gap-1 text-xs">زمان ارجاع
                      <select aria-label="زمان ارجاع" className="h-10 rounded-lg border bg-white px-2" value={rule.when} onChange={(event) => updateRule(rule.id, { when: event.target.value as RouteWhen })}>
                        {(["always", "above-company", "above-group"] as const).map((when) => <option key={when} value={when}>{whenLabel(when)}</option>)}
                      </select>
                    </label>}
                  </div>
                ) : (
                  <p className="mt-2 text-[11px] text-muted-foreground">{ruleKindLabel(rule.kind)}</p>
                )}
              </li>
            ))}
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            <Mini onClick={() => addRule("supervisor", "always")}>سرپرست سالن</Mini>
            <Mini onClick={() => addRule("company-manager", "always")}>مدیر شرکت</Mini>
            <Mini onClick={() => addRule("holding-pair", "above-company")}>ستاد بالای سقف شرکت</Mini>
            <Mini onClick={() => addRule("ceo", "above-group")}>مدیرعامل بالای سقف گروه</Mini>
            <Mini onClick={() => addRule("person", "always")}>افزودن امضاکننده</Mini>
            <Mini onClick={() => addRule("role", "always")}>افزودن نقش امضاکننده</Mini>
          </div>
        </section>
      </section>

      <aside className="grid gap-4">
        <section className="surface p-4">
          <h2 className="text-sm font-semibold">پیش‌نمایش مسیر</h2>

          <div className="mt-3">
            <Field label="اگر این شخص ثبت کند">
              <Select value={requester} onValueChange={(value) => setPreviewId(String(value ?? requester))}>
                <SelectTrigger className="h-10 w-full rounded-xl bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pool.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          {hasAmount ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {presets.map((preset) => (
                <button
                  key={preset.amount}
                  type="button"
                  onClick={() => setAmount(preset.amount)}
                  className={`rounded-full px-2.5 py-1 text-[11px] ${amount === preset.amount ? "bg-primary text-white" : "bg-muted ring-1 ring-black/5"}`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-xs leading-6 text-muted-foreground">این فرم فیلد مبلغ ندارد، پس سقف شرکت و گروه در مسیرش اثر ندارد.</p>
          )}
          <div className="mt-4">
            <RoutePreview steps={steps} />
          </div>
        </section>
        <section className="surface p-4">
          <h2 className="text-sm font-semibold">متن با مقدار نمونه</h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-8 text-muted-foreground">
            {form.body.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, key: string) => sample[key.trim()] ?? "—")}
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">{formatJalali(TODAY)} · {formatToman(amount)}</p>
        </section>
      </aside>
    </div>
  )
}

function sampleValues(form: FormTemplate, requesterId: string, amount: number, { userById, companies }: Directory): Record<string, string> {
  const requester = userById(requesterId)
  const values: Record<string, string> = {
    نام: requester?.name ?? "",
    سمت: requester?.title ?? "",
    شرکت: requester ? companies[requester.companyId].name : "",
    امروز: formatJalali(TODAY),
  }
  for (const field of form.fields) {
    if (field.type === "amount") values[field.variable] = formatToman(amount)
    else if (field.type === "date") values[field.variable] = "۱۸ آذر"
    else if (field.type === "select") values[field.variable] = field.options.find(Boolean) ?? "—"
    else if (field.type === "number") values[field.variable] = "۱۲"
    else values[field.variable] = field.label
  }
  return values
}

function whenLabel(when: RouteWhen): string {
  if (when === "above-company") return "فقط اگر مبلغ از سقف شرکت بگذرد"
  if (when === "above-group") return "فقط اگر مبلغ از سقف گروه بگذرد"
  return "همیشه"
}

function ruleKindLabel(kind: RouteKind): string {
  if (kind === "supervisor") return "سرپرست سالن مجتمع، اگر ثبت‌کننده خودش سرپرست یا مدیر نباشد."
  if (kind === "company-manager") return "مدیر همان شرکت."
  if (kind === "holding-pair") return "تأیید موازی مالی و بازرگانی ستاد."
  if (kind === "ceo") return "مدیر فعلی ستاد هلدینگ."
  return "یک شخص مشخص."
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      <span>{label}</span>
      {children}
    </label>
  )
}

function Mini({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-full bg-muted px-3 py-1.5 text-[11px] font-medium ring-1 ring-black/5">
      {children}
    </button>
  )
}
