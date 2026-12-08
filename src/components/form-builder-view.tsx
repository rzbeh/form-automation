"use client"

import { ChevronLeft, CopyPlus, FilePenLine, Files, Layers, Plus } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toFa } from "@/lib/dates"
import { blankForm, copyForm } from "@/lib/form-builder"
import { canBuildForms, canEditForm } from "@/lib/forms"
import { recordHref } from "@/lib/record-href"
import { useStore } from "@/lib/store"
import type { FormTemplate } from "@/lib/types"

export function FormBuilderView() {
  const store = useStore()
  const router = useRouter()
  const [discardId, setDiscardId] = useState("")
  const user = store.currentUser
  if (!store.hydrated) return null
  if (!canBuildForms(user.id, store.directory)) return <div className="surface empty-state">
    <h1>دسترسی ساخت فرم برای این نقش فعال نیست</h1>
    <Link href="/forms" className="quiet-link">فرم‌های من</Link>
  </div>
  const drafts = store.formDrafts.filter((form) => canEditForm(user, form, store.directory))
  const editable = store.forms.filter((form) => canEditForm(user, form, store.directory))

  function openDraft(draft: FormTemplate) {
    store.saveDraft(draft)
    router.push(recordHref("forms", draft.id))
  }

  return (
    <div className="request-workspace">
      <header className="request-heading manager-heading">
        <div><p>{store.directory.companies[user.companyId].name}</p><h1>فرم‌ساز</h1></div>
        <Link className="quiet-link" href="/forms">فرم‌های قابل ارسال<ChevronLeft size={15} /></Link>
      </header>
      <section className="surface form-catalog">
        <h2>ساخت فرم جدید</h2>
        <div className="form-choices">
          <button type="button" className="form-choice text-start" onClick={() => openDraft(blankForm(user))}>
            <span className="form-symbol"><Plus /></span><div><strong>فرم سفید</strong></div><ChevronLeft size={16} />
          </button>
          <Link className="form-choice" href="/forms/new">
            <span className="form-symbol"><Layers /></span><div><strong>استفاده از الگو</strong></div><ChevronLeft size={16} />
          </Link>
        </div>
      </section>
      <section className="surface builder-panel">
        <h2><FilePenLine size={18} />پیش‌نویس‌ها <small>{toFa(drafts.length)}</small></h2>
        {!drafts.length && <p className="builder-hint">پیش‌نویسی ندارید.</p>}
        {drafts.map((draft) => (
          <div key={draft.id} className="managed-row">
            <div><strong>{draft.title || "فرم بی‌نام"}</strong><small>{toFa(draft.fields.length)} پرسش</small></div>
            <Link className="quiet-link" href={recordHref("forms", draft.id)}>ادامه ویرایش<ChevronLeft size={15} /></Link>
            {discardId === draft.id ? <>
              <button type="button" className="quiet-link" onClick={() => setDiscardId("")}>انصراف</button>
              <button type="button" className="quiet-link" onClick={() => { store.discardDraft(draft.id); setDiscardId("") }}>بله، پیش‌نویس حذف شود</button>
            </> : <button type="button" className="quiet-link" onClick={() => setDiscardId(draft.id)}>حذف پیش‌نویس</button>}
          </div>
        ))}
      </section>
      <section className="surface builder-panel">
        <h2><Files size={18} />منتشرشده‌ها <small>{toFa(editable.length)}</small></h2>
        {!editable.length && <p className="builder-hint">هنوز فرمی منتشر نشده است.</p>}
        {editable.map((form) => (
          <div key={form.id} className="managed-row">
            <div><strong>{form.title}</strong><small>{form.companyId === "all" ? "همه شرکت‌ها" : store.directory.companies[form.companyId].name}</small></div>
            {!drafts.some((item) => item.id === form.id) && <Link className="quiet-link" aria-label={`ویرایش ${form.title}`} href={recordHref("forms", form.id)}><FilePenLine size={15} />ویرایش</Link>}
            <button className="quiet-link" type="button" aria-label={`ساخت فرم مشابه ${form.title}`} onClick={() => openDraft(copyForm(form, user))}><CopyPlus size={15} />ساخت فرم مشابه</button>
          </div>
        ))}
      </section>
    </div>
  )
}
