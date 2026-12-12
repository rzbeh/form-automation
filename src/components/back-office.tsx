"use client"

import { Building2, ChevronLeft, FileText, Plus, Search, Settings2, ShieldCheck, UsersRound } from "lucide-react"
import Link from "next/link"
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react"
import { toast } from "sonner"
import { Avatar } from "@/components/person"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { ChoiceSelect, SearchChoice } from "@/components/ui/form-choice"
import { Input } from "@/components/ui/input"
import { standardForms } from "@/lib/employee-forms"
import { fromFaDigits, toFa } from "@/lib/dates"
import { recordHref } from "@/lib/record-href"
import { normalizeQuery } from "@/lib/selectors"
import { useStore } from "@/lib/store"
import type { Company, OrganizationChange, Permission, Role, User } from "@/lib/org"

const tabs = [
  { id: "company", label: "واحدها", icon: Building2 },
  { id: "role", label: "نقش‌ها", icon: ShieldCheck },
  { id: "user", label: "کاربران", icon: UsersRound },
  { id: "forms", label: "فرم‌ها و درخواست‌ها", icon: FileText },
  { id: "workflow", label: "تنظیمات گردش", icon: Settings2 },
] as const

type Tab = (typeof tabs)[number]["id"]
const singular = { company: "واحد", role: "نقش", user: "کاربر" }
const access: Record<Permission, string> = { admin: "مدیریت سامانه", forms: "ساخت و انتشار فرم", reports: "گزارش فعالیت‌های واحد" }

export function BackOffice() {
  const { currentUser, directory, hydrated } = useStore()
  const [tab, setTab] = useState<Tab>("company")

  if (!hydrated) return <p role="status">در حال باز کردن بک‌آفیس…</p>
  if (!directory.hasPermission(currentUser, "admin")) return (
    <section className="surface empty-state">
      <ShieldCheck /><h1>دسترسی بک‌آفیس برای این نقش فعال نیست</h1>
      <Link className="quiet-link" href="/">بازگشت به میز کار</Link>
    </section>
  )

  return (
    <div className="grid gap-4">
      <header className="request-heading"><h1>بک‌آفیس</h1></header>
      <nav aria-label="بخش‌های بک‌آفیس" className="surface flex flex-wrap gap-2 p-2">
        {tabs.map(({ id, label, icon: Icon }) => (
          <Button key={id} variant={id === tab ? "default" : "ghost"} aria-pressed={id === tab} onClick={() => setTab(id)}>
            <Icon size={16} />{label}
          </Button>
        ))}
      </nav>
      {tab === "forms" ? <ManagedForms /> : tab === "workflow" ? <WorkflowEditor /> : <DirectoryPanel key={tab} kind={tab} />}
    </div>
  )
}

function DirectoryPanel({ kind }: { kind: keyof typeof singular }) {
  const { directory } = useStore()
  const [query, setQuery] = useState("")
  const [editor, setEditor] = useState<{ id: string } | null>(null)
  const list = kind === "company" ? directory.companyOrder.map((id) => {
    const company = directory.companies[id]
    const manager = directory.userById(directory.companyManager[id])
    return { id, name: company.name, subtitle: manager?.name ?? "مدیر تعیین نشده" }
  }) : kind === "role" ? directory.roles.map((role) => ({
    id: role.id, name: role.name, subtitle: `${toFa(directory.users.filter((user) => user.roleId === role.id).length)} کاربر`,
  })) : directory.users.map((user) => ({
    id: user.id, name: user.name, subtitle: `${user.title} · ${directory.companies[user.companyId].name} · ${directory.roles.find((role) => role.id === user.roleId)?.name ?? ""}`,
  }))
  const visible = list.filter((item) => normalizeQuery(item.name + " " + item.subtitle).includes(normalizeQuery(query)))

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,25rem)]">
      <section className="surface order-2 grid min-w-0 gap-3 p-4 lg:order-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">{tabs.find((tab) => tab.id === kind)?.label} <small className="text-muted-foreground">{toFa(list.length)}</small></h2>
          {kind !== "user" && <Button onClick={() => setEditor({ id: "" })}><Plus size={16} />{singular[kind]} جدید</Button>}
        </div>
        <div className="relative">
          <Search size={16} aria-hidden className="absolute start-3 top-3 text-muted-foreground" />
          <Input className="h-10 ps-9" aria-label="جستجو در فهرست" placeholder="جستجو" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <ul className="divide-y">
          {visible.map((item) => (
            <li key={item.id} className="flex items-center gap-2 py-2">
              {kind === "user" && <Avatar userId={item.id} size="sm" />}
              <div className="min-w-0 flex-1">
                <h3 className="break-words text-sm font-medium">{item.name}</h3>
                <p className="break-words text-xs leading-5 text-muted-foreground">{item.subtitle}</p>
              </div>
              {kind !== "user" && <Button variant="outline" size="sm" aria-label={`ویرایش ${item.name}`} onClick={() => setEditor({ id: item.id })}>ویرایش</Button>}
            </li>
          ))}
        </ul>
        {!visible.length && <p className="text-sm text-muted-foreground">نتیجه‌ای پیدا نشد.</p>}
      </section>
      {editor && <OrganizationEditor key={editor.id} kind={kind} id={editor.id} onClose={() => setEditor(null)} />}
    </div>
  )
}

