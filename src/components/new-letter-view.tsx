"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useState, type ReactNode } from "react"
import { toast } from "sonner"
import { RoutePreview } from "@/components/route-preview"
import { TenantLine } from "@/components/letter-identity"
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
import { day, formatToman, parseAmount, toFa } from "@/lib/dates"
import { canFileForm, stepsForForm } from "@/lib/forms"
import { companies, COMPANY_CEILING, GROUP_CEILING } from "@/lib/org"
import { useStore } from "@/lib/store"
import type { CreatableKind, FormField } from "@/lib/types"
import { canCreate, routePreview } from "@/lib/workflow"
import { cn } from "@/lib/utils"

const kinds: { id: CreatableKind; title: string; text: string }[] = [
  { id: "leave", title: "مرخصی", text: "سرپرست سالن، بعد مدیر مجتمع. منابع انسانی رونوشت است." },
  { id: "feed", title: "خرید دان", text: "تا ۲۰۰ میلیون داخل شرکت. بالاتر، ستاد. بالاتر از ۵۰۰، مدیرعامل." },
  { id: "vaccine", title: "واکسن و دارو", text: "دامپزشک و مالی هم‌زمان. بعد از هر دو، تدارکات." },
]

export function NewLetterView() {
  const initialForm = useSearchParams().get("form")
  const { currentUser } = useStore()
  return <RequestForm key={`${currentUser.id}/${initialForm ?? ""}`} initialForm={initialForm} />
}

