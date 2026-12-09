"use client"

import { ArrowLeft, ArrowRight, FolderOpen } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { FormIcon, FormsView, RequestSteps } from "@/components/forms-view"
import { RequestReview } from "@/components/request-review"
import { recordHref } from "@/lib/record-href"
import { formatJalali, formatToman, parseAmount, TODAY, toFa } from "@/lib/dates"
import { availableForms, correspondenceForm, inputErrors, prepareRequest, type EmployeeForm, type RequestField } from "@/lib/employee-forms"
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
  const { directory, currentUser, forms } = useStore()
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
  return <RequestEditor key={JSON.stringify([currentUser.id, kind, templateId])} form={form} />
}

export function RequestEditor({ form, revision, initialValues = {}, onCancel }: {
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
    const result = prepareRequest(form, requester, values, revision?.createdAt, directory)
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
        onSend={() => {
          if (revision) {
            const result = resubmit(revision.id, review)
            if ("error" in result) return result.error
            toast.success(result.message)
            onCancel?.()
            return
          }
          const result = sendReviewed(review)
          if ("error" in result) return result.error
          toast.success("درخواست شما ارسال شد.")
          setValues({})
          setReview(null)
          router.replace(recordHref("letters", result.id))
        }}
      />
    )
  }

  const directoryOptions: Record<string, { value: string; label: string }[]> = {}
  if (form.kind === "correspondence") {
    const colleagues = directory.users.filter(person => person.id !== currentUser.id)
    directoryOptions.company = directory.companyOrder.filter(id => colleagues.some(person => person.companyId === id))
      .map(id => ({ value: id, label: directory.companies[id].name }))
    directoryOptions.recipient = colleagues.filter(person => person.companyId === values.company)
      .map(person => ({ value: person.id, label: person.title + " · " + person.name }))
  }

  return (
    <div className="request-workspace">
      <header className="request-heading">
        {revision ? <button className="quiet-link" type="button" onClick={onCancel}><ArrowRight size={14} />بازگشت به نامه</button> :
          <Link href="/letters/new"><ArrowRight size={14} />بازگشت</Link>}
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
              disabled={form.kind === "correspondence" && field.variable === "recipient" && !values.company}
              onChange={(value) => {
                setValues(current => form.kind === "correspondence" && field.variable === "company"
                  ? { ...current, company: value, recipient: "" }
                  : { ...current, [field.variable]: value })
                setErrors((current) => ({ ...current, [field.variable]: "" }))
                setProblem("")
              }}
            />
          ))}
        </div>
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
  disabled?: boolean
  error?: string
  onChange: (value: string) => void
}

export function EmployeeField({ field, value, error, choices, disabled, onChange }: FieldProps) {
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
  const wide = field.type === "textarea" || field.type === "multiselect"
  const ChoiceControl = choices || choicesForField.length > 6 ? SearchChoice : ChoiceSelect
  return (
    <div data-request-field={field.variable} className={`request-field ${wide ? "wide-field" : ""}`}>
      <Label htmlFor={id}>{field.label}{!field.required && <small>اختیاری</small>}</Label>
      {field.type === "multiselect" ? (
        <MultiChoice {...props} items={choicesForField} value={parseMultipleChoices(value) ?? []}
          disabled={disabled} onChange={(selected) => onChange(selected.length ? JSON.stringify(selected) : "")} />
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