function OrganizationEditor({ kind, id, onClose }: { kind: keyof typeof singular; id: string; onClose: () => void }) {
  const { directory, saveOrganization } = useStore()
  const company = kind === "company" ? directory.companies[id] : undefined
  const user = kind === "user" ? directory.userById(id) : undefined
  const role = kind === "role" ? directory.roles.find((item) => item.id === id) : undefined
  const [error, setError] = useState("")
  const fieldId = useId()
  const [manager, setManager] = useState(company ? directory.companyManager[company.id] ?? "" : "")
  const [companyId, setCompanyId] = useState(user?.companyId ?? "")
  const [roleId, setRoleId] = useState(user?.roleId ?? "")
  const nameInput = useRef<HTMLInputElement>(null)
  useEffect(() => { nameInput.current?.focus() }, [])
  const [permissions, setPermissions] = useState<Permission[]>(role?.permissions ?? [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const field = (key: string) => String(fields.get(key) ?? "").trim()
    const recordId = id || crypto.randomUUID()
    const name = field("name")
    let change: OrganizationChange
    if (kind === "company") {
      const next: Company = { id: recordId, name, full: field("full"), place: field("place") }
      change = { kind, company: next, managerId: manager }
    } else if (kind === "role") {
      const next: Role = { id: recordId, name, permissions }
      change = { kind, role: next }
    } else {
      const next: User = { bg: "#fff0ce", fg: "#73521c", ...user, id: recordId, name, title: field("title"), companyId, roleId }
      change = { kind, user: next }
    }
    const issue = await saveOrganization(change)
    if (issue) { setError(issue); return }
    toast.success("تغییرات ذخیره شد.")
    onClose()
  }

  return (
    <form className="surface admin-fields grid min-w-0 gap-4 p-4 lg:sticky lg:top-2" onSubmit={submit}>
      <h2 className="font-semibold">{id ? `ویرایش ${singular[kind]}` : `${singular[kind]} جدید`}</h2>
      <Field label={kind === "company" ? "نام کوتاه واحد" : kind === "role" ? "نام نقش" : "نام و نام خانوادگی"}>
        <Input ref={nameInput} name="name" required minLength={2} maxLength={100} defaultValue={company?.name ?? user?.name ?? role?.name} />
      </Field>
      {kind === "company" && <>
        <Field label="نام کامل واحد"><Input name="full" required minLength={2} maxLength={140} defaultValue={company?.full} /></Field>
        <Field label="محل یا بخش"><Input name="place" maxLength={100} defaultValue={company?.place} /></Field>
        {company && <Field label="مدیر واحد">
          <SearchChoice id={fieldId + "-manager"} aria-label="مدیر واحد" value={manager} onChange={setManager} placeholder="جستجوی مدیر"
            items={directory.users.filter((person) => person.companyId === company.id).map((person) => ({ value: person.id, label: person.name }))} />
        </Field>}
      </>}
      {kind === "user" && <>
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
      <div className="flex flex-wrap gap-2">
        <Button type="submit">ذخیره</Button>
        <Button type="button" variant="outline" onClick={onClose}>انصراف</Button>
      </div>
    </form>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid gap-1.5 text-sm font-medium">{label}{children}</label>
}

function ManagedForms() {
  const { directory, forms, formDrafts } = useStore()
  const drafts = new Set(formDrafts.map((form) => form.id))
  const published = new Set(forms.map((form) => form.id))
  return (
    <section className="surface grid gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">قالب‌های درخواست</h2>
        <Button render={<Link href="/forms/builder" />}><Plus size={16} />ساخت فرم درخواست</Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {[...formDrafts, ...forms.filter((form) => !drafts.has(form.id))].map((form) => (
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
    <form className="surface admin-fields grid max-w-2xl gap-5 p-4" onSubmit={submit}>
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