function RequestForm({ initialForm }: { initialForm: string | null }) {
  const store = useStore()
  const router = useRouter()
  const allowed = kinds.filter((item) => canCreate(store.currentUser.id, item.id))
  const [kind, setKind] = useState<CreatableKind>(allowed[0]?.id ?? "leave")
  const [leaveType, setLeaveType] = useState("استحقاقی")
  const [start, setStart] = useState("22")
  const [end, setEnd] = useState("24")
  const [cover, setCover] = useState("")
  const [reason, setReason] = useState("")
  const [tons, setTons] = useState("40")
  const [amountText, setAmountText] = useState("145000000")
  const [needed, setNeeded] = useState("20")
  const [vaccineName, setVaccineName] = useState("واکسن نیوکاسل")
  const [doses, setDoses] = useState("12000")
  const [error, setError] = useState("")
  const [customId, setCustomId] = useState(initialForm)
  const [entered, setValues] = useState<Record<string, string>>({})

  const amount = parseAmount(amountText) ?? 0
  const fileable = store.forms.filter((form) => canFileForm(form, store.currentUser))
  const custom = fileable.find((form) => form.id === customId) ?? null
  const values = { ...entered }
  for (const field of custom?.fields ?? []) {
    if (values[field.variable] !== undefined) continue
    if (field.type === "date") values[field.variable] = "18"
    if (field.type === "select") values[field.variable] = field.options.find(Boolean) ?? ""
  }
  const activeKind = custom ? null : allowed.some((item) => item.id === kind) ? kind : allowed[0]?.id
  const customAmountField = custom?.fields.find((field) => field.type === "amount")
  const customAmount = customAmountField ? parseAmount(values[customAmountField.variable] ?? "") : null
  const steps = custom
    ? stepsForForm(custom, store.currentUser.id, customAmount)
    : activeKind
      ? routePreview(activeKind, store.currentUser.id, activeKind === "feed" ? amount : undefined)
      : []

  if (!activeKind && !custom && fileable.length === 0) {
    return (
      <div className="rounded-[22px] bg-white px-6 py-12 ring-1 ring-black/5">
        <h1 className="text-xl font-semibold">از این میز درخواستی ثبت نمی‌شود</h1>
        <p className="mt-2 max-w-xl text-sm leading-7 text-muted-foreground">
          {store.currentUser.name} نامه‌هایی را می‌بیند که به سمتش می‌رسند. مرخصی را سارا یا رضا ثبت می‌کند، خرید دان را کامران یا الهام، و کسری واکسن را رضا یا نیلوفر.
        </p>
      </div>
    )
  }

  function submit() {
    setError("")
    if (custom) {
      const result = store.fileForm(custom.id, values)
      if ("error" in result) {
        setError(result.error)
        toast.error(result.error)
        return
      }
      toast.success(result.message)
      router.push(`/letters/${result.id}`)
      return
    }
    if (!activeKind) return
    const neededDate = day(Number(needed))
    const result =
      activeKind === "leave"
        ? store.create({
            kind: "leave",
            start: day(Number(start)),
            end: day(Number(end)),
            leaveType,
            reason,
            cover,
          })
        : activeKind === "feed"
          ? store.create({
              kind: "feed",
              tons: parseAmount(tons) ?? 0,
              amount,
              needed: neededDate,
              note: reason,
            })
          : store.create({
              kind: "vaccine",
              vaccineName,
              doses: parseAmount(doses) ?? 0,
              amount,
              needed: neededDate,
              note: reason,
            })
    if ("error" in result) {
      setError(result.error)
      toast.error(result.error)
      return
    }
    toast.success(result.message)
    router.push(`/letters/${result.id}`)
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section className="surface p-5 md:p-6">
        <h1 className="text-2xl font-bold">ثبت درخواست</h1>
        <p className="mt-1">
          <TenantLine
            company={companies[store.currentUser.companyId].name}
            person={store.currentUser.name}
            tail="ثبت درخواست"
          />
        </p>
        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          {kinds.map((item) => {
            const enabled = allowed.some((entry) => entry.id === item.id)
            return (
              <button
                key={item.id}
                type="button"
                disabled={!enabled}
                onClick={() => {
                  setCustomId(null)
                  setKind(item.id)
                }}
                className={cn(
                  "rounded-2xl px-3 py-3 text-right ring-1 ring-black/10 disabled:opacity-40",
                  !custom && activeKind === item.id ? "bg-black text-white ring-black" : "bg-[#f7f7f8]"
                )}
              >
                <span className="block text-sm font-medium">{item.title}</span>
                <span className={cn("mt-1 block text-[11px] leading-5", !custom && activeKind === item.id ? "text-white/75" : "text-muted-foreground")}>
                  {enabled ? item.text : "از این سمت ثبت نمی‌شود"}
                </span>
              </button>
            )
          })}
        </div>

        {fileable.length > 0 ? (
          <div className="mt-4 grid gap-2">
            <p className="text-xs font-medium text-muted-foreground">فرم‌های همین فضا</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {fileable.map((form) => {
                const scope = form.companyId === "all" ? "هر چهار فضا" : companies[form.companyId].name
                const selected = custom?.id === form.id
                return (
                  <button
                    key={form.id}
                    type="button"
                    onClick={() => {
                      setCustomId(form.id)
                      setValues({})
                      setError("")
                    }}
                    className={cn(
                      "rounded-2xl px-3 py-3 text-right ring-1 ring-black/10",
                      selected ? "bg-black text-white ring-black" : "bg-[#f7f7f8]"
                    )}
                  >
                    <span className={cn("block text-[11px] font-semibold", selected ? "text-white" : "text-foreground")}>{scope}</span>
                    <span className="mt-1 block text-sm font-medium">{form.title}</span>
                    <span className={cn("mt-1 block text-[11px] leading-5", selected ? "text-white/75" : "text-muted-foreground")}>
                      {form.fields.map((field) => `{{${field.variable}}}`).join("  ")}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}

        <div className="mt-6 grid gap-4">
          {custom ? (
            <>
              {custom.fields.map((field) => (
                <CustomField
                  key={field.id}
                  field={field}
                  value={values[field.variable] ?? ""}
                  onChange={(next) => setValues((current) => ({ ...current, [field.variable]: next }))}
                />
              ))}
              {customAmount != null ? (
                <p className="text-[11px] text-muted-foreground">
                  {formatToman(customAmount)} · سقف شرکت {formatToman(COMPANY_CEILING)} و سقف گروه {formatToman(GROUP_CEILING)} است.
                </p>
              ) : null}
            </>
          ) : null}
          {!custom && activeKind === "leave" ? (
            <>
              <Field label="نوع مرخصی">
                <Select value={leaveType} onValueChange={(value) => setLeaveType(String(value ?? "استحقاقی"))}>
                  <SelectTrigger className="h-10 w-full rounded-xl bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="استحقاقی">استحقاقی</SelectItem>
                    <SelectItem value="استعلاجی">استعلاجی</SelectItem>
                    <SelectItem value="بدون حقوق">بدون حقوق</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <DayField label="از آذر" value={start} onChange={setStart} />
                <DayField label="تا آذر" value={end} onChange={setEnd} />
              </div>
              <Field label="پوشش شیفت">
                <Input value={cover} onChange={(event) => setCover(event.target.value)} className="h-10 rounded-xl bg-white" placeholder="نام همکار سالن" autoComplete="off" />
              </Field>
            </>
          ) : null}

          {activeKind === "feed" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="مقدار، تن">
                <Input value={tons} onChange={(event) => setTons(event.target.value)} inputMode="decimal" className="h-10 rounded-xl bg-white" autoComplete="off" />
              </Field>
              <DayField label="نیاز تا آذر" value={needed} onChange={setNeeded} />
            </div>
          ) : null}

          {activeKind === "vaccine" ? (
            <>
              <Field label="نام واکسن یا دارو">
                <Input value={vaccineName} onChange={(event) => setVaccineName(event.target.value)} className="h-10 rounded-xl bg-white" autoComplete="off" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="تعداد دز">
                  <Input value={doses} onChange={(event) => setDoses(event.target.value)} inputMode="numeric" className="h-10 rounded-xl bg-white" autoComplete="off" />
                </Field>
                <DayField label="نیاز تا آذر" value={needed} onChange={setNeeded} />
              </div>
            </>
          ) : null}

          {!custom && activeKind && activeKind !== "leave" ? (
            <Field label="مبلغ برآورد، تومان">
              <Input value={amountText} onChange={(event) => setAmountText(event.target.value)} inputMode="numeric" className="h-10 rounded-xl bg-white" autoComplete="off" />
              <p className="text-[11px] text-muted-foreground">
                {amount > 0 ? formatToman(amount) : "مبلغ را با عدد بنویسید."}
                {" · "}
                سقف شرکت {formatToman(COMPANY_CEILING)} و سقف گروه {formatToman(GROUP_CEILING)} است.
              </p>
            </Field>
          ) : null}

          {!custom && activeKind ? (
            <Field label={activeKind === "leave" ? "شرح درخواست" : "شرح نیاز"}>
              <Textarea value={reason} onChange={(event) => setReason(event.target.value)} className="min-h-32 rounded-xl bg-white" />
            </Field>
          ) : null}
          {error ? <p className="text-sm text-[#b42318]">{error}</p> : null}
          {custom || activeKind ? (
            <Button className="h-10 rounded-xl px-5" onClick={submit}>
              ثبت و ارسال به ایستگاه اول
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">یک فرم همین فضا را انتخاب کنید.</p>
          )}
        </div>
      </section>

      <aside className="surface p-5 lg:sticky lg:top-4">
        <h2 className="text-base font-bold">مسیر گردش درخواست</h2>
        <div className="mt-4">
          <RoutePreview steps={steps} />
        </div>
      </aside>
    </div>
  )
}

function CustomField({
  field,
  value,
  onChange,
}: {
  field: FormField
  value: string
  onChange: (value: string) => void
}) {
  if (field.type === "textarea") {
    return (
      <Field label={field.label}>
        <Textarea value={value} onChange={(event) => onChange(event.target.value)} className="min-h-28 rounded-xl bg-white" />
      </Field>
    )
  }
  if (field.type === "date") {
    return <DayField label={field.label} value={value || "18"} onChange={onChange} />
  }
  if (field.type === "select") {
    const current = value || field.options.find(Boolean) || ""
    return (
      <Field label={field.label}>
        <Select value={current} onValueChange={(next) => onChange(String(next ?? current))}>
          <SelectTrigger className="h-10 w-full rounded-xl bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {field.options.filter(Boolean).map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    )
  }
  return (
    <Field label={field.label}>
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode={field.type === "amount" || field.type === "number" ? "numeric" : "text"}
        className="h-10 rounded-xl bg-white"
        autoComplete="off"
      />
    </Field>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      <span>{label}</span>
      {children}
    </label>
  )
}

function DayField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={label}>
      <Select value={value} onValueChange={(next) => onChange(String(next ?? value))}>
        <SelectTrigger className="h-10 w-full rounded-xl bg-white">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Array.from({ length: 16 }).map((_, index) => {
            const dayNumber = String(index + 15)
            return (
              <SelectItem key={dayNumber} value={dayNumber}>
                {toFa(dayNumber)} آذر
              </SelectItem>
            )
          })}
        </SelectContent>
      </Select>
    </Field>
  )
}
