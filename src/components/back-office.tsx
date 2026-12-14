"use client"

import { BookOpen, ExternalLink, Building2, ChevronLeft, FileText, Plus, Search, Settings2, ShieldCheck, UsersRound } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { UnitPhotoEditor } from "@/components/unit-photo-editor"
import { companyCover } from "@/lib/company-covers"
import { demoAccounts } from "@/lib/nami-accounts"
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react"
import { toast } from "sonner"
import { Avatar } from "@/components/person"
import { OfficeHeading } from "@/components/office-heading"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ChoiceSelect, SearchChoice } from "@/components/ui/form-choice"
import { Input } from "@/components/ui/input"
import { standardForms } from "@/lib/employee-forms"
import { fromFaDigits, toFa } from "@/lib/dates"
import { registry } from "@/lib/nami-companies"
import { recordHref } from "@/lib/record-href"
import { normalizeQuery } from "@/lib/selectors"
import { useStore } from "@/lib/store"
import type { Company, OrganizationChange, Permission, Role, User } from "@/lib/org"

const tabs = [
  { id: "company", label: "واحدها", icon: Building2 },
  { id: "role", label: "نقش‌ها", icon: ShieldCheck },
  { id: "user", label: "کاربران", icon: UsersRound },
  { id: "forms", label: "فرم‌ها و درخواست‌ها", icon: FileText },
  { id: "registry", label: "سوابق ثبتی", icon: BookOpen },
  { id: "workflow", label: "تنظیمات گردش", icon: Settings2 },
] as const

type Tab = (typeof tabs)[number]["id"]
const singular = { company: "واحد", role: "نقش", user: "کاربر" }
const access: Record<Permission, string> = { admin: "مدیریت سامانه", forms: "ساخت و انتشار فرم", reports: "گزارش فعالیت‌های واحد" }

export function BackOffice() {
  const { currentUser, directory, hydrated } = useStore()
  const [tab, setTab] = useState<Tab>("company")
  const [unit, setUnit] = useState("")

  if (!hydrated) return <p role="status">در حال باز کردن مدیریت سامانه…</p>
  if (!directory.hasPermission(currentUser, "admin")) return (
    <section className="surface empty-state">
      <ShieldCheck /><h1>دسترسی مدیریت سامانه برای این نقش فعال نیست</h1>
      <Link className="quiet-link" href="/">بازگشت به کارتابل‌ها</Link>
    </section>
  )

  return (
    <div className="office-workspace">
      <OfficeHeading title="مدیریت سامانه" />
      <nav aria-label="بخش‌های مدیریت" className="office-tabs">
        {tabs.map(({ id, label, icon: Icon }) => (
          <Button key={id} variant="ghost" aria-pressed={id === tab} onClick={() => setTab(id)}>
            <Icon size={16} />{label}
          </Button>
        ))}
      </nav>
      {tab === "registry" ? <CompanyRecords /> : tab === "forms" ? <ManagedForms /> : tab === "workflow" ? <WorkflowEditor /> : <DirectoryPanel key={tab} kind={tab} unit={unit} setUnit={setUnit} openMembers={(id) => { setUnit(id); setTab("user") }} />}
    </div>
  )
}

function CompanyRecords() {
  const [query, setQuery] = useState("")
  const { forms, directory } = useStore()
  const visible = Object.entries(registry).filter(([, { name, nationalId, type, place, relation }]) =>
    normalizeQuery([name, nationalId, type, place, relation].join(" ")).includes(normalizeQuery(query))
  )
  return <section className="surface office-panel">
    <div className="office-section-head">
      <h2>سوابق ثبتی شرکت‌ها <span className="office-count">{toFa(visible.length)}</span></h2>
      <label className="desk-search-field">
        <Search size={16} aria-hidden />
        <Input type="search" aria-label="نام شرکت یا شناسهٔ ملی" placeholder="نام شرکت یا شناسهٔ ملی" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
    </div>
    <p className="text-xs leading-5 text-muted-foreground">ارتباط ثبتی شرکت‌ها به معنی مالکیت هلدینگ نیست. کارتابل‌ها و فرم‌ها نمونه‌اند.</p>
    <ul className="office-directory">
      {visible.map(([id, { name, type, nationalId, source, relation, evidence }]) => {
        const templates = directory.companies[id] ? forms.filter((form) => form.companyId === id) : []
        return <li key={nationalId} className="registry-entry">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-medium">{name}</h3>
            <p className="text-xs leading-5 text-muted-foreground">{type} · شناسهٔ ملی <bdi>{toFa(nationalId)}</bdi></p>
            <div className="flex flex-wrap gap-x-4">
              <a aria-label={`سوابق ثبتی ${name}`} href={source} target="_blank" rel="noopener noreferrer">سابقهٔ شرکت <ExternalLink size={13} /></a>
              <a aria-label={`${relation} · ${name}`} href={evidence} target="_blank" rel="noopener noreferrer">{relation} <ExternalLink size={13} /></a>
            </div>
          </div>
          {templates.length > 0 && <div className="grid gap-1">
            {templates.map((form) => <Link key={form.id} href={recordHref("forms", form.id)}>
              <FileText size={14} />{form.title}
            </Link>)}
          </div>}
        </li>
      })}
    </ul>
    {!visible.length && <p className="text-sm text-muted-foreground">شرکتی پیدا نشد.</p>}
  </section>
}

