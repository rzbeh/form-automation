"use client"

import { ArrowLeft, ArrowRight, Eye, FolderOpen } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { FormIcon, FormsView, RequestSteps } from "@/components/forms-view"
import { RequestReview } from "@/components/request-review"
import { recordHref } from "@/lib/record-href"
import { formatJalali, formatToman, parseAmount, TODAY, toFa } from "@/lib/dates"
import { availableForms, inputErrors, prepareRequest, type EmployeeForm, type RequestField } from "@/lib/employee-forms"
import { validateForm } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { Letter, PreparedLetter } from "@/lib/types"

export function NewLetterView() {
  const params = useSearchParams()
  const { currentUser, forms } = useStore()
  const templateId = params.get("form")
  const kind = params.get("kind")
  if (!templateId && !kind) return <FormsView choosing />

  const form = availableForms(currentUser, forms).find((item) =>
    templateId ? item.kind === "custom" && item.template.id === templateId : item.kind === kind
  )
  if (!form || (form.kind === "custom" && validateForm(form.template))) {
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
  const { currentUser, sendReviewed, resubmit } = useStore()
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
      const control = event.currentTarget.elements.namedItem(first.variable)
      if (control instanceof HTMLElement) control.focus()
      return
    }
    const result = prepareRequest(form, currentUser, values, revision?.createdAt)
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

  return (
    <div className="request-workspace">
      <header className="request-heading">
        {revision ? <button className="quiet-link" type="button" onClick={onCancel}><ArrowRight size={14} />بازگشت به نامه</button> :
          <Link href="/letters/new"><ArrowRight size={14} />انتخاب فرم دیگر</Link>}
        <h1 ref={heading} tabIndex={-1}>{revision ? `اصلاح ${form.title}` : form.title}</h1>
      </header>
      {!revision && <RequestSteps current={2} />}
      <form className="surface request-form" onSubmit={preview} noValidate>
        <header className="request-form-head">
          <FormIcon kind={form.kind} />
          <div><h2>اطلاعات درخواست</h2><p>درخواست‌کننده · {currentUser.name}</p></div>
        </header>
        <div className="request-fields">
          {form.fields.map((field) => (
            <EmployeeField
              key={field.variable}
              field={field}
              value={values[field.variable] ?? ""}
              error={errors[field.variable]}
              onChange={(value) => {
                setValues((current) => ({ ...current, [field.variable]: value }))
                setErrors((current) => ({ ...current, [field.variable]: "" }))
                setProblem("")
              }}
            />
          ))}
        </div>
        {problem && <p className="request-error" role="alert">{problem}</p>}
        <footer className="request-actions">
          <span><Eye size={15} />مرحله بعد، بازبینی متن نهایی</span>
          <button type="submit" className="primary-action">بازبینی درخواست<ArrowLeft size={16} /></button>
        </footer>
      </form>
    </div>
  )
}

type FieldProps = {
  field: RequestField
  value: string
  error?: string
  onChange: (value: string) => void
}

export function EmployeeField({ field, value, error, onChange }: FieldProps) {
  const id = `request-${field.variable}`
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
  const select = field.type === "date" || field.type === "select"
  return (
    <div className={`request-field ${field.type === "textarea" ? "wide-field" : ""}`}>
      <label htmlFor={id}>{field.label}{!field.required && <small>اختیاری</small>}</label>
      {select ? (
        <select {...props} onChange={(event) => onChange(event.target.value)}>
          <option value="">{field.type === "date" ? "انتخاب تاریخ" : "انتخاب کنید"}</option>
          {field.type === "date"
            ? Array.from({ length: 30 }, (_, i) => (
                <option key={i + 1} value={i + 1}>{formatJalali({ ...TODAY, d: i + 1 })}</option>
              ))
            : field.options?.filter(Boolean).map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : field.type === "textarea" ? (
        <textarea {...props} rows={3} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input {...props} type="text"
          inputMode={field.type === "amount" || field.integer ? "numeric" : field.type === "number" ? "decimal" : "text"}
          onChange={(event) => onChange(event.target.value)} />
      )}
      {(error || hint) && <p id={`${id}-help`} className={error ? "request-error" : "field-hint"} role={error ? "alert" : undefined}>{toFa(error || hint || "")}</p>}
    </div>
  )
}
