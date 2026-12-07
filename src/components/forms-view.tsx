"use client"

import { ArrowLeft, Blocks, FilePenLine, Layers3, Plus, Route } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { canBuildForms, canEditForm, canFileForm } from "@/lib/forms"
import { toFa } from "@/lib/dates"
import { companies } from "@/lib/org"
import { useStore } from "@/lib/store"

export function FormsView() {
  const store = useStore()
  const router = useRouter()
  const user = store.currentUser
  const visible = store.forms.filter((form) => user.companyId === "holding" || canFileForm(form, user))

  return <div>
    <header className="page-heading">
      <div><p className="desk-date"><Blocks size={15} />{companies[user.companyId].name}</p>
        <h1>فرم‌ساز</h1><p className="heading-note">فرم‌های اختصاصی شرکت و فرم‌های مشترک هلدینگ</p></div>
      {canBuildForms(user.id) && <button className="primary-action" onClick={() => router.push(`/forms/${store.startForm().id}`)}><Plus size={16} />فرم تازه</button>}
    </header>
    <div className="template-grid">{visible.map((form) => (
      <article className="surface template-card" key={form.id}>
        <header><span className="template-icon"><FilePenLine size={21} /></span>
          <small>{form.companyId === "all" ? "مشترک بین شرکت‌ها" : companies[form.companyId].name}</small></header>
        <h2><Link href={`/forms/${form.id}`}>{form.title}</Link></h2><p>{form.summary}</p>
        <div className="template-meta"><span><Layers3 size={14}/>{toFa(form.fields.length)} فیلد</span><span><Route size={14}/>{toFa(form.route.length)} قاعده گردش</span></div>
        <footer>
          {canFileForm(form, user) && <Link className="primary-action" href={`/letters/new?form=${encodeURIComponent(form.id)}`}>تکمیل فرم<ArrowLeft size={14}/></Link>}
          <Link className="quiet-link" href={`/forms/${form.id}`}>{canEditForm(user, form) ? "ویرایش فرم" : "مشاهده جزئیات"}</Link>
        </footer>
      </article>
    ))}</div>
    {!visible.length && <div className="empty-state"><Blocks /><p>هنوز فرمی برای شرکت شما تعریف نشده است.</p></div>}
  </div>
}
