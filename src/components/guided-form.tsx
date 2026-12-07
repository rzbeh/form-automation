"use client"

import { ArrowRight, Check, ClipboardList, Eye, ListPlus, Plus, Route, Settings, X } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { RequestSteps } from "@/components/forms-view"
import { LetterDocument } from "@/components/letter-document"
import { EmployeeField } from "@/components/new-letter-view"
import { RoutePreview } from "@/components/route-preview"
import { useAddedQuestionFocus } from "@/components/use-added-question-focus"
import { formatToman, TODAY } from "@/lib/dates"
import { addSuggestedField, addWrittenQuestion, builderSteps, exampleAmounts, exampleValues, removeSuggestedField, suggestedFields } from "@/lib/form-builder"
import { policyNames, prepareTemplate, routeSummary } from "@/lib/forms"
import { companies, COMPANY_CEILING, GROUP_CEILING } from "@/lib/org"
import { useStore } from "@/lib/store"
import type { FormTemplate } from "@/lib/types"

export function GuidedForm({ form, advanced }: { form: FormTemplate; advanced: ReactNode }) {
  const store = useStore()
  const router = useRouter()
  const heading = useRef<HTMLHeadingElement>(null)
  const { focusAfterAdd, questionRef } = useAddedQuestionFocus()
  const [screen, setScreen] = useState<"questions" | "review" | "advanced">("questions")
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState("")
  const [newLabel, setNewLabel] = useState("")
  const [labelIssue, setLabelIssue] = useState("")
  const [publishing, setPublishing] = useState(false)
  const scope = form.companyId === "all" ? "همه شرکت‌ها" : companies[form.companyId].name
  const requester = store.users.find((user) => form.companyId === "all" || user.companyId === form.companyId)!
  const sample = { ...exampleValues(form, exampleAmounts[0]), ...answers }
  const preview = prepareTemplate(form, requester.id, sample, TODAY)
  const amountFields = form.fields.filter((field) => field.type === "amount")
  const suggestions = suggestedFields(form)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    heading.current?.closest("main")?.scrollTo({ top: 0 })
  }, [screen])

  function updateForm(next: FormTemplate) {
    setProblem("")
    store.saveDraft(next)
  }

  function addQuestion(next: FormTemplate) {
    if (next === form) return
    focusAfterAdd(next.fields[next.fields.length - 1].id)
    updateForm(next)
  }

  function changePolicy(policy: FormTemplate["policy"]) {
    let fields = form.fields
    if (policy === "expense" && !amountFields.some((f) => f.required)) {
      if (amountFields.length) {
        fields = fields.map((f) => f === amountFields[0] ? { ...f, required: true } : f)
      } else {
        let variable = "مبلغ"
        while (fields.some((f) => f.variable === variable)) variable += "هزینه"
        fields = [...fields, { id: "amount-" + variable, variable, label: "مبلغ برآوردی (تومان)", required: true, type: "amount", options: [] }]
      }
    }
    updateForm({ ...form, fields, policy })
  }

  function review() {
    if (!preview.ok) {
      setProblem(preview.error)
      return
    }
    setProblem("")
    setScreen("review")
  }

  function publish() {
    if (!preview.ok || publishing) return
    const error = store.publishForm(form)
    if (error) {
      setProblem(error)
      return
    }
    setPublishing(true)
    toast.success(`فرم «${form.title}» برای کارکنان ${scope} منتشر شد.`)
    router.push("/forms")
  }

  const title = screen === "questions" ? "تنظیم پرسش‌ها" : screen === "review" ? "بازبینی و انتشار" : "تنظیمات پیشرفته"
  return (
    <div className="request-workspace">
      <header className={screen === "review" ? "request-heading" : "request-heading builder-toolbar"}>
        <div>
          <Link href="/forms"><ArrowRight size={14} />فرم‌های من</Link>
          <h1 ref={heading} tabIndex={-1}>{title}</h1>
        </div>
        {screen !== "review" && (
          <div className="builder-toolbar-actions">
            {screen === "questions" ? (
              <button type="button" className="builder-settings" onClick={() => { setProblem(""); setScreen("advanced") }}>
                <Settings size={17} aria-hidden="true" />تنظیمات پیشرفته
              </button>
            ) : (
              <button type="button" className="builder-settings" onClick={() => { setProblem(""); setScreen("questions") }}>
                <ArrowRight size={16} aria-hidden="true" />بازگشت به تنظیم پرسش‌ها
              </button>
            )}
            <button type="button" className="primary-action" onClick={review}>
              <Eye size={16} aria-hidden="true" />بازبینی فرم
            </button>
          </div>
        )}
        {screen !== "review" && problem && <div role="alert" className="request-error">{problem}</div>}
      </header>
      <RequestSteps current={screen === "review" ? 3 : 2} labels={builderSteps} label="مراحل ساخت فرم" />
      {screen === "advanced" ? advanced : screen === "questions" ? (
        <div className="builder-grid">
          <section className="surface builder-panel">
            <div className="request-field mb-6">
              <label htmlFor="form-title">نام فرم</label>
              <input id="form-title" value={form.title} onChange={(e) => updateForm({ ...form, title: e.target.value })} />
            </div>
            <h2><ClipboardList size={18} />فرم کارکنان</h2>
            <p className="builder-hint">پاسخ‌ها برای نمایش نمونه هستند. کارکنان این فرم را خالی دریافت می‌کنند.</p>
            <div className="request-fields mt-5">
              {form.fields.map((field) => <div key={field.id} ref={questionRef} data-question-id={field.id} className={field.type === "textarea" ? "wide-field" : ""}>
                <EmployeeField field={field} value={sample[field.variable] ?? ""} onChange={(value) => {
                  setAnswers((current) => ({ ...current, [field.variable]: value }))
                  setProblem("")
                }} />
                {field.id.startsWith("quick-") && removeSuggestedField(form, field) !== form &&
                  <button type="button" aria-label={`برداشتن ${field.label}`} className="builder-remove" onClick={() => updateForm(removeSuggestedField(form, field))}>
                    <X size={13} />برداشتن پرسش
                  </button>}
              </div>)}
            </div>
          </section>
          <aside className="builder-side">
            <section className="surface builder-panel">
              <h2><ListPlus size={18} />پرسش‌های پیشنهادی</h2>
              <div className="mt-3 grid gap-2">{suggestions.map((field) =>
                <button key={field.variable} type="button" className="builder-add" onClick={() => addQuestion(addSuggestedField(form, field))}>
                  <Plus size={15} />افزودن {field.label}
                </button>
              )}</div>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm">پرسش دلخواه</summary>
                <form className="request-field mt-3" onSubmit={(e) => {
                  e.preventDefault()
                  const next = addWrittenQuestion(form, newLabel)
                  if (next === form) {
                    setLabelIssue("یک عنوان تازه با دست‌کم دو حرف وارد کنید.")
                    return
                  }
                  addQuestion(next)
                  setNewLabel("")
                  setLabelIssue("")
                }}>
                  <label htmlFor="custom-question">عنوان پرسش</label>
                  <input id="custom-question" value={newLabel} onChange={(e) => { setNewLabel(e.target.value); setLabelIssue("") }} />
                  {labelIssue && <p role="alert" className="request-error">{labelIssue}</p>}
                  <button type="submit" className="quiet-link mt-2"><Plus size={14} />افزودن پرسش</button>
                </form>
              </details>
            </section>
            <section className="surface builder-panel">
              <h2><Route size={18} />روال تأیید</h2>
              <p className="builder-hint">برای کارکنان {scope}</p>
              <div className="request-field mt-3">
                <select aria-label="روال تأیید" value={form.policy ?? "custom"} onChange={(e) => changePolicy(e.target.value === "custom" ? undefined : e.target.value as FormTemplate["policy"])}>
                  {(!form.policy || form.route.length > 0) && <option value="custom">مسیر اختصاصی این فرم</option>}
                  {Object.entries(policyNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select>
              </div>
              <p className="builder-hint">{form.policy === "expense"
                ? `بالاتر از ${formatToman(COMPANY_CEILING)} تأیید مالی و بازرگانی ستاد و بالاتر از ${formatToman(GROUP_CEILING)} تأیید مدیرعامل هم لازم است.`
                : routeSummary(form)}</p>
            </section>
          </aside>
        </div>
      ) : preview.ok && (
        <>
          <div className="request-heading"><h2 className="text-lg font-bold">نمونه تکمیل‌شدهٔ «{form.title}»</h2>
            <p>ثبت‌کنندهٔ نمونه · {requester.name} · {companies[requester.companyId].name}</p>
          </div>
          <div className="builder-grid">
            <LetterDocument letter={preview.letter} showTitle />
            <section className="surface builder-panel">
              <h2><Route size={18} />مسیر تأیید این درخواست</h2>
              {amountFields.length > 0 && <fieldset className="my-4">
                <legend className="mb-2 text-xs text-muted-foreground">اگر مبلغ درخواست تغییر کند</legend>
                <div className="builder-amounts">{exampleAmounts.map((value) => <button type="button" key={value}
                  aria-pressed={preview.letter.amount === value}
                  onClick={() => setAnswers((prev) => ({ ...prev, ...Object.fromEntries(amountFields.map((f) => [f.variable, String(value)])) }))}>
                  {formatToman(value)}
                </button>)}</div>
              </fieldset>}
              <div className="mt-4" aria-live="polite"><RoutePreview steps={preview.letter.steps} /></div>
            </section>
          </div>
        </>
      )}
      {screen === "review" && <>
        {(problem || !preview.ok) && <p role="alert" className="request-error">
          {problem || (!preview.ok && preview.error)}
        </p>}
        <footer className="builder-actions">
          <button type="button" className="quiet-link" onClick={() => setScreen("questions")}><ArrowRight size={15} />ویرایش فرم</button>
          <span className="text-xs text-muted-foreground">کارکنان نسخهٔ جدید را پس از انتشار می‌بینند.</span>
          <button type="button" className="primary-action" disabled={publishing || !preview.ok} onClick={publish}><Check size={16} />تأیید و انتشار</button>
        </footer>
      </>}
    </div>
  )
}
