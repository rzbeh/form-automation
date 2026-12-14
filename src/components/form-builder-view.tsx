"use client"

import { ChevronLeft, CopyPlus, FilePenLine, FileText, LayoutTemplate, MailPlus, Plus, Search, Trash2 } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"
import { OfficeHeading } from "@/components/office-heading"
import { Button, buttonVariants } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { toFa } from "@/lib/dates"
import { blankForm, copyForm, newPresetDraft } from "@/lib/form-builder"
import { canBuildForms, canEditForm } from "@/lib/forms"
import { recordHref } from "@/lib/record-href"
import { normalizeQuery } from "@/lib/selectors"
import { useStore } from "@/lib/store"
import type { FormTemplate } from "@/lib/types"

export function FormBuilderView() {
  const store = useStore()
  const router = useRouter()
  const showPublished = useSearchParams().get("tab") === "published"
  const [selected, setSelected] = useState<"draft" | "published" | null>(null)
  const [discard, setDiscard] = useState<FormTemplate | null>(null)
  const [search, setSearch] = useState("")
  const [busy, setBusy] = useState(false)
  const user = store.currentUser
  if (!store.hydrated) return <p role="status">در حال باز کردن فرم‌ساز…</p>
  if (!canBuildForms(user.id, store.directory)) return <div className="surface empty-state">
    <h1>دسترسی ساخت فرم برای این نقش فعال نیست</h1>
    <Link href="/forms" className="quiet-link">فرم‌های من</Link>
  </div>
  const drafts = store.formDrafts.filter((form) => canEditForm(user, form, store.directory))
  const published = store.forms.filter((form) => canEditForm(user, form, store.directory))
  const active = selected ?? (drafts.length && !showPublished ? "draft" : "published")
  const visible = (active === "draft" ? drafts : published).filter((form) => normalizeQuery([form.title, store.directory.companies[form.companyId]?.name].join(" ")).includes(normalizeQuery(search)))

  async function openDraft(form: FormTemplate) {
    setBusy(true)
    if (await store.saveDraft(form)) { setBusy(false); return }
    router.push(recordHref("forms", form.id))
  }

  return <div className="form-studio studio-library">
    <OfficeHeading title="فرم‌ساز" actions={<Link href="/forms" className="office-button">فرم‌های قابل ارسال<ChevronLeft size={15} /></Link>} />
    <section className="surface studio-panel studio-start">
      <div>
        <span className="studio-symbol" aria-hidden><FilePenLine size={24} /></span>
        <h2>ساخت فرم جدید</h2>
      </div>
      <div>
        <Button type="button" disabled={busy} onClick={() => openDraft(blankForm(user))}><Plus />فرم سفید</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => openDraft(newPresetDraft("letter", user))}><MailPlus />قالب نامه</Button>
        <Link href="/forms/new" className={buttonVariants({ variant: "outline" })}><LayoutTemplate />شروع از الگو</Link>
      </div>
    </section>
    <section className="surface studio-panel">
      <div className="studio-library-filter">
        <div className="studio-tabs" role="group" aria-label="وضعیت فرم‌ها">
          <Button type="button" variant={active === "draft" ? "default" : "ghost"} aria-pressed={active === "draft"} onClick={() => setSelected("draft")}>پیش‌نویس‌ها <span>{toFa(drafts.length)}</span></Button>
          <Button type="button" variant={active === "published" ? "default" : "ghost"} aria-pressed={active === "published"} onClick={() => setSelected("published")}>منتشرشده‌ها <span>{toFa(published.length)}</span></Button>
        </div>
        <label className="desk-search-field">
          <Search size={16} aria-hidden />
          <Input type="search" aria-label="جستجوی فرم" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="نام فرم یا شرکت" />
        </label>
      </div>
      {visible.length > 0 ? <ul className="studio-list">{visible.map((form) => {
        const name = form.title || "فرم بی‌نام"
        const scope = form.companyId === "all" ? "همهٔ واحدها" : store.directory.companies[form.companyId].name
        return <li key={form.id} className="studio-row">
          <span className="studio-symbol"><FileText size={18} /></span>
          <Link className="studio-row-main" href={recordHref("forms", form.id)}
            aria-label={`${active === "draft" ? "ادامه ویرایش" : "ویرایش"} ${name}`}>
            <span><strong>{name}</strong><small>{scope} · {toFa(form.fields.length)} پرسش</small></span><ChevronLeft size={16} />
          </Link>
          {active === "draft"
            ? <Button type="button" variant="ghost" className="studio-icon" aria-label={`حذف پیش‌نویس ${name}`} title="حذف پیش‌نویس" onClick={() => setDiscard(form)}><Trash2 /></Button>
            : <Button type="button" disabled={busy} variant="ghost" className="studio-icon" aria-label={`ساخت فرم مشابه ${name}`} title="ساخت فرم مشابه" onClick={() => openDraft(copyForm(form, user))}><CopyPlus /></Button>}
        </li>
      })}</ul> : <p className="py-4 text-sm text-muted-foreground">{search ? "فرمی با این نام پیدا نشد." : active === "draft" ? "پیش‌نویسی ندارید." : "هنوز فرمی منتشر نشده است."}</p>}
    </section>
    {discard && <Dialog open onOpenChange={(open) => { if (!open) setDiscard(null) }}>
      <DialogContent className="studio-dialog" showCloseButton={false}>
        <DialogHeader><DialogTitle>پیش‌نویس حذف شود؟</DialogTitle><DialogDescription>تغییرات ذخیره‌شده در پیش‌نویس «{discard.title || "فرم بی‌نام"}» پاک می‌شوند.</DialogDescription></DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setDiscard(null)}>انصراف</Button>
          <Button type="button" variant="destructive" onClick={async () => {
            const issue = await store.discardDraft(discard.id)
            if (issue) { toast.error(issue); return }
            setDiscard(null)
          }}>حذف پیش‌نویس</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>}
  </div>
}
