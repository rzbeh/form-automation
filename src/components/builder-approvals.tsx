"use client"

import { Check, CircleDollarSign, ListOrdered, Pencil, Plus, ShieldCheck, Trash2, UserRound, UsersRound } from "lucide-react"
import { useId, useRef, useState, type FormEvent } from "react"
import { BuilderField, BuilderMoves } from "@/components/builder-questions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ChoiceSelect, SearchChoice } from "@/components/ui/form-choice"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Input } from "@/components/ui/input"
import { moveBuilderItem } from "@/lib/form-builder"
import { rulesForForm } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { FormTemplate, RouteKind, RouteRule, RouteWhen } from "@/lib/types"

const methods = [
  { id: "internal", name: "تأیید داخل واحد", description: "طبق روال مدیر واحد", icon: ShieldCheck },
  { id: "expense", name: "درخواست هزینه", description: "ارجاع به ستاد بر اساس مبلغ", icon: CircleDollarSign },
  { id: "custom", name: "انتخاب امضاکنندگان", description: "شخص یا نقش با ترتیب دلخواه", icon: ListOrdered },
] as const

const kinds: Record<RouteKind, string> = {
  person: "شخص مشخص", role: "نقش در یک واحد", "company-manager": "مدیر واحد ثبت‌کننده",
  supervisor: "سرپرست سالن مجتمع", "holding-pair": "مالی و بازرگانی ستاد", ceo: "مدیرعامل هلدینگ",
}
const conditions: Record<RouteWhen, string> = {
  always: "همیشه", "above-company": "بالاتر از سقف شرکت", "above-group": "بالاتر از سقف گروه",
}

export function BuilderApprovals({ form, onChange }: { form: FormTemplate; onChange: (form: FormTemplate) => void }) {
  const { directory } = useStore()
  const methodId = useId()
  const [editing, setEditing] = useState<RouteRule | "new" | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const rules = rulesForForm(form)
  const custom = !form.policy

  function choose(value: (typeof methods)[number]["id"]) {
    const policy = value === "custom" ? undefined : value
    if (form.policy === policy) return
    let fields = form.fields
    if (policy === "expense" && !fields.some((field) => field.type === "amount" && field.required)) {
      const amount = fields.find((field) => field.type === "amount")
      if (amount) fields = fields.map((field) => field.id === amount.id ? { ...field, required: true } : field)
      else {
        let variable = "مبلغ"
        while (fields.some((field) => field.variable === variable)) variable += "هزینه"
        fields = [...fields, { id: "amount-" + variable, variable, label: "مبلغ برآوردی (تومان)", type: "amount", required: true, options: [] }]
      }
    }
    onChange({ ...form, fields, policy })
  }

  function recipient(rule: RouteRule) {
    if (rule.kind === "person") return directory.actorName(rule.userId ?? "")
    if (rule.kind === "role") {
      const name = directory.roles.find((role) => role.id === rule.roleId)?.name ?? kinds.role
      return name + " · " + (rule.companyId ? directory.companies[rule.companyId]?.name : "واحد ثبت‌کننده")
    }
    return kinds[rule.kind]
  }

  return <section className="surface studio-panel">
    <div className="studio-section-head"><h2>چه کسی فرم را امضا می‌کند؟</h2></div>
    <RadioGroup className="studio-methods" aria-label="روال امضا" value={form.policy ?? "custom"}
      onValueChange={(value) => choose(value as (typeof methods)[number]["id"])}>
      {methods.map(({ id, name, description, icon: Icon }) => (
        <label key={id} htmlFor={methodId + id} className="studio-method">
          <RadioGroupItem id={methodId + id} value={id} />
          <Icon size={22} />
          <span><strong>{name}</strong><small>{description}</small></span>
        </label>
      ))}
    </RadioGroup>
    {rules.length > 0 && <ol className="studio-list">
      {rules.map((rule, index) => (
        <li className="studio-row" key={rule.id}>
          <span className="studio-symbol"><Check size={19} /></span>
          {custom ? <button className="studio-row-main" type="button" aria-label={`ویرایش مرحله ${rule.title}`} onClick={(event) => {
            trigger.current = event.currentTarget
            setEditing(rule)
          }}><span><strong>{rule.title}</strong><small>{recipient(rule)} · {conditions[rule.when]}</small></span><Pencil size={15} aria-hidden /></button>
            : <div className="studio-row-main"><span><strong>{rule.title}</strong><small>{conditions[rule.when]}</small></span></div>}
          {custom && <BuilderMoves index={index} length={rules.length} label={rule.title}
            onMove={(offset) => onChange({ ...form, route: moveBuilderItem(rules, index, offset) })} />}
        </li>
      ))}
    </ol>}
    {custom && <button type="button" className="studio-add" onClick={(event) => { trigger.current = event.currentTarget; setEditing("new") }}>
      <Plus size={19} /> افزودن امضاکننده
    </button>}
    {editing && <ApproverDialog rule={editing === "new" ? undefined : editing} form={form}
      onSave={(rule) => onChange({ ...form, route: rules.some((item) => item.id === rule.id) ? rules.map((item) => item.id === rule.id ? rule : item) : [...rules, rule] })}
      onRemove={(rule) => onChange({ ...form, route: rules.filter((item) => item.id !== rule.id) })}
      onClose={() => { setEditing(null); requestAnimationFrame(() => trigger.current?.focus()) }} />}
  </section>
}

