"use client"

import { BriefcaseBusiness, ChevronLeft, ClipboardList, CopyPlus, Mail, ShoppingBasket, Wrench } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { OfficeHeading } from "@/components/office-heading"
import { recordHref } from "@/lib/record-href"
import { copyForm, newPresetDraft, starters } from "@/lib/form-builder"
import { canBuildForms, canEditForm, canFileForm } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { FormTemplate } from "@/lib/types"

const icons = { repair: Wrench, purchase: ShoppingBasket, leave: BriefcaseBusiness, general: ClipboardList, letter: Mail }

export function FormStarter() {
  const store = useStore()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const user = store.currentUser
  if (!store.hydrated) return <p role="status">در حال بارگیری الگوها…</p>
  if (!canBuildForms(user.id, store.directory)) return <div className="surface empty-state">
    <h1>ساخت فرم در دسترس مدیران است</h1><Link href="/forms" className="quiet-link">بازگشت به فرم‌های من</Link>
  </div>
  const existing = store.forms.filter((form) => canEditForm(user, form, store.directory) || canFileForm(form, user))
  async function open(draft: FormTemplate) {
    setBusy(true)
    if (await store.saveDraft(draft)) { setBusy(false); return }
    router.push(recordHref("forms", draft.id))
  }
  return (
    <div className="form-studio">
      <OfficeHeading title="انتخاب الگوی فرم" back={{ href: "/forms/builder", label: "فرم‌ساز" }} />
      <section className="surface form-catalog">
        <h2>الگوهای آماده</h2>
        <div className="form-choices">
          {starters.map(({ kind, label, description }) => {
            const Icon = icons[kind]
            return <button type="button" disabled={busy} key={kind} className="form-choice text-start" onClick={() => open(newPresetDraft(kind, user))}>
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
          <button type="button" disabled={busy} className="quiet-link" aria-label={`ساخت فرم مشابه ${form.title}`}
            onClick={() => open(copyForm(form, user))}>ساخت فرم مشابه<ChevronLeft size={15} /></button>
        </div>)}
      </section>}
    </div>
  )
}
