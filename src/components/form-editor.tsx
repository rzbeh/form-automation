"use client"

import { ArrowRight } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState, type ReactNode } from "react"
import { RoutePreview } from "@/components/route-preview"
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
import { formatJalali, formatToman, TODAY } from "@/lib/dates"
import {
  canEditForm,
  stepsForForm,
  SYSTEM_VARIABLES,
  unusedFields,
  validateForm,
} from "@/lib/forms"
import { actorName, companies, userById } from "@/lib/org"
import { useStore } from "@/lib/store"
import type { CompanyId, FieldType, FormField, FormTemplate, RouteKind, RouteRule, RouteWhen } from "@/lib/types"

const fieldTypes: { id: FieldType; label: string }[] = [
  { id: "text", label: "متن کوتاه" },
  { id: "textarea", label: "شرح" },
  { id: "number", label: "عدد" },
  { id: "amount", label: "مبلغ" },
  { id: "date", label: "روز آذر" },
  { id: "select", label: "فهرست" },
]

const presets = [
  { amount: 145_000_000, label: "۱۴۵ میلیون" },
  { amount: 250_000_000, label: "۲۵۰ میلیون" },
  { amount: 860_000_000, label: "۸۶۰ میلیون" },
]

function stamp(): string {
  return Date.now().toString(36)
}

const spaces: { id: CompanyId | "all"; label: string }[] = [
  { id: "farm", label: "مجتمع گوشتی" },
  { id: "feed", label: "کارخانه خوراک" },
  { id: "slaughter", label: "کشتارگاه" },
  { id: "holding", label: "ستاد هلدینگ" },
  { id: "all", label: "هر چهار فضا" },
]

