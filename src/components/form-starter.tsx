"use client"

import { ArrowRight, BriefcaseBusiness, ChevronLeft, ClipboardList, CopyPlus, ShoppingBasket, Wrench } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { RequestSteps } from "@/components/forms-view"
import { recordHref } from "@/lib/record-href"
import { builderSteps, copyForm, startFromPreset, starters } from "@/lib/form-builder"
import { canBuildForms, canEditForm, canFileForm } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { FormTemplate } from "@/lib/types"

const icons = { repair: Wrench, purchase: ShoppingBasket, leave: BriefcaseBusiness, general: ClipboardList }

export function FormStarter() {
  const store = useStore()
  const router = useRouter()
  const user = store.currentUser
  if (!canBuildForms(user.id, store.directory)) return <div className="surface empty-state">
    <h1>ساخت فرم در دسترس مدیران است</h1><Link href="/forms" className="quiet-link">بازگشت به فرم‌های من</Link>
  </div>
  const existing = store.forms.filter((form) => canEditForm(user, form, store.directory) || canFileForm(form, user))
  function open(draft: FormTemplate) {
    store.saveDraft(draft)
    router.push(recordHref("forms", draft.id))
  }
  return (
    <div className="request-workspace">
      <header className="request-heading">
        <Link href="/forms/builder"><ArrowRight size={14} />فرم‌ساز</Link>
        <h1>ساخت فرم جدید</h1>
      </header>
      <RequestSteps current={1} labels={builderSteps} label="مراحل ساخت فرم" />
      <section className="surface form-catalog">
        <h2>چه درخواستی می‌خواهید ثبت شود؟</h2>
        <div className="form-choices">
          {starters.map(({ kind, label, description }) => {
            const Icon = icons[kind]
            return <button type="button" key={kind} className="form-choice text-start" onClick={() => open(startFromPreset(kind, user))}>
              <span className="form-symbol"><Icon size={21} /></span>
              <div><strong>{label}</strong><small>{description}</small></div><ChevronLeft size={16} />
            </button>
          })}
        </div>
      </section>
      {existing.length > 0 && <section className="surface builder-panel">
        <h2><CopyPlus size={18} />ساخت از روی فرم مشابه</h2>
        {existing.map((form) => <div key={form.id} className="managed-row">
          <div><strong>{form.title}</strong><small>{form.fields.map((f) => f.label).join("، ")}</small></div>
          <button type="button" className="quiet-link" aria-label={`ساخت فرم مشابه ${form.title}`}
            onClick={() => open(copyForm(form, user))}>ساخت فرم مشابه<ChevronLeft size={15} /></button>
        </div>)}
      </section>}
    </div>
  )
}
