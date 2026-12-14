"use client"

import { Check, ListOrdered, Pencil, Plus, Search, Trash2, Undo2, UserRound, UsersRound } from "lucide-react"
import { useId, useRef, useState, type FormEvent } from "react"
import { BuilderField, BuilderMoves } from "@/components/builder-questions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ChoiceSelect, matchChoice, SearchChoice } from "@/components/ui/form-choice"
import { Input } from "@/components/ui/input"
import { toFa } from "@/lib/dates"
import { moveBuilderItem, withApprovalRoute } from "@/lib/form-builder"
import { rulesForForm } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { User } from "@/lib/org"
import type { FormTemplate, RouteKind, RouteRule, RouteWhen } from "@/lib/types"

const kinds: Record<RouteKind, string> = {
  person: "شخص مشخص", role: "نقش در یک واحد", "company-manager": "مدیر واحد ثبت‌کننده",
  supervisor: "سرپرست سالن مجتمع", "holding-pair": "مالی و بازرگانی ستاد", ceo: "مدیرعامل هلدینگ",
}
const conditions: Record<RouteWhen, string> = {
  always: "همیشه", "above-company": "بالاتر از سقف شرکت", "above-group": "بالاتر از سقف گروه",
}

export function BuilderApprovals({ form, onChange }: { form: FormTemplate; onChange: (form: FormTemplate) => void }) {
  const { directory } = useStore()
  const [query, setQuery] = useState("")
  const [editing, setEditing] = useState<RouteRule | "new" | null>(null)
  const [undo, setUndo] = useState<FormTemplate | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const rules = rulesForForm(form)
  const requesters = directory.users.filter((user) => form.companyId === "all" || user.companyId === form.companyId)
  const soleSender = requesters.length === 1 ? requesters[0].id : undefined
  const people = directory.users.filter((person) => matchChoice({
    value: person.id,
    label: [person.name, person.title, directory.companies[person.companyId].name].join(" "),
  }, query))

  function change(next: RouteRule[]) {
    setUndo(form)
    onChange(withApprovalRoute(form, next))
  }

  function job(person: User) {
    const company = directory.companies[person.companyId].name
    return person.title.includes(company) ? person.title : person.title + " · " + company
  }

  function details(rule: RouteRule) {
    if (rule.kind === "person") {
      const user = directory.userById(rule.userId ?? "")
      if (!user) return "کاربر در دسترس نیست"
      const name = rule.title.includes(user.name) ? "" : user.name + " · "
      return name + job(user)
    }
    if (rule.kind === "role") {
      const name = directory.roles.find((role) => role.id === rule.roleId)?.name ?? kinds.role
      return name + " · " + (rule.companyId ? directory.companies[rule.companyId]?.name : "واحد ثبت‌کننده")
    }
    return kinds[rule.kind]
  }

  return <div className="approval-editor">
    <section className="surface studio-panel signer-directory">
      <div className="studio-section-head">
        <h2><UserRound size={18} />افزودن امضاکننده</h2>
        <Button type="button" variant="outline" onClick={(event) => {
          trigger.current = event.currentTarget
          setEditing("new")
        }}><UsersRound />افزودن نقش</Button>
      </div>
      <label className="desk-search-field">
        <Search size={17} aria-hidden />
        <Input type="search" aria-label="جستجوی امضاکننده" placeholder="جستجوی نام، سمت یا شرکت"
          value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <ul className="signer-options" aria-label="همکاران">
        {people.map((person) => {
          const selected = rules.some((rule) => rule.kind === "person" && rule.userId === person.id)
          const sender = person.id === soleSender
          return <li key={person.id}>
            <button type="button" disabled={selected || sender} data-selected={selected}
              aria-label={(selected ? "انتخاب شده " : sender ? "ثبت‌کننده " : "افزودن ") + person.name}
              onClick={() => {
                change([...rules, { id: "step-" + crypto.randomUUID(), kind: "person", userId: person.id,
                  title: "تأیید " + person.name, when: "always" }])
                setQuery("")
              }}>
              <span className="signer-avatar" style={{ background: person.bg, color: person.fg }} aria-hidden>
                {person.name.split(" ").slice(0, 2).map((word) => word[0]).join("")}
              </span>
              <span><strong>{person.name}</strong><small>{job(person)}</small></span>
              {selected ? <Check size={18}/> : sender ? <small>ثبت‌کننده</small> : <Plus size={18}/>}
            </button>
          </li>
        })}
        {!people.length && <li className="signer-no-match">همکاری پیدا نشد.</li>}
      </ul>
    </section>
    <section className="surface studio-panel signer-hierarchy">
      <div className="studio-section-head">
        <h2><ListOrdered size={19}/>ترتیب امضاکنندگان <span className="office-count" aria-live="polite">{toFa(rules.length)}</span></h2>
        {undo && <Button type="button" variant="ghost" onClick={() => {
          onChange({ ...form, route: undo.route, policy: undo.policy })
          setUndo(null)
        }}><Undo2/>بازگردانی</Button>}
      </div>
      {rules.length ? <ol className="studio-list" aria-label="ترتیب امضاکنندگان">
        {rules.map((rule, index) => (
          <li className="studio-row" key={rule.id}>
            <span className="studio-symbol" aria-hidden>{toFa(index + 1)}</span>
            <button className="studio-row-main" type="button" aria-label={`ویرایش مرحله ${rule.title}`} onClick={(event) => {
              trigger.current = event.currentTarget
              setEditing(rule)
            }}>
              <span><strong>{rule.title}</strong><small>{details(rule)}</small>
                {rule.when !== "always" && <small className="signer-condition">{conditions[rule.when]}</small>}
              </span>
              <Pencil size={15} aria-hidden />
            </button>
            <div className="signer-actions">
              {rules.length > 1 && <BuilderMoves index={index} length={rules.length} label={rule.title}
                onMove={(offset) => change(moveBuilderItem(rules, index, offset))} />}
              <Button type="button" variant="ghost" aria-label={`حذف مرحله ${rule.title}`} title="حذف مرحله"
                onClick={() => change(rules.filter((item) => item.id !== rule.id))}><Trash2 /></Button>
            </div>
          </li>
        ))}
      </ol> : <div className="signer-empty"><ListOrdered size={30}/>اولین امضاکننده را انتخاب کنید.</div>}
    </section>
    {editing && <ApproverDialog rule={editing === "new" ? undefined : editing} form={form}
      excluded={directory.users.filter((user) => user.id === soleSender || rules.some((rule) =>
        rule.kind === "person" && rule.userId === user.id && (editing === "new" || rule.id !== editing.id))).map((user) => user.id)}
      onSave={(rule) => change(editing === "new" ? [...rules, rule] : rules.map((item) => item.id === rule.id ? rule : item))}
      onClose={() => { setEditing(null); requestAnimationFrame(() => trigger.current?.focus()) }} />}
  </div>
}

