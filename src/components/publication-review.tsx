"use client"

import { Building2, CircleAlert, Eye, FileText, Pencil, X } from "lucide-react"
import { useState } from "react"
import { BuilderPreview, SampleInputs } from "@/components/builder-preview"
import { questionIcons } from "@/components/builder-questions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { tehranDate, toFa } from "@/lib/dates"
import { fieldTypes, sampleForm } from "@/lib/form-builder"
import { rulesForForm, type PublicationIssue } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { FormTemplate } from "@/lib/types"

type ReviewProps = {
  form: FormTemplate
  scope: string
  issue: PublicationIssue | null
  disabled: boolean
  onEdit: (stage: 1 | 2) => void
}

export function PublicationReview({ form, scope, issue, disabled, onEdit }: ReviewProps) {
  const { directory } = useStore()
  const rules = rulesForForm(form)
  return <>
    <article className="surface publication-review">
      <header>
        <span className="form-symbol"><FileText size={24} /></span>
        <div>
          <h2>{form.title}</h2>
          <p><Building2 size={15} />قابل استفاده در {scope}</p>
        </div>
        <Dialog>
          <DialogTrigger disabled={disabled} render={<Button type="button" variant="outline" className="office-button" />}>
            <Eye />پیش‌نمایش و آزمایش
          </DialogTrigger>
          <DialogContent className="studio-dialog publication-dialog" showCloseButton={false}>
            <div className="studio-section-head">
              <DialogTitle>{form.title}</DialogTitle>
              <DialogClose render={<Button type="button" variant="ghost" aria-label="بستن پیش‌نمایش" />}><X /></DialogClose>
            </div>
            <DialogDescription className="sr-only">پاسخ‌های آزمایشی در فرم منتشرشده ذخیره نمی‌شوند.</DialogDescription>
            <TestForm form={form} />
          </DialogContent>
        </Dialog>
      </header>
      <div className="publication-columns">
        <section>
          <div className="studio-section-head">
            <h3>پرسش‌های فرم <span className="office-count">{toFa(form.fields.length)}</span></h3>
            <Button type="button" variant="ghost" disabled={disabled} aria-label="ویرایش پرسش‌ها" onClick={() => onEdit(1)}><Pencil />ویرایش</Button>
          </div>
          <ol className="publication-fields">
            {form.fields.map((field) => {
              const Icon = questionIcons[field.type]
              return <li key={field.id}>
                <span><Icon size={18} /></span>
                <div><strong>{field.label}</strong>
                  <small>{fieldTypes.find((type) => type.id === field.type)?.label}
                    {field.options.length > 0 && " · " + toFa(field.options.length) + " گزینه"}</small>
                </div>
                <small>{field.required ? "الزامی" : "اختیاری"}</small>
              </li>
            })}
          </ol>
        </section>
        <section>
          <div className="studio-section-head">
            <h3>ترتیب امضا <span className="office-count">{toFa(rules.length)}</span></h3>
            <Button type="button" variant="ghost" disabled={disabled} aria-label="ویرایش امضاها" onClick={() => onEdit(2)}><Pencil />ویرایش</Button>
          </div>
          <ol className="publication-route" aria-label="ترتیب امضاکنندگان">
            {rules.map((rule, index) => {
              const person = rule.kind === "person" ? directory.userById(rule.userId ?? "") : undefined
              const role = rule.kind === "role" && directory.roles.find((item) => item.id === rule.roleId)
              const company = rule.companyId ? directory.companies[rule.companyId]?.name : "واحد ثبت‌کننده"
              const detail = person ? person.title : role ? role.name + " · " + company : ""
              return <li key={rule.id}>
                <span>{toFa(index + 1)}</span>
                <div>
                  <strong>{person?.name ?? rule.title}</strong>
                  {person && !rule.title.includes(person.name) && <small>{rule.title}</small>}
                  {detail && <small>{detail}</small>}
                  {rule.when !== "always" && <small className="publication-condition">
                    {rule.when === "above-company" ? "بالاتر از سقف شرکت" : "بالاتر از سقف گروه"}
                  </small>}
                </div>
              </li>
            })}
          </ol>
        </section>
      </div>
    </article>
    {issue && <div className="publication-issue" role="alert">
      <CircleAlert size={18} /><span>{issue.message}</span>
      <Button type="button" variant="outline" onClick={() => onEdit(issue.stage)}>
        {issue.stage === 1 ? "بررسی فرم" : "اصلاح مسیر امضا"}
      </Button>
    </div>}
  </>
}

function TestForm({ form }: { form: FormTemplate }) {
  const { directory } = useStore()
  const [date] = useState(() => tehranDate(new Date()))
  const [requester, setRequester] = useState("")
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const sample = sampleForm(form, directory, date, requester, answers, 3)
  return <div className="studio-workbench">
    <SampleInputs form={form} sample={sample} onChoose={setRequester}
      onAnswer={(values) => setAnswers((previous) => ({ ...previous, ...values }))} onReset={() => setAnswers({})} />
    <BuilderPreview form={form} sample={sample} date={date} />
  </div>
}
