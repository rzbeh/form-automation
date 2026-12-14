"use client"

import { Eye, Route, RotateCcw } from "lucide-react"
import { useId } from "react"
import { BuilderField } from "@/components/builder-questions"
import { EmployeeField } from "@/components/employee-field"
import { LetterDocument, Letterhead } from "@/components/letter-document"
import { RoutePreview } from "@/components/route-preview"
import { Button } from "@/components/ui/button"
import { SearchChoice } from "@/components/ui/form-choice"
import type { Jalali } from "@/lib/dates"
import type { sampleForm } from "@/lib/form-builder"
import { previewTemplate } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { FormTemplate } from "@/lib/types"

type Sample = ReturnType<typeof sampleForm>

export function SampleInputs({ form, sample, onChoose, onAnswer, onReset }: {
  form: FormTemplate
  sample: Sample
  onChoose: (id: string) => void
  onAnswer: (answers: Record<string, string>) => void
  onReset: () => void
}) {
  const { directory } = useStore()
  const id = useId()
  return <section className="surface studio-panel sample-inputs">
    <div className="studio-section-head">
      <h2>آزمایش فرم</h2>
      <Button type="button" variant="ghost" onClick={onReset}><RotateCcw/>بازنشانی پاسخ‌ها</Button>
    </div>
    {sample.requester && <BuilderField id={id} label="ثبت‌کنندهٔ نمونه">
      <SearchChoice id={id} value={sample.requester.id} onChange={onChoose}
        items={sample.eligible.map((user) => ({ value: user.id, label: user.name + " · " + directory.companies[user.companyId].name }))} />
    </BuilderField>}
    <div className="request-fields">
      {form.fields.map((field) => <EmployeeField key={field.id} field={field} value={sample.values[field.variable] ?? ""}
        onChange={(value) => onAnswer({ [field.variable]: value })} />)}
    </div>
  </section>
}

export function BuilderPreview({ form, sample, date }: { form: FormTemplate; sample: Sample; date: Jalali }) {
  const { currentUser, directory } = useStore()
  const { result, requester } = sample
  const draft = result?.ok || !requester ? result : previewTemplate(form, requester.id, sample.values, date, directory)
  return <aside id="sample-letter" className="builder-preview" aria-label="نمونهٔ نامه">
    <h2><Eye size={17}/>پیش‌نمایش نامه</h2>
    {draft?.ok ? <>
      <LetterDocument letter={draft.letter} showTitle />
      {result?.ok && result.letter.steps.length > 0 && <section className="surface sample-route">
        <h3><Route size={17}/>مسیر امضای این نمونه</h3>
        <RoutePreview steps={result.letter.steps} />
      </section>}
    </> : <article className="letter-paper sample-empty">
      <Letterhead date={date} companyId={requester?.companyId ?? currentUser.companyId} />
      <strong>{form.title || "موضوع نامه"}</strong>
      {form.fields.map((field) => <p key={field.id}>{field.label}</p>)}
    </article>}
    {!requester && <p className="studio-error">برای این واحد کاربری تعریف نشده است.</p>}
    {result && !result.ok && form.fields.length > 0 && form.title.trim().length >= 3 &&
      <p className="studio-error" role="status">{result.error}</p>}
  </aside>
}
