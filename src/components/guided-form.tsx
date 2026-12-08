"use client"

import { ArrowRight, Check, ClipboardList, Eye, ListPlus, Plus, Route, Settings, X } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { RequestSteps } from "@/components/forms-view"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { LetterDocument } from "@/components/letter-document"
import { EmployeeField } from "@/components/new-letter-view"
import { RoutePreview } from "@/components/route-preview"
import { useAddedQuestionFocus } from "@/components/use-added-question-focus"
import { formatToman, TODAY } from "@/lib/dates"
import { addSuggestedField, addWrittenQuestion, builderSteps, fieldTypes, exampleAmounts, exampleValues, removeSuggestedField, suggestedFields } from "@/lib/form-builder"
import { policyNames, prepareTemplate } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { FieldType, FormTemplate } from "@/lib/types"

export function GuidedForm({ form, advanced }: { form: FormTemplate; advanced: (panel: string) => ReactNode }) {
  const store = useStore()
  const router = useRouter()
  const titleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const { focusAfterAdd, questionRef } = useAddedQuestionFocus()
  const [screen, setScreen] = useState<"questions" | "review" | "advanced">("questions")
  const [panel, setPanel] = useState("اطلاعات فرم")
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState("")
  const [publishing, setPublishing] = useState(false)
  const [sampleUserId, setSampleUserId] = useState("")
  const scope = form.companyId === "all" ? "همه شرکت‌ها" : store.directory.companies[form.companyId].name
  const eligible = store.users.filter((user) => form.companyId === "all" || user.companyId === form.companyId)
  const requester = eligible.find((user) => user.id === sampleUserId) ?? eligible[0] ?? store.currentUser
  const sample = { ...exampleValues(form, exampleAmounts[0]), ...answers }
  const preview = prepareTemplate(form, requester.id, sample, TODAY, store.directory)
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
    router.push("/forms/builder")
  }

  const title = screen === "questions" ? "تنظیم پرسش‌ها" : screen === "review" ? "بازبینی و انتشار" : "تنظیمات پیشرفته"
  return (
    <div className="request-workspace">
      <header className={screen === "review" ? "request-heading" : "request-heading builder-toolbar"}>
        <div>
          <Link href="/forms/builder"><ArrowRight size={14} />فرم‌ساز</Link>
          <h1 ref={heading} tabIndex={-1}>{title}</h1>
        </div>
        {screen !== "review" && (
          <div className="builder-toolbar-actions">
            {screen === "questions" ? (
              <button type="button" className="builder-settings" onClick={() => { setProblem(""); setPanel("اطلاعات فرم"); setScreen("advanced") }}>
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
      {screen === "advanced" ? advanced(panel) : screen === "questions" ? (
        <div className="builder-grid">
          <section className="surface builder-panel">
            <div className="request-field mb-6">
              <label htmlFor={titleId}>نام فرم</label>
              <Input id={titleId} placeholder="مثلاً درخواست انتقال تجهیزات" value={form.title} onChange={(e) => updateForm({ ...form, title: e.target.value })} />
            </div>
            <h2><ClipboardList size={18} />پیش‌نمایش فرم کارکنان</h2>

            {!form.fields.length && <p className="builder-hint">هنوز پرسشی به فرم اضافه نشده است.</p>}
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
              <h2><ListPlus size={18} />افزودن پرسش</h2>
              <QuestionComposer form={form} onAdd={addQuestion} />
              {suggestions.length > 0 && <details className="mt-4">
                <summary className="cursor-pointer text-sm">پرسش‌های پیشنهادی</summary>
                <div className="mt-2 grid gap-2">{suggestions.map((field) =>
                  <button key={field.variable} type="button" className="builder-add" onClick={() => addQuestion(addSuggestedField(form, field))}>
                    <Plus size={15} />{field.label}
                  </button>
                )}</div>
              </details>}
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
              {form.route.some((rule) => rule.kind === "role") && eligible.length > 1 && (
                <label className="request-field mt-3">ثبت‌کنندهٔ نمونه
                  <select value={requester.id} onChange={(event) => { setSampleUserId(event.target.value); setProblem("") }}>
                    {eligible.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                  </select>
                </label>
              )}
              {preview.ok && <div className="my-4"><RoutePreview steps={preview.letter.steps} /></div>}
              <Button variant="outline" type="button" onClick={() => { setProblem(""); setPanel("تأییدکنندگان"); setScreen("advanced") }}>
                <Route />ویرایش ترتیب امضاها
              </Button>
            </section>
          </aside>
        </div>
      ) : preview.ok && (
        <>
          <div className="request-heading"><h2 className="text-lg font-bold">نمونه تکمیل‌شدهٔ «{form.title}»</h2>
            <p>ثبت‌کنندهٔ نمونه · {requester.name} · {store.directory.companies[requester.companyId].name}</p>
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

          <button type="button" className="primary-action" disabled={publishing || !preview.ok} onClick={publish}><Check size={16} />تأیید و انتشار</button>
        </footer>
      </>}
    </div>
  )
}

function QuestionComposer({ form, onAdd }: { form: FormTemplate; onAdd: (next: FormTemplate) => void }) {
  const id = useId()
  const [label, setLabel] = useState("")
  const [type, setType] = useState<FieldType>("text")
  const [required, setRequired] = useState(true)
  const [choices, setChoices] = useState("")
  const [error, setError] = useState("")

  return (
    <form className="mt-4 grid gap-3" onChange={() => setError("")} onSubmit={(event) => {
      event.preventDefault()
      const options = choices.split(/[,،\n]/)
      const next = addWrittenQuestion(form, { label, type, required, options })
      if (next === form) {
        setError(label.trim().length < 2 || form.fields.some((f) => f.label === label.trim())
          ? "برای پرسش یک عنوان تازه با حداقل دو حرف بنویسید." : "حداقل دو گزینه متفاوت بنویسید.")
        return
      }
      onAdd(next)
      setLabel("")
      setChoices("")
      setType("text")
      setRequired(true)
      setError("")
    }}>
      <div className="request-field">
        <label htmlFor={`${id}-custom-question`}>عنوان پرسش</label>
        <Input id={`${id}-custom-question`} value={label} onChange={(e) => setLabel(e.target.value)} />
      </div>
      <div className="request-field">
        <label htmlFor={`${id}-question-type`}>نوع پاسخ</label>
        <select id={`${id}-question-type`} value={type} onChange={(e) => setType(e.target.value as FieldType)}>
          {fieldTypes.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
      </div>
      {type === "select" && <div className="request-field">
        <label htmlFor={`${id}-question-options`}>گزینه‌ها (هر گزینه در یک سطر)</label>
        <Textarea id={`${id}-question-options`} rows={3} value={choices} onChange={(e) => setChoices(e.target.value)} />
      </div>}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-primary" checked={required} onChange={(e) => setRequired(e.target.checked)} />
        پاسخ الزامی
      </label>
      {error && <p role="alert" className="request-error">{error}</p>}
      <Button type="submit" variant="outline"><Plus />افزودن به فرم</Button>
    </form>
  )
}