function ApproverDialog({ form, rule, excluded, onSave, onClose }: {
  form: FormTemplate; rule?: RouteRule; onSave: (rule: RouteRule) => void; excluded: string[]; onClose: () => void
}) {
  const { directory } = useStore()
  const id = useId()
  const [kind, setKind] = useState<RouteKind>(rule?.kind ?? "role")
  const [person, setPerson] = useState(rule?.userId ?? "")
  const [roleId, setRoleId] = useState(rule?.roleId ?? "")
  const [roleCompany, setRoleCompany] = useState(rule?.companyId ?? "")
  const originalName = rule?.kind === "role" ? directory.roles.find((item) => item.id === rule.roleId)?.name
    : rule?.userId && directory.userById(rule.userId)?.name
  const [title, setTitle] = useState(rule?.title === "تأیید " + originalName ? "" : rule?.title ?? "")
  const hasAmount = form.fields.some((field) => field.type === "amount")
  const [when, setWhen] = useState<RouteWhen>(rule?.when ?? "always")
  const [error, setError] = useState("")
  const companyOptions = directory.companyOrder.map((key) => ({ value: key, label: directory.companies[key].name }))
  const scope = roleCompany || form.companyId
  const availableRoles = directory.roles.filter((role) => directory.users.some((member) =>
    member.roleId === role.id && (scope === "all" || member.companyId === scope)))
  const roleLabel = availableRoles.find((role) => role.id === roleId)?.name
  const user = directory.userById(person)

  function save(event: FormEvent) {
    event.preventDefault()
    if (kind === "person" && (!user || excluded.includes(person))) { setError("یک نفر را از فهرست انتخاب کنید."); return }
    if (kind === "role" && !roleLabel) {
      setError(roleId ? "این نقش در واحد مقصد کاربری ندارد." : "نقش امضاکننده را انتخاب کنید.")
      return
    }
    onSave({
      id: rule?.id ?? "step-" + crypto.randomUUID(),
      kind,
      title: title.trim() || (kind === "person" ? `تأیید ${user?.name}` : kind === "role" ? `تأیید ${roleLabel}` : kinds[kind]),
      userId: kind === "person" ? person : undefined,
      roleId: kind === "role" ? roleId : undefined,
      companyId: kind === "role" && roleCompany ? roleCompany : undefined,
      when,
    })
    onClose()
  }

  return <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
    <DialogContent className="studio-dialog" showCloseButton={false}>
      <DialogHeader>
        <DialogTitle>{rule ? "ویرایش مرحلهٔ امضا" : "امضاکنندهٔ جدید"}</DialogTitle>
        <DialogDescription className="sr-only">امضاکننده و زمان ارجاع درخواست را انتخاب کنید.</DialogDescription>
      </DialogHeader>
      <form className="studio-fields" onSubmit={save} onChange={() => setError("")}>
        <BuilderField id={id + "-kind"} label="ارجاع به">
          <ChoiceSelect id={id + "-kind"} value={kind} items={Object.entries(kinds).map(([value, label]) => ({ value, label }))}
            onChange={(value) => {
              const next = value as RouteKind
              setKind(next)
              setError("")
              setTitle("")
              setWhen("always")
            }} />
        </BuilderField>
        {kind === "person" &&
          <BuilderField id={id + "-person"} label="نام امضاکننده">
            <SearchChoice id={id + "-person"} placeholder="جستجوی نام همکار" value={person} onChange={(value) => { setPerson(value); setError("") }}
              items={directory.users.filter((item) => !excluded.includes(item.id)).map((item) => ({
                value: item.id, label: item.name + " · " + directory.companies[item.companyId].name,
              }))} />
          </BuilderField>}
        {kind === "role" && <div className="studio-info">
          <BuilderField id={id + "-role-unit"} label="واحد امضاکننده">
            <ChoiceSelect id={id + "-role-unit"} value={roleCompany || "source"} items={[{ value: "source", label: "واحد ثبت‌کننده" }, ...companyOptions]}
              onChange={(value) => { setRoleCompany(value === "source" ? "" : value); setRoleId(""); setError("") }} />
          </BuilderField>
          <BuilderField id={id + "-role"} label="نقش امضاکننده">
            <SearchChoice id={id + "-role"} value={roleId} onChange={(value) => { setRoleId(value); setError("") }}
              items={availableRoles.map((role) => ({ value: role.id, label: role.name }))} />
          </BuilderField>
        </div>}
        <details className="studio-details">
          <summary>تنظیمات مرحله</summary>
          <div className="studio-info">
            <BuilderField id={id + "-name"} label="نام مرحله (اختیاری)"><Input id={id + "-name"} value={title} onChange={(event) => setTitle(event.target.value)} /></BuilderField>
            {(hasAmount || (rule && rule.when !== "always")) && <BuilderField id={id + "-when"} label="زمان ارجاع">
              <ChoiceSelect id={id + "-when"} value={when} onChange={(value) => setWhen(value as RouteWhen)}
                items={Object.entries(conditions).map(([value, label]) => ({ value, label }))} />
            </BuilderField>}
          </div>
        </details>
        {error && <p role="alert" className="studio-error">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>انصراف</Button>
          <Button type="submit">{kind === "role" ? <UsersRound /> : <UserRound />}{rule ? "ذخیره مرحله" : "افزودن امضاکننده"}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
}