function ApproverDialog({ form, rule, onSave, onRemove, onClose }: {
  form: FormTemplate; rule?: RouteRule; onSave: (rule: RouteRule) => void; onRemove: (rule: RouteRule) => void; onClose: () => void
}) {
  const { directory } = useStore()
  const id = useId()
  const [kind, setKind] = useState<RouteKind>(rule?.kind ?? "person")
  const [person, setPerson] = useState(rule?.userId ?? "")
  const [roleId, setRoleId] = useState(rule?.roleId ?? "")
  const [roleCompany, setRoleCompany] = useState(rule?.companyId ?? "")
  const [personCompany, setPersonCompany] = useState(directory.userById(rule?.userId ?? "")?.companyId ?? "")
  const [title, setTitle] = useState(rule?.title ?? "")
  const [when, setWhen] = useState<RouteWhen>(rule?.when ?? "always")
  const [error, setError] = useState("")
  const companyOptions = directory.companyOrder.map((key) => ({ value: key, label: directory.companies[key].name }))
  const scope = roleCompany || form.companyId
  const roleLabel = directory.roles.find((role) => role.id === roleId)?.name
  const user = directory.userById(person)

  function save(event: FormEvent) {
    event.preventDefault()
    if (kind === "person" && !user) { setError("یک نفر را از فهرست انتخاب کنید."); return }
    if (kind === "role" && !directory.users.some((member) => member.roleId === roleId && (scope === "all" || member.companyId === scope))) {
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
              setWhen(next === "holding-pair" ? "above-company" : next === "ceo" ? "above-group" : "always")
            }} />
        </BuilderField>
        {kind === "person" && <div className="studio-info">
          <BuilderField id={id + "-person-unit"} label="واحد امضاکننده">
            <ChoiceSelect id={id + "-person-unit"} value={personCompany || "all"} items={[{ value: "all", label: "همهٔ واحدها" }, ...companyOptions]}
              onChange={(value) => { setPersonCompany(value === "all" ? "" : value); setPerson(""); setError("") }} />
          </BuilderField>
          <BuilderField id={id + "-person"} label="نام امضاکننده">
            <SearchChoice id={id + "-person"} value={person} onChange={(value) => { setPerson(value); setError("") }}
              items={directory.users.filter((item) => !personCompany || item.companyId === personCompany).map((item) => ({
                value: item.id, label: item.name + " · " + directory.companies[item.companyId].name,
              }))} />
          </BuilderField>
        </div>}
        {kind === "role" && <div className="studio-info">
          <BuilderField id={id + "-role-unit"} label="واحد امضاکننده">
            <ChoiceSelect id={id + "-role-unit"} value={roleCompany || "source"} items={[{ value: "source", label: "واحد ثبت‌کننده" }, ...companyOptions]}
              onChange={(value) => { setRoleCompany(value === "source" ? "" : value); setError("") }} />
          </BuilderField>
          <BuilderField id={id + "-role"} label="نقش امضاکننده">
            <SearchChoice id={id + "-role"} value={roleId} onChange={(value) => { setRoleId(value); setError("") }}
              items={directory.roles.map((role) => ({ value: role.id, label: role.name }))} />
          </BuilderField>
        </div>}
        <details className="studio-details">
          <summary>نام مرحله و شرط مبلغ</summary>
          <div className="studio-info">
            <BuilderField id={id + "-name"} label="نام مرحله (اختیاری)"><Input id={id + "-name"} value={title} onChange={(event) => setTitle(event.target.value)} /></BuilderField>
            <BuilderField id={id + "-when"} label="زمان ارجاع">
              <ChoiceSelect id={id + "-when"} value={when} onChange={(value) => setWhen(value as RouteWhen)}
                items={Object.entries(conditions).map(([value, label]) => ({ value, label }))} />
            </BuilderField>
          </div>
        </details>
        {error && <p role="alert" className="studio-error">{error}</p>}
        <DialogFooter>
          {rule && <Button type="button" variant="ghost" className="text-destructive sm:me-auto" onClick={() => { onRemove(rule); onClose() }}><Trash2 />حذف مرحله</Button>}
          <Button type="button" variant="outline" onClick={onClose}>انصراف</Button>
          <Button type="submit">{kind === "role" ? <UsersRound /> : <UserRound />}{rule ? "ذخیره مرحله" : "افزودن امضاکننده"}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
}
