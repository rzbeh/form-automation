"use client"

import { ArrowLeft, ArrowRight, FolderOpen } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { FormIcon, FormsView, RequestSteps } from "@/components/forms-view"
import { RequestReview } from "@/components/request-review"
import { portfolioHref, portfoliosFor } from "@/lib/portfolios"
import { recordHref } from "@/lib/record-href"
import { formatJalali, formatToman, parseAmount, TODAY, toFa } from "@/lib/dates"
import { availableForms, correspondenceForm, inputErrors, readCorrespondenceSelection, type EmployeeForm, type RequestField } from "@/lib/employee-forms"
import { BuilderMoves } from "@/components/builder-questions"
import { moveBuilderItem } from "@/lib/form-builder"
import { prepareDeskRequest } from "@/lib/desk"
import { Button } from "@/components/ui/button"
import { ChoiceSelect, MultiChoice, SearchChoice, type Choice } from "@/components/ui/form-choice"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { parseMultipleChoices, validateForm } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { Letter, PreparedLetter } from "@/lib/types"

export function NewLetterView() {
  const params = useSearchParams()
  const { directory, currentUser, forms, letters } = useStore()
  const desk = portfoliosFor(letters, currentUser, directory).find(({ company }) => company.id === params.get("desk"))
  const templateId = params.get("form")
  const kind = params.get("kind")
  if (!templateId && !kind) return <FormsView choosing />

  const form = !templateId && kind === "correspondence" ? correspondenceForm : availableForms(currentUser, forms, directory).find((item) =>
    templateId ? item.kind === "custom" && item.template.id === templateId : item.kind === kind
  )
  if (!form || (form.kind === "custom" && validateForm(form.template, directory))) {
    return (
      <div className="surface empty-state">
        <FolderOpen /><h1>این فرم در دسترس نیست</h1>
        <Link href="/letters/new" className="quiet-link">بازگشت به فرم‌های من</Link>
      </div>
    )
  }
  const destination = form.kind === "correspondence" && desk && !desk.own ? desk.company.id : undefined
  return <RequestEditor key={JSON.stringify([currentUser.id, kind, templateId, desk?.company.id])}
    form={form} desk={desk?.company.id} initialValues={destination ? { company: encodeSelection([destination]) } : {}} />
}

export function RequestEditor({ form, revision, initialValues = {}, onCancel, desk }: {
  desk?: string
  form: EmployeeForm
  revision?: Letter
  initialValues?: Record<string, string>
  onCancel?: () => void
}) {
  const router = useRouter()
  const { directory, currentUser, sendReviewed, resubmit } = useStore()
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState("")
  const [review, setReview] = useState<PreparedLetter | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (!review) heading.current?.focus() }, [review])

  function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const issues = inputErrors(form, values)
    setErrors(issues)
    const first = form.fields.find((field) => issues[field.variable])
    if (first) {
      const row = event.currentTarget.querySelector(`[data-request-field="${CSS.escape(first.variable)}"]`)
      row?.querySelector<HTMLElement>('[role="combobox"], input:not([type="hidden"]), textarea')?.focus()
      return
    }
    const requester = revision ? { ...currentUser, companyId: revision.companyId } : currentUser
    const result = prepareDeskRequest(form, requester, values, directory)
    if (!result.ok) {
      setProblem(result.error)
      return
    }
    setProblem("")
    setReview(result.letter)
  }

  if (review) {
    return (
      <RequestReview
        letter={review}
        originalCode={revision?.code}
        original={revision}
        attachments={revision?.attachments}
        onEdit={() => setReview(null)}
        onSend={async () => {
          if (revision) {
            const result = await resubmit(revision.id, review)
            if ("error" in result) return result.error
            toast.success(result.message)
            onCancel?.()
            return
          }
          const result = await sendReviewed(review)
          if ("error" in result) return result.error
          toast.success("درخواست شما ارسال شد.")
          setValues({})
          setReview(null)
          router.replace(recordHref("letters", result.id) + (desk ? "?desk=" + encodeURIComponent(desk) : ""))
        }}
      />
    )
  }

  const correspondence = form.kind === "correspondence"
  const destinationIds = correspondence ? readCorrespondenceSelection(values.company) ?? [] : []
  const recipientIds = correspondence ? readCorrespondenceSelection(values.recipient) ?? [] : []
  const directoryOptions: Record<string, Choice[]> = {}
  if (correspondence) {
    const colleagues = directory.users.filter((person) => person.id !== currentUser.id)
    directoryOptions.company = directory.companyOrder.filter((id) => colleagues.some((person) => person.companyId === id))
      .map((id) => ({ value: id, label: directory.companies[id].name }))
    directoryOptions.recipient = colleagues.filter((person) => destinationIds.includes(person.companyId))
      .map((person) => ({ value: person.id, label: person.name + " · " + directory.companies[person.companyId].name }))
  }

  function updateField(variable: string, value: string) {
    if (correspondence && variable === "company") {
      const destinations = readCorrespondenceSelection(value) ?? []
      setValues((current) => {
        const recipients = (readCorrespondenceSelection(current.recipient) ?? []).filter((id) => {
          const person = directory.userById(id)
          return person && destinations.includes(person.companyId)
        })
        return { ...current, company: value, recipient: encodeSelection(recipients) }
      })
      setErrors((current) => ({ ...current, company: "", recipient: "" }))
    } else {
      setValues((current) => ({ ...current, [variable]: value }))
      setErrors((current) => ({ ...current, [variable]: "" }))
    }
    setProblem("")
  }

  return (
    <div className="request-workspace">
      <header className="request-heading">
        {revision ? <button className="quiet-link" type="button" onClick={onCancel}><ArrowRight size={14} />بازگشت به نامه</button> :
          <Link href={desk ? portfolioHref(desk) : "/letters/new"}><ArrowRight size={14} />{desk ? "بازگشت به کارتابل" : "بازگشت"}</Link>}
        <h1 ref={heading} tabIndex={-1}>{revision ? `اصلاح ${form.title}` : form.title}</h1>
      </header>
      {!revision && <RequestSteps current={2} />}
      <form className="surface request-form" onSubmit={preview} noValidate>
        <header className="request-form-head">
          <FormIcon kind={form.kind} />
          <div><h2>{form.kind === "correspondence" ? "مشخصات نامه" : "اطلاعات درخواست"}</h2><p>درخواست‌کننده · {currentUser.name}</p></div>
        </header>
        <div className="request-fields">
          {form.fields.map((field) => (
            <EmployeeField
              key={field.variable}
              field={field}
              value={values[field.variable] ?? ""}
              error={errors[field.variable]}
              choices={directoryOptions[field.variable]}
              allowSelectAll={Boolean(directoryOptions[field.variable])}
              disabled={correspondence && field.variable === "recipient" && !destinationIds.length}
              onChange={(value) => updateField(field.variable, value)}
            />
          ))}
        </div>
        {recipientIds.length > 1 && <section className="registry-order">
          <h3>ترتیب امضا</h3>
          <ol>{recipientIds.map((id, index) => <li key={id}>
            <span>{toFa(index + 1)}. {directory.actorName(id)}</span>
            <BuilderMoves index={index} length={recipientIds.length} label={directory.actorName(id)}
              onMove={(offset) => updateField("recipient", encodeSelection(moveBuilderItem(recipientIds, index, offset)))} />
          </li>)}</ol>
        </section>}
        {problem && <p className="request-error" role="alert">{problem}</p>}
        <footer className="request-actions">

          <Button type="submit" className="primary-action">بازبینی و ارسال<ArrowLeft size={16} /></Button>
        </footer>
      </form>
    </div>
  )
}

