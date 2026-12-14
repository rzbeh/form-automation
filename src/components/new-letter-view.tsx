"use client"

import { ArrowLeft, ArrowRight, FolderOpen, Save } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { FormIcon, FormsView, letterSteps, RequestSteps } from "@/components/forms-view"
import { OfficeHeading } from "@/components/office-heading"
import { RequestReview } from "@/components/request-review"
import { portfolioHref, portfoliosFor } from "@/lib/portfolios"
import { recordHref } from "@/lib/record-href"
import { availableForms, changeDestination, correspondenceAddress, correspondenceForm, encodeSelection, inputErrors, type EmployeeForm } from "@/lib/employee-forms"
import { prepareDeskRequest, type LetterDraft } from "@/lib/desk"
import { EmployeeField } from "@/components/employee-field"
import { LetterComposer } from "@/components/letter-composer"
import { Button } from "@/components/ui/button"
import { validateForm } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { Letter, PreparedLetter } from "@/lib/types"

export function NewLetterView() {
  const params = useSearchParams()
  const { directory, currentUser, forms, letters, letterDrafts } = useStore()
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
  const draftId = params.get("draft")
  const draft = letterDrafts.find((item) => item.id === draftId)
  if (draftId && (!draft || form.kind !== "correspondence")) {
    return <div className="surface empty-state"><h1>پیش‌نویس در دسترس نیست</h1>
      <Link href="/" className="quiet-link">کارتابل‌ها</Link></div>
  }
  const destination = form.kind === "correspondence" && desk && !desk.own ? desk.company.id : undefined
  return <RequestEditor key={JSON.stringify([currentUser.id, kind, templateId, desk?.company.id, draftId])}
    form={form} draft={draft} desk={draft?.desk ?? desk?.company.id}
    initialValues={draft?.values ?? (destination ? { company: encodeSelection([destination]) } : {})} />
}

export function RequestEditor({ form, revision, initialValues = {}, onCancel, desk, draft }: {
  draft?: LetterDraft
  desk?: string
  form: EmployeeForm
  revision?: Letter
  initialValues?: Record<string, string>
  onCancel?: () => void
}) {
  const router = useRouter()
  const { directory, currentUser, sendReviewed, resubmit, saveLetter } = useStore()
  const correspondence = form.kind === "correspondence"
  const [source] = useState(() => draft && { id: draft.id, version: draft.version })
  const [saving, setSaving] = useState(false)
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState("")
  const [review, setReview] = useState<PreparedLetter | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const address = correspondence ? correspondenceAddress(values, currentUser, directory) : null
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    heading.current?.closest("main")?.scrollTo({ top: 0 })
  }, [review])

  async function save() {
    if (saving) return
    setSaving(true)
    const origin = desk ?? currentUser.companyId
    const error = await saveLetter(origin, values, source)
    if (error) {
      setSaving(false)
      toast.error(error)
      return
    }
    toast.success("پیش‌نویس در کارتابل ذخیره شد.")
    router.replace(portfolioHref(origin))
  }

  function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const issues = { ...inputErrors(form, values), ...address?.errors }
    setErrors(issues)
    const first = form.fields.find((field) => issues[field.variable])
    if (first) {
      const row = event.currentTarget.querySelector(`[data-request-field="${CSS.escape(first.variable)}"]`)
      row?.querySelector<HTMLElement>('[role="combobox"], .date-trigger, input:not([type="hidden"]), textarea')?.focus()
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
          const result = await sendReviewed(review, source)
          if ("error" in result) return result.error
          toast.success(correspondence ? "نامه ارسال شد." : "درخواست شما ارسال شد.")
          router.replace(recordHref("letters", result.id) + (desk ? "?desk=" + encodeURIComponent(desk) : ""))
        }}
      />
    )
  }

  function updateField(variable: string, value: string) {
    const changingCompany = correspondence && variable === "company"
    setValues((current) => changingCompany
      ? changeDestination(current, value, directory)
      : { ...current, [variable]: value })
    setErrors((current) => changingCompany
      ? { ...current, company: "", recipient: "" }
      : { ...current, [variable]: "" })
    setProblem("")
  }

  return (
    <div className="request-workspace" data-correspondence={correspondence}>
      <OfficeHeading title={revision ? `اصلاح ${form.title}` : form.title} headingRef={heading}
        actions={correspondence && !revision && <Button type="button" variant="outline" className="office-button"
          disabled={saving || !Object.values(values).some((value) => value.trim())} onClick={save}>
          <Save />{saving ? "در حال ذخیره…" : "ذخیره و خروج"}
        </Button>}
        back={revision ? undefined : desk ? { href: portfolioHref(desk), label: "بازگشت به کارتابل" } : { href: correspondence ? "/" : "/forms", label: correspondence ? "کارتابل‌ها" : "فرم‌های من" }}
        backControl={revision && <button className="desk-back" type="button" onClick={onCancel}><ArrowRight size={16} />بازگشت به نامه</button>} />
      {!revision && <RequestSteps current={correspondence ? 1 : 2} labels={correspondence ? letterSteps : undefined} label={correspondence ? "مراحل ارسال نامه" : undefined} />}
      {address ? <LetterComposer values={values} errors={errors} problem={problem} address={address}
        revision={revision} saving={saving} onChange={updateField} onPreview={preview} />
      : <form className="surface request-form" onSubmit={preview} noValidate>
        <header className="request-form-head">
          <FormIcon kind={form.kind} />
          <div><h2>اطلاعات درخواست</h2><p>درخواست‌کننده · {currentUser.name} · {directory.companies[currentUser.companyId].name}</p></div>
        </header>
        <div className="request-fields">
          {form.fields.map((field) => (
            <EmployeeField
              key={field.variable}
              field={field}
              value={values[field.variable] ?? ""}
              error={errors[field.variable]}
              onChange={(value) => updateField(field.variable, value)}
            />
          ))}
        </div>
        {problem && <p className="request-error" role="alert">{problem}</p>}
        <footer className="request-actions">
          <Button type="submit" className="primary-action">بازبینی درخواست<ArrowLeft size={16} /></Button>
        </footer>
      </form>}
    </div>
  )
}
