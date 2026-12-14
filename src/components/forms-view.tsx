"use client"

import {
  BriefcaseBusiness, Check, ChevronLeft, ClipboardList,
  FolderOpen, Mail, PanelsTopLeft, Search, Syringe, Wheat,
} from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { OfficeHeading } from "@/components/office-heading"
import { Input } from "@/components/ui/input"
import { toFa } from "@/lib/dates"
import { availableForms, formHref, type EmployeeForm } from "@/lib/employee-forms"
import { canBuildForms } from "@/lib/forms"
import { normalizeQuery } from "@/lib/selectors"
import { useStore } from "@/lib/store"

const steps = ["انتخاب فرم", "تکمیل اطلاعات", "بازبینی و ارسال"]
export const letterSteps = ["نوشتن نامه", "بازبینی و ارسال"]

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
  const [query, setQuery] = useState("")
  const user = store.currentUser
  const forms = availableForms(user, store.forms, store.directory)
  const manages = !choosing && canBuildForms(user.id, store.directory)
  const visible = forms.filter((form) => normalizeQuery(form.title).includes(normalizeQuery(query)))

  return (
    <div className="request-workspace">
      <OfficeHeading title={choosing ? "درخواست جدید" : "فرم‌های من"}
        subtitle={store.directory.companies[user.companyId].full}
        actions={manages ? <Link className="office-button" href="/forms/builder"><PanelsTopLeft size={17} />فرم‌ساز</Link> : undefined}/>
      {choosing && <RequestSteps current={1} />}
      <section className="surface form-catalog">
        {choosing && <Link className="compose-entry" href="/letters/new?kind=correspondence"><Mail size={21} />نامه اداری<ChevronLeft size={16} /></Link>}
        <div className="office-section-head">
          <h2>فرم‌های قابل ارسال</h2>
          {forms.length > 1 && <label className="desk-search-field">
            <Search size={17} aria-hidden/>
            <Input type="search" aria-label="جستجوی فرم" placeholder="جستجوی نام فرم" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>}
        </div>
        {visible.length > 0 && <div className="form-choices">
          {visible.map((form) => (
            <Link key={formHref(form)} className="form-choice" href={formHref(form)}>
              <FormIcon kind={form.kind} />
              <div><strong>{form.title}</strong></div>
              <ChevronLeft size={16} aria-hidden="true" />
            </Link>
          ))}
        </div>}
        {!visible.length && <div className="empty-state"><FolderOpen />
          <p>{query ? "فرمی با این نام پیدا نشد." : "فرمی برای شما در دسترس نیست."}</p>
          {query && <button className="quiet-link" type="button" onClick={() => setQuery("")}>پاک کردن جستجو</button>}
          {!query && manages && <Link className="quiet-link" href="/forms/builder">ساخت فرم در فرم‌ساز</Link>}
        </div>}
      </section>
    </div>
  )
}