function DirectoryPanel({ kind, unit, setUnit, openMembers }: {
  kind: keyof typeof singular; unit: string; setUnit: (id: string) => void; openMembers: (id: string) => void
}) {
  const { directory } = useStore()
  const [query, setQuery] = useState("")
  const [editor, setEditor] = useState<{ id: string } | null>(null)
  const list = kind === "company" ? directory.companyOrder.map((id) => {
    const company = directory.companies[id]
    const manager = directory.userById(directory.companyManager[id])
    return { id, name: company.name, subtitle: [company.place, manager?.name ?? "مدیر تعیین نشده"].filter(Boolean).join(" · ") }
  }) : kind === "role" ? directory.roles.map((role) => ({
    id: role.id, name: role.name, subtitle: `${toFa(directory.users.filter((user) => user.roleId === role.id).length)} کاربر`,
  })) : directory.users.filter((user) => !unit || user.companyId === unit).map((user) => ({
    id: user.id, name: user.name, subtitle: `${user.title} · ${directory.companies[user.companyId].name} · ${directory.roles.find((role) => role.id === user.roleId)?.name ?? ""}`,
  }))
  const visible = list.filter((item) => normalizeQuery(item.name + " " + item.subtitle).includes(normalizeQuery(query)))

  return (
    <>
      <section className="surface office-panel">
        <div className="office-section-head">
          <h2>{tabs.find((tab) => tab.id === kind)?.label} <span className="office-count">{toFa(list.length)}</span></h2>
          <Button onClick={() => setEditor({ id: "" })}><Plus size={16} />{singular[kind]} جدید</Button>
        </div>
        <label className="desk-search-field">
          <Search size={16} aria-hidden />
          <Input type="search" aria-label="جستجو در فهرست" placeholder={`جستجوی ${singular[kind]}`} value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        {kind === "user" && <ChoiceSelect id="admin-unit" aria-label="فیلتر واحد کاربران" value={unit || "all"}
          onChange={(value) => setUnit(value === "all" ? "" : value)}
          items={[{ value: "all", label: "همهٔ واحدها" }, ...directory.companyOrder.map((id) => ({ value: id, label: directory.companies[id].name }))]} />}
        <ul className="office-directory">
          {visible.map((item) => (
            <li key={item.id}>
              {kind === "user" && <Avatar userId={item.id} size="sm" />}
              {kind === "company" && <UnitThumbnail company={directory.companies[item.id]} />}
              {kind === "role" && <span className="studio-symbol"><ShieldCheck size={18} /></span>}
              <div className="min-w-0 flex-1">
                <h3 className="break-words text-sm font-medium">{item.name}</h3>
                <p className="break-words text-xs leading-5 text-muted-foreground">{item.subtitle}</p>
              </div>
              {kind === "company" && <Button size="sm" variant="ghost" aria-label={`کارکنان ${item.name}`}
                onClick={() => openMembers(item.id)}><UsersRound size={15}/>{toFa(directory.users.filter((user) => user.companyId === item.id).length)}</Button>}
              <Button variant="outline" size="sm" aria-label={`ویرایش ${item.name}`} onClick={() => setEditor({ id: item.id })}>ویرایش</Button>
            </li>
          ))}
        </ul>
        {!visible.length && <p className="text-sm text-muted-foreground">نتیجه‌ای پیدا نشد.</p>}
      </section>
      {editor && <Dialog open onOpenChange={(open) => { if (!open) setEditor(null) }}>
        <DialogContent className="studio-dialog" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{editor.id ? `ویرایش ${singular[kind]}` : `${singular[kind]} جدید`}</DialogTitle>
            <DialogDescription className="sr-only">مشخصات {singular[kind]} را وارد کنید.</DialogDescription>
          </DialogHeader>
          <OrganizationEditor key={editor.id} kind={kind} id={editor.id} initialUnit={unit} onClose={() => setEditor(null)} />
        </DialogContent>
      </Dialog>}
    </>
  )
}