export function FormEditor({ id }: { id: string }) {
  const store = useStore()
  const router = useRouter()
  const form = store.forms.find((item) => item.id === id)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const [amount, setAmount] = useState(145_000_000)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [previewId, setPreviewId] = useState("")

  if (!form) {
    return (
      <div className="rounded-[22px] bg-white px-6 py-16 text-center ring-1 ring-black/5">
        <h1 className="text-lg font-semibold">این فرم در فهرست نیست</h1>
        <Link href="/forms" className="mt-4 inline-block text-sm font-medium">
          برگشت به فرم‌ساز
        </Link>
      </div>
    )
  }

  const user = store.currentUser
  const editable = canEditForm(user, form)
  const holding = user.companyId === "holding"
  const pool = store.users.filter((item) => form.companyId === "all" || item.companyId === form.companyId)
  const person = pool.some((item) => item.id === user.id) ? user.id : (pool[0]?.id ?? user.id)
  const requester = pool.some((item) => item.id === previewId) ? previewId : person
  const hasAmount = form.fields.some((field) => field.type === "amount")
  const steps = stepsForForm(form, requester, hasAmount ? amount : null)
  const problem = validateForm(form)
  const unused = unusedFields(form)
  const scope = form.companyId === "all" ? "هر چهار فضا" : companies[form.companyId].name

  function save(next: FormTemplate) {
    if (!editable) return
    store.saveForm(next)
  }

  function insertVariable(key: string) {
    if (!editable) return
    const token = `{{${key}}}`
    const el = bodyRef.current
    const start = el?.selectionStart ?? form!.body.length
    const end = el?.selectionEnd ?? start
    const body = form!.body.slice(0, start) + token + form!.body.slice(end)
    save({ ...form!, body })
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
      ...form!,
      fields: form!.fields.map((field) => (field.id === fieldId ? { ...field, ...patch } : field)),
    })
  }

  function addField() {
    const id = stamp()
    const field: FormField = {
      id: `f-${id}`,
      label: "فیلد تازه",
      variable: `فیلد${form!.fields.length + 1}`,
      type: "text",
      required: true,
      options: [],
    }
    save({ ...form!, fields: [...form!.fields, field] })
  }

  function addRule(kind: RouteKind, when: RouteWhen) {
    const titles: Record<RouteKind, string> = {
      supervisor: "تأیید سرپرست سالن",
      "company-manager": "تأیید مدیر شرکت",
      "holding-pair": "تأیید مالی و بازرگانی ستاد",
      ceo: "تأیید مدیرعامل هلدینگ",
      person: "ارجاع به شخص",
    }
    const rule: RouteRule = {
      id: `r-${stamp()}`,
      title: titles[kind],
      kind,
      when,
      userId: kind === "person" ? "mina" : undefined,
    }
    save({ ...form!, route: [...form!.route, rule] })
  }

  function moveRule(index: number, direction: -1 | 1) {
    const next = [...form!.route]
    const target = index + direction
    const current = next[index]
    if (!current || target < 0 || target >= next.length) return
    next.splice(index, 1)
    next.splice(target, 0, current)
    save({ ...form!, route: next })
  }

  const sample = sampleValues(form, requester, amount)

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section className="surface p-5 md:p-6">
        <Link href="/forms" className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <ArrowRight className="size-3.5" />
          فرم‌ساز
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{form.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{scope}</span>
              {" · "}{actorName(form.ownerId)}
            </p>
          </div>
          {editable ? (
            confirmDelete ? (
              <div className="flex gap-2">
                <Button variant="outline" className="rounded-xl" onClick={() => setConfirmDelete(false)}>
                  انصراف
                </Button>
                <Button
                  variant="destructive"
                  className="rounded-xl"
                  onClick={() => {
                    store.removeForm(form.id)
                    router.push("/forms")
                  }}
                >
                  حذف شود
                </Button>
              </div>
            ) : (
              <Button variant="outline" className="rounded-xl" onClick={() => setConfirmDelete(true)}>
                حذف فرم
              </Button>
            )
          ) : (
            <p className="max-w-xs text-xs leading-6 text-muted-foreground">
              این فرم را می‌خوانید. تغییرش با مدیر همین شرکت یا ستاد هلدینگ است.
            </p>
          )}
        </div>

        <div className="mt-6 grid gap-4">
          <Field label="نام فرم">
            <Input
              value={form.title}
              disabled={!editable}
              onChange={(event) => save({ ...form, title: event.target.value })}
              className="h-10 rounded-xl bg-white"
            />
          </Field>
          <Field label="این فرم مال کدام فضاست">
            {holding && editable ? (
              <Select
                value={form.companyId}
                onValueChange={(value) => save({ ...form, companyId: (value ?? form.companyId) as FormTemplate["companyId"] })}
              >
                <SelectTrigger className="h-10 w-full rounded-xl bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {spaces.map((space) => (
                    <SelectItem key={space.id} value={space.id}>
                      {space.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="text-sm font-semibold">{scope}</p>
            )}
          </Field>
          <Field label="شرح کوتاه برای فهرست">
            <Textarea
              value={form.summary}
              disabled={!editable}
              onChange={(event) => save({ ...form, summary: event.target.value })}
              className="min-h-20 rounded-xl bg-white"
            />
          </Field>
        </div>

        <div className="mt-8 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">فیلدها و متغیرها</h2>
          {editable ? (
            <Button variant="outline" className="rounded-xl" onClick={addField}>
              فیلد تازه
            </Button>
          ) : null}
        </div>
        <div className="mt-3 grid gap-3">
          {form.fields.map((field) => (
            <div key={field.id} className="rounded-2xl bg-[#f7f7f8] p-3 ring-1 ring-black/5">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="عنوان">
                  <Input
                    value={field.label}
                    disabled={!editable}
                    onChange={(event) => updateField(field.id, { label: event.target.value })}
                    className="h-10 rounded-xl bg-white"
                  />
                </Field>
                <Field label="متغیر">
                  <Input
                    value={field.variable}
                    disabled={!editable}
                    onChange={(event) => updateField(field.id, { variable: event.target.value.trim() })}
                    className="h-10 rounded-xl bg-white"
                    dir="rtl"
                  />
                </Field>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <Field label="نوع">
                  <Select
                    value={field.type}
                    disabled={!editable}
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
                  disabled={!editable}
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
                      disabled={!editable}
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
              {editable ? (
                <button
                  type="button"
                  className="mt-3 text-xs text-muted-foreground"
                  onClick={() => save({ ...form, fields: form.fields.filter((item) => item.id !== field.id) })}
                >
                  حذف این فیلد
                </button>
              ) : null}
            </div>
          ))}
        </div>

        <h2 className="mt-8 text-sm font-semibold">متن نامه</h2>
        <p className="mt-1 text-xs leading-6 text-muted-foreground">
          متغیر را در جایی از متن بگذارید که موقع پر کردن فرم باید عوض شود. نام، سمت، شرکت و تاریخ را سامانه خودش می‌گذارد.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[...SYSTEM_VARIABLES, ...form.fields.map((field) => field.variable)].filter(Boolean).map((key) => (
            <button
              key={key}
              type="button"
              disabled={!editable}
              onClick={() => insertVariable(key)}
              className="rounded-full bg-[#f6f6f7] px-2.5 py-1 text-[11px] font-medium ring-1 ring-black/5 disabled:opacity-60"
            >
              {`{{${key}}}`}
            </button>
          ))}
        </div>
        <Textarea
          ref={bodyRef}
          value={form.body}
          disabled={!editable}
          onChange={(event) => save({ ...form, body: event.target.value })}
          className="mt-3 min-h-40 rounded-xl bg-white leading-8"
        />
        {problem ? <p className="mt-3 text-sm text-[#b42318]">{problem}</p> : null}
        {!problem && unused.length > 0 ? (
          <p className="mt-3 text-xs leading-6 text-muted-foreground">
            این متغیرها هنوز داخل متن نیستند: {unused.map((field) => field.variable).join("، ")}
          </p>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">مسیر</h2>
        </div>
        <p className="mt-1 text-xs leading-6 text-muted-foreground">
          ایستگاه بالا اول اجرا می‌شود. اگر ثبت‌کننده خودش همان مسئول باشد، آن ایستگاه از مسیرش حذف می‌شود.
        </p>
        <ol className="mt-3 grid gap-2">
          {form.route.map((rule, index) => (
            <li key={rule.id} className="rounded-2xl bg-[#f7f7f8] p-3 ring-1 ring-black/5">
              <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <Field label={whenLabel(rule.when)}>
                  <Input
                    value={rule.title}
                    disabled={!editable}
                    onChange={(event) =>
                      save({
                        ...form,
                        route: form.route.map((item) => (item.id === rule.id ? { ...item, title: event.target.value } : item)),
                      })
                    }
                    className="h-10 rounded-xl bg-white"
                  />
                </Field>
                {editable ? (
                  <div className="flex gap-2">
                    <button type="button" className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-black/10" onClick={() => moveRule(index, -1)}>
                      بالاتر
                    </button>
                    <button type="button" className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-black/10" onClick={() => moveRule(index, 1)}>
                      پایین‌تر
                    </button>
                    <button
                      type="button"
                      className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-black/10"
                      onClick={() => save({ ...form, route: form.route.filter((item) => item.id !== rule.id) })}
                    >
                      حذف
                    </button>
                  </div>
                ) : null}
              </div>
              {rule.kind === "person" ? (
                <div className="mt-3">
                  <Field label="شخص">
                    <Select
                      value={rule.userId ?? "mina"}
                      disabled={!editable}
                      onValueChange={(value) =>
                        save({
                          ...form,
                          route: form.route.map((item) =>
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
              ) : (
                <p className="mt-2 text-[11px] text-muted-foreground">{ruleKindLabel(rule.kind)}</p>
              )}
            </li>
          ))}
        </ol>
        {editable ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <Mini onClick={() => addRule("supervisor", "always")}>سرپرست سالن</Mini>
            <Mini onClick={() => addRule("company-manager", "always")}>مدیر شرکت</Mini>
            <Mini onClick={() => addRule("holding-pair", "above-company")}>ستاد بالای سقف شرکت</Mini>
            <Mini onClick={() => addRule("ceo", "above-group")}>مدیرعامل بالای سقف گروه</Mini>
            <Mini onClick={() => addRule("person", "always")}>شخص مشخص</Mini>
          </div>
        ) : null}
      </section>

      <aside className="grid gap-4">
        <section className="rounded-[22px] bg-white p-4 ring-1 ring-black/5">
          <h2 className="text-sm font-semibold">پیش‌نمایش مسیر</h2>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">مبلغ را عوض کنید تا دیده شود نامه کجا می‌ایستد.</p>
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
                  className={`rounded-full px-2.5 py-1 text-[11px] ${amount === preset.amount ? "bg-black text-white" : "bg-[#f6f6f7] ring-1 ring-black/5"}`}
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
        <section className="rounded-[22px] bg-white p-4 ring-1 ring-black/5">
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

function sampleValues(form: FormTemplate, requesterId: string, amount: number): Record<string, string> {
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
  if (kind === "holding-pair") return "همایون راد و شهرام نیک‌پور، هر دو."
  if (kind === "ceo") return "امیرحسین نامی."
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
    <button type="button" onClick={onClick} className="rounded-full bg-[#f6f6f7] px-3 py-1.5 text-[11px] font-medium ring-1 ring-black/5">
      {children}
    </button>
  )
}