type FieldProps = {
  field: RequestField
  value: string
  choices?: Choice[]
  allowSelectAll?: boolean
  disabled?: boolean
  error?: string
  onChange: (value: string) => void
}

function encodeSelection(selected: string[]) {
  return selected.length ? JSON.stringify(selected) : ""
}

export function EmployeeField({ field, value, error, choices, allowSelectAll, disabled, onChange }: FieldProps) {
  const id = useId()
  const amount = field.type === "amount" ? parseAmount(value) : null
  const hint = amount ? formatToman(amount) : ""
  const props = {
    id,
    name: field.variable,
    value,
    required: field.required,
    "aria-invalid": Boolean(error),
    "aria-describedby": error || hint ? `${id}-help` : undefined,
  }
  const choicesForField = field.type === "date" ? Array.from({ length: 30 }, (_, index) => ({
    value: String(index + 1), label: formatJalali({ ...TODAY, d: index + 1 }),
  })) : choices ?? field.options?.filter(Boolean).map((option) => ({ value: option, label: option })) ?? []
  const selectedIds = field.type === "multiselect" ? (allowSelectAll ? readCorrespondenceSelection(value) : parseMultipleChoices(value)) ?? [] : []
  const allSelected = choicesForField.length > 0 && choicesForField.every((item) => selectedIds.includes(item.value))
  const wide = field.type === "textarea" || field.type === "multiselect"
  const ChoiceControl = choices || choicesForField.length > 6 ? SearchChoice : ChoiceSelect
  return (
    <div data-request-field={field.variable} className={`request-field ${wide ? "wide-field" : ""}`}>
      <div className="request-field-heading">
        <Label htmlFor={id}>{field.label}{!field.required && <small>اختیاری</small>}</Label>
        {allowSelectAll && !disabled && <div className="flex flex-wrap gap-1">
          {!allSelected && choicesForField.length > 1 && <Button
            type="button" variant="ghost" size="sm" onClick={() => onChange(encodeSelection(choicesForField.map((item) => item.value)))}
            aria-label={`انتخاب همهٔ ${field.label}`}>
            انتخاب همه
          </Button>}
          {selectedIds.length > 0 && <Button type="button" variant="ghost" size="sm"
            onClick={() => onChange("")} aria-label={`پاک کردن همهٔ ${field.label}`}>
            پاک کردن همه
          </Button>}
        </div>}
      </div>
      {field.type === "multiselect" ? (
        <MultiChoice {...props} items={choicesForField} value={selectedIds} disabled={disabled}
          placeholder={disabled ? "ابتدا شرکت مقصد را انتخاب کنید" : undefined}
          onChange={(selected) => onChange(encodeSelection(selected))} />
      ) : field.type === "date" || field.type === "select" ? (
        <ChoiceControl {...props} items={choicesForField} disabled={disabled}
          placeholder={field.type === "date" ? "انتخاب تاریخ" : choices || choicesForField.length > 6 ? "جستجو و انتخاب" : "انتخاب کنید"}
          {...(ChoiceControl === ChoiceSelect ? { clearable: !field.required } : {})} onChange={onChange} />
      ) : field.type === "textarea" ? (
        <Textarea {...props} rows={3} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input {...props} type="text"
          inputMode={field.type === "amount" || field.integer ? "numeric" : field.type === "number" ? "decimal" : "text"}
          onChange={(event) => onChange(event.target.value)} />
      )}
      {(error || hint) && <p id={`${id}-help`} className={error ? "request-error" : "field-hint"} role={error ? "alert" : undefined}>{toFa(error || hint || "")}</p>}
    </div>
  )
}
