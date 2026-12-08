"use client"

import {
  BriefcaseBusiness, Check, ChevronLeft, ClipboardList, CopyPlus, FilePenLine,
  FolderOpen, Mail, Plus, Settings2, Syringe, Wheat,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { recordHref } from "@/lib/record-href"
import { toFa } from "@/lib/dates"
import { availableForms, formHref, type EmployeeForm } from "@/lib/employee-forms"
import { copyForm } from "@/lib/form-builder"
import { canBuildForms, canEditForm } from "@/lib/forms"
import { companies } from "@/lib/org"
import { useStore } from "@/lib/store"

const steps = ["انتخاب فرم", "تکمیل اطلاعات", "بازبینی و ارسال"]

export function RequestSteps({ current, labels = steps, label = "مراحل ثبت درخواست" }: { current: 1 | 2 | 3; labels?: string[]; label?: string }) {
  return (
    <ol className="request-steps" aria-label={label}>
      {labels.map((name, i) => (
        <li key={name} aria-current={i + 1 === current ? "step" : undefined} data-complete={i + 1 < current}>
          <span aria-hidden="true">{i + 1 < current ? <Check size={14} /> : toFa(i + 1)}</span>
          {name}
        </li>
      ))}
    </ol>
  )
}

const icons = { correspondence: Mail, leave: BriefcaseBusiness, feed: Wheat, vaccine: Syringe, custom: ClipboardList }

export function FormIcon({ kind }: { kind: EmployeeForm["kind"] }) {
  const Icon = icons[kind]
  return <span className={`form-symbol symbol-${kind}`} aria-hidden="true"><Icon size={21} strokeWidth={1.7} /></span>
}

export function FormsView({ choosing = false }: { choosing?: boolean }) {
  const store = useStore()
  const router = useRouter()
  const [discardId, setDiscardId] = useState("")
  const user = store.currentUser
  const forms = availableForms(user, store.forms)
  const manages = !choosing && canBuildForms(user.id)
  const drafts = store.formDrafts.filter((form) => canEditForm(user, form))
  const editable = store.forms.filter((form) => canEditForm(user, form))

  return (
    <div className="request-workspace">
      <header className="request-heading manager-heading">
        <div>
          <p>{user.name} · {companies[user.companyId].name}</p>
          <h1>{choosing ? "درخواست جدید" : "فرم‌های من"}</h1>
        </div>
        {manages && <Link className="primary-action" href="/forms/new"><Plus size={17} />ساخت فرم جدید</Link>}
      </header>
      {choosing && <RequestSteps current={1} />}
      <section className="surface form-catalog">
        {choosing && <Link className="compose-entry" href="/letters/new?kind=correspondence"><Mail size={21} />نامه اداری<ChevronLeft size={16} /></Link>}
        <h2>فرم‌های قابل ارسال</h2>
        <div className="form-choices">
          {forms.map((form) => (
            <Link key={formHref(form)} className="form-choice" href={formHref(form)}>
              <FormIcon kind={form.kind} />
              <div><strong>{form.title}</strong></div>
              <ChevronLeft size={16} aria-hidden="true" />
            </Link>
          ))}
        </div>
        {!forms.length && <p className="empty-state"><FolderOpen />فرمی برای شما در دسترس نیست.</p>}
      </section>
      {manages && (
        <section className="surface builder-panel">
          <h2><Settings2 size={18} />مدیریت فرم‌ها</h2>
          {drafts.map((draft) => (
            <div key={draft.id} className="managed-row">
              <div><strong>{draft.title || "فرم بی‌نام"}</strong><small>پیش‌نویس</small></div>
              <Link className="quiet-link" href={recordHref("forms", draft.id)}>ادامه ویرایش<ChevronLeft size={15} /></Link>
              {discardId === draft.id ? <>
                <button type="button" className="quiet-link" onClick={() => setDiscardId("")}>انصراف</button>
                <button type="button" className="quiet-link" onClick={() => { store.discardDraft(draft.id); setDiscardId("") }}>بله، پیش‌نویس حذف شود</button>
              </> : <button type="button" className="quiet-link" onClick={() => setDiscardId(draft.id)}>حذف پیش‌نویس</button>}
            </div>
          ))}
          {editable.map((form) => (
            <div key={form.id} className="managed-row">
              <div><strong>{form.title}</strong><small>منتشرشده</small></div>
              {!drafts.some((item) => item.id === form.id) && <Link className="quiet-link" aria-label={`ویرایش ${form.title}`} href={recordHref("forms", form.id)}><FilePenLine size={15} />ویرایش</Link>}
              <button className="quiet-link" type="button" aria-label={`ساخت فرم مشابه ${form.title}`} onClick={() => {
                const draft = copyForm(form, user)
                store.saveDraft(draft)
                router.push(recordHref("forms", draft.id))
              }}><CopyPlus size={15} />ساخت فرم مشابه</button>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
