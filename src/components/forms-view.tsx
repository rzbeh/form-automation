"use client"

import {
  BriefcaseBusiness, Check, ChevronLeft, ClipboardList,
  FolderOpen, Mail, PanelsTopLeft, Syringe, Wheat,
} from "lucide-react"
import Link from "next/link"
import { toFa } from "@/lib/dates"
import { availableForms, formHref, type EmployeeForm } from "@/lib/employee-forms"
import { canBuildForms } from "@/lib/forms"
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
  const user = store.currentUser
  const forms = availableForms(user, store.forms, store.directory)
  const manages = !choosing && canBuildForms(user.id, store.directory)

  return (
    <div className="request-workspace">
      <header className="request-heading manager-heading">
        <div>
          <p>{user.name} · {store.directory.companies[user.companyId].name}</p>
          <h1>{choosing ? "درخواست جدید" : "فرم‌های من"}</h1>
        </div>
        {manages && <Link className="primary-action" href="/forms/builder"><PanelsTopLeft size={17} />فرم‌ساز</Link>}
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
    </div>
  )
}