function UnitThumbnail({ company }: { company: Company }) {
  const cover = companyCover(company)
  return <span className="studio-symbol unit-thumbnail">{cover ?
    <Image src={cover.image} alt="" fill sizes="44px" unoptimized={cover.image.startsWith("/api/")} /> : <Building2 size={18}/>}</span>
}

function OrganizationEditor({ kind, id, initialUnit, onClose }: { kind: keyof typeof singular; id: string; initialUnit: string; onClose: () => void }) {
  const { directory, saveOrganization } = useStore()
  const company = kind === "company" ? directory.companies[id] : undefined
  const user = kind === "user" ? directory.userById(id) : undefined
  const role = kind === "role" ? directory.roles.find((item) => item.id === id) : undefined
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const fieldId = useId()
  const [manager, setManager] = useState(company ? directory.companyManager[company.id] ?? "" : "")
  const [photo, setPhoto] = useState<string | null>()
  const [loadingPhoto, setLoadingPhoto] = useState(false)
  const [companyId, setCompanyId] = useState(user?.companyId ?? initialUnit)
  const [roleId, setRoleId] = useState(user?.roleId ?? (directory.roles.some((item) => item.id === "employee") ? "employee" : ""))
  const nameInput = useRef<HTMLInputElement>(null)
  useEffect(() => { nameInput.current?.focus() }, [])
  const [permissions, setPermissions] = useState<Permission[]>(role?.permissions ?? [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || loadingPhoto) return
    const fields = new FormData(event.currentTarget)
    const field = (key: string) => String(fields.get(key) ?? "").trim()
    const recordId = id || crypto.randomUUID()
    const name = field("name")
    let change: OrganizationChange
    if (kind === "company") {
      const next: Company = { id: recordId, name, full: field("full"), place: field("place") }
      change = { kind, company: next, managerId: manager, photo }
    } else if (kind === "role") {
      const next: Role = { id: recordId, name, permissions }
      change = { kind, role: next }
    } else {
      const next: User = { bg: "#fff0ce", fg: "#73521c", ...user, id: recordId, name, title: field("title"), companyId, roleId, username: user?.username ?? field("username") }
      change = { kind, user: next, password: String(fields.get("password") ?? "") || undefined }
    }
    setBusy(true)
    const issue = await saveOrganization(change)
    setBusy(false)
    if (issue) { setError(issue); return }
    toast.success("تغییرات ذخیره شد.")
    onClose()
  }

  return (
    <form className="admin-fields grid min-w-0 gap-4" onSubmit={submit}>
      <Field label={kind === "company" ? "نام کوتاه واحد" : kind === "role" ? "نام نقش" : "نام و نام خانوادگی"}>
        <Input ref={nameInput} name="name" required minLength={2} maxLength={100} defaultValue={company?.name ?? user?.name ?? role?.name} />
      </Field>
      {kind === "company" && <>
        <fieldset disabled={busy || loadingPhoto}><UnitPhotoEditor company={company} photo={photo}
          onChange={(value) => { setPhoto(value); setError("") }} onBusy={setLoadingPhoto} onError={setError}/></fieldset>
        <Field label="نام کامل واحد"><Input name="full" required minLength={2} maxLength={140} defaultValue={company?.full} /></Field>
        <Field label="محل یا بخش"><Input name="place" maxLength={100} defaultValue={company?.place} /></Field>
        {company && <Field label="مدیر واحد">
          <SearchChoice id={fieldId + "-manager"} aria-label="مدیر واحد" value={manager} onChange={setManager} placeholder="جستجوی مدیر"
            items={directory.users.filter((person) => person.companyId === company.id).map((person) => ({ value: person.id, label: person.name }))} />
        </Field>}
      </>}
      {kind === "user" && <>
        <Field label="نام کاربری"><Input name="username" dir="ltr" autoComplete="off" required readOnly={Boolean(user)}
          minLength={3} maxLength={64} pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{2,63}"
          defaultValue={user?.username ?? demoAccounts.find((item) => item.id === id)?.username} /></Field>
        <Field label={user ? "گذرواژهٔ جدید (اختیاری)" : "گذرواژهٔ ورود"}><Input name="password" dir="ltr" type="password"
          autoComplete="new-password" minLength={8} maxLength={256} required={!user}/></Field>
        <Field label="سمت شغلی"><Input name="title" required minLength={2} maxLength={100} defaultValue={user?.title} /></Field>
        <Field label="واحد کاربر">
          <ChoiceSelect id={fieldId + "-company"} aria-label="واحد کاربر" value={companyId} onChange={setCompanyId} placeholder="انتخاب واحد"
            items={directory.companyOrder.map((key) => ({ value: key, label: directory.companies[key].name }))} />
        </Field>
        <Field label="نقش کاربر">
          <SearchChoice id={fieldId + "-role"} aria-label="نقش کاربر" value={roleId} onChange={setRoleId} placeholder="جستجوی نقش"
            items={directory.roles.map((item) => ({ value: item.id, label: item.name }))} />
        </Field>
      </>}
      {kind === "role" && (
        <fieldset className="grid gap-3">
          <legend className="mb-2 text-sm font-medium">دسترسی‌ها</legend>
          {(Object.keys(access) as Permission[]).map((permission) => (
            <div key={permission} className="flex items-center gap-2 text-sm">
              <Checkbox id={fieldId + permission} checked={permissions.includes(permission)}
                onCheckedChange={(checked) => setPermissions(checked ? [...permissions, permission] : permissions.filter((item) => item !== permission))} />
              <label htmlFor={fieldId + permission}>{access[permission]}</label>
            </div>
          ))}
        </fieldset>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="office-form-actions">
        <Button type="button" disabled={busy} variant="outline" onClick={onClose}>انصراف</Button>
        <Button type="submit" disabled={busy || loadingPhoto}>{loadingPhoto ? "در حال آماده‌سازی عکس…" : busy ? "در حال ذخیره…" : "ذخیره"}</Button>
      </div>
    </form>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid gap-1.5 text-sm font-medium">{label}{children}</label>
}

function ManagedForms() {
  const { directory, forms, formDrafts } = useStore()
  const [query, setQuery] = useState("")
  const drafts = new Set(formDrafts.map((form) => form.id))
  const published = new Set(forms.map((form) => form.id))
  const visible = [...formDrafts, ...forms.filter((form) => !drafts.has(form.id))].filter((form) =>
    normalizeQuery([form.title, directory.companies[form.companyId]?.name].join(" ")).includes(normalizeQuery(query))
  )
  return (
    <section className="surface office-panel">
      <div className="office-section-head">
        <h2 className="font-semibold">قالب‌های درخواست</h2>
        <Button render={<Link href="/forms/builder" />}><Plus size={16} />ساخت فرم درخواست</Button>
      </div>
      <label className="desk-search-field">
        <Search size={16} aria-hidden />
        <Input type="search" aria-label="جستجوی فرم یا شرکت" placeholder="نام فرم یا شرکت" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      {!visible.length && <p className="text-sm text-muted-foreground">فرمی پیدا نشد.</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {visible.map((form) => (
          <Link key={form.id} href={recordHref("forms", form.id)} className="managed-row min-w-0">
            <FileText size={18} />
            <div className="min-w-0 flex-1"><strong>{form.title || "فرم بی‌نام"}</strong><small>
              {form.companyId === "all" ? "همهٔ واحدها" : directory.companies[form.companyId].name}
              {" · "}{drafts.has(form.id) ? published.has(form.id) ? "ویرایش در پیش‌نویس" : "پیش‌نویس" : "منتشرشده"}
            </small></div>
            <ChevronLeft size={16} />
          </Link>
        ))}
      </div>
    </section>
  )
}

function WorkflowEditor() {
  const { directory, saveOrganization } = useStore()
  const [error, setError] = useState("")
  const { workflow } = directory
  const fieldId = useId()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const amount = (key: string) => Number(fromFaDigits(String(data.get(key) ?? "")).trim())
    const issue = await saveOrganization({ kind: "workflow", settings: {
      companyCeiling: amount("companyCeiling"),
      groupCeiling: amount("groupCeiling"),
      hiddenForms: standardForms.filter((form) => !data.has(form.kind)).map((form) => form.kind),
    } })
    if (issue) { setError(issue); return }
    setError("")
    toast.success("تنظیمات گردش ذخیره شد.")
  }

  return (
    <form className="surface admin-fields office-panel" onSubmit={submit}>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-3 font-semibold">سقف ارجاع مالی</legend>
        <Field label="سقف شرکت (تومان)"><Input name="companyCeiling" inputMode="numeric" dir="ltr" required defaultValue={workflow.companyCeiling} /></Field>
        <Field label="سقف گروه (تومان)"><Input name="groupCeiling" inputMode="numeric" dir="ltr" required defaultValue={workflow.groupCeiling} /></Field>
      </fieldset>
      <fieldset className="grid gap-3 border-t pt-3">
        <legend className="font-semibold">فرم‌های پیش‌فرض قابل ارسال</legend>
        {standardForms.map((form) => <div key={form.kind} className="flex items-center gap-2 text-sm">
          <Checkbox id={fieldId + form.kind} name={form.kind} defaultChecked={!workflow.hiddenForms.includes(form.kind)} />
          <label htmlFor={fieldId + form.kind}>{form.title}</label>
        </div>)}
      </fieldset>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-fit">ذخیره تنظیمات</Button>
    </form>
  )
}
