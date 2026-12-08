"use client"

import { ArrowDown, ArrowUp, CalendarDays, Check, CircleDollarSign, Hash, ListChecks, Pencil, Plus, Text, TextCursorInput, Trash2 } from "lucide-react"
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { toFa } from "@/lib/dates"
import { addSuggestedField, addWrittenQuestion, deleteQuestion, fieldTypes, moveBuilderItem, suggestedFields, updateQuestion } from "@/lib/form-builder"
import { SYSTEM_VARIABLES } from "@/lib/forms"
import type { FieldType, FormField, FormTemplate } from "@/lib/types"

const icons = { text: TextCursorInput, textarea: Text, number: Hash, amount: CircleDollarSign, date: CalendarDays, select: ListChecks }

export function BuilderField({ label, children, id }: { label: string; children: ReactNode; id?: string }) {
  return <div className="studio-field"><label htmlFor={id}>{label}</label>{children}</div>
}

export function BuilderMoves({ index, length, label, onMove }: {
  index: number; length: number; label: string; onMove: (offset: -1 | 1) => void
}) {
  return <div className="studio-moves">
    <Button type="button" variant="ghost" disabled={!index} aria-label={`بالا بردن ${label}`} title="بالاتر" onClick={() => onMove(-1)}><ArrowUp /></Button>
    <Button type="button" variant="ghost" disabled={index === length - 1} aria-label={`پایین بردن ${label}`} title="پایین‌تر" onClick={() => onMove(1)}><ArrowDown /></Button>
  </div>
}

export function BuilderQuestions({ form, onChange }: { form: FormTemplate; onChange: (form: FormTemplate) => void }) {
  const [editing, setEditing] = useState<FormField | "new" | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const presets = suggestedFields(form)

  return <section className="surface studio-panel">
    <div className="studio-section-head">
      <h2>پرسش‌های فرم</h2>
      {form.fields.length > 0 && <span>{toFa(form.fields.length)} پرسش</span>}
    </div>
    {form.fields.length > 0 && <ol className="studio-list">
      {form.fields.map((field, index) => {
        const Icon = icons[field.type]
        return <li key={field.id} className="studio-row">
          <span className="studio-symbol"><Icon size={19} /></span>
          <button type="button" className="studio-row-main" onClick={(event) => {
            trigger.current = event.currentTarget
            setEditing(field)
          }} aria-label={`ویرایش پرسش ${field.label}`}>
            <span><strong>{field.label}</strong>
              <small>{fieldTypes.find((type) => type.id === field.type)?.label} · {field.required ? "الزامی" : "اختیاری"}</small></span>
            <Pencil size={15} aria-hidden />
          </button>
          <BuilderMoves index={index} length={form.fields.length} label={field.label} onMove={(offset) => onChange({ ...form, fields: moveBuilderItem(form.fields, index, offset) })} />
        </li>
      })}
    </ol>}
    <button type="button" className="studio-add" onClick={(event) => { trigger.current = event.currentTarget; setEditing("new") }}>
      <Plus size={19} /> افزودن پرسش
    </button>
    {form.fields.length === 0 && presets.length > 0 && <div className="studio-suggestions">
      {presets.map((field) => <Button key={field.variable} variant="outline" type="button" onClick={() => onChange(addSuggestedField(form, field))}><Plus />{field.label}</Button>)}
    </div>}
    {editing && <QuestionDialog form={form} field={editing === "new" ? undefined : editing} onChange={onChange}
      onClose={() => { setEditing(null); requestAnimationFrame(() => trigger.current?.focus()) }} />}
  </section>
}

function QuestionDialog({ form, field, onChange, onClose }: {
  form: FormTemplate; field?: FormField; onChange: (form: FormTemplate) => void; onClose: () => void
}) {
  const id = useId()
  const [label, setLabel] = useState(field?.label ?? "")
  const [type, setType] = useState<FieldType>(field?.type ?? "text")
  const [required, setRequired] = useState(field?.required ?? true)
  const [options, setOptions] = useState(field?.options.join("\n") ?? "")
  const [variable, setVariable] = useState(field?.variable ?? "")
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState("")

  function save(event: FormEvent) {
    event.preventDefault()
    const title = label.trim()
    if (title.length < 2 || (title !== field?.label && form.fields.some((item) => item.label === title))) {
      setError("یک عنوان تازه با دست‌کم دو حرف بنویسید.")
      return
    }
    const choices = type === "select" ? [...new Set(options.split("\n").map((option) => option.trim()).filter(Boolean))] : []
    if (type === "select" && choices.length < 2) { setError("دست‌کم دو گزینهٔ متفاوت بنویسید."); return }
    if (field) {
      const key = variable.trim()
      if (!/^[\u0600-\u06FFa-zA-Z][\u0600-\u06FFa-zA-Z0-9]*$/.test(key) ||
          SYSTEM_VARIABLES.some((name) => name === key) || form.fields.some((item) => item.id !== field.id && item.variable === key)) {
        setError("یک کد یکتا با حرف و عدد برای این پرسش بنویسید.")
        return
      }
      onChange(updateQuestion(form, field, { ...field, label: title, variable: key, type, required, options: choices }))
    } else onChange(addWrittenQuestion(form, { label: title, type, required, options: choices }))
    onClose()
  }

  return <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
    <DialogContent className="studio-dialog" showCloseButton={false}>
      <DialogHeader>
        <DialogTitle>{confirm ? "حذف این پرسش؟" : field ? "ویرایش پرسش" : "پرسش جدید"}</DialogTitle>
        <DialogDescription className={confirm ? undefined : "sr-only"}>
          {confirm ? `«${field?.label}» از فرم حذف می‌شود. اگر پاسخ در متن نامه استفاده شده باشد، جای آن یک خط تیره می‌آید.` : "عنوان پرسش و نوع پاسخ را مشخص کنید."}
        </DialogDescription>
      </DialogHeader>
      {confirm && field ? <div className="studio-dialog-actions">
        <Button type="button" variant="destructive" onClick={() => { onChange(deleteQuestion(form, field)); onClose() }}>حذف پرسش</Button>
        <Button type="button" variant="outline" onClick={() => setConfirm(false)}>انصراف</Button>
      </div> : <form className="studio-fields" onSubmit={save} onChange={() => setError("")}>
        <BuilderField label="عنوان پرسش" id={id + "-title"}>
          <Input id={id + "-title"} value={label} placeholder="مثلاً چه کالایی لازم دارید؟" onChange={(event) => setLabel(event.target.value)} />
        </BuilderField>
        <BuilderField label="نوع پاسخ" id={id + "-type"}>
          <select id={id + "-type"} value={type} onChange={(event) => setType(event.target.value as FieldType)}>
            {fieldTypes.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </BuilderField>
        {type === "select" && <BuilderField id={id + "-options"} label="گزینه‌ها (هر گزینه در یک سطر)">
          <Textarea id={id + "-options"} value={options} rows={3} onChange={(event) => setOptions(event.target.value)} />
        </BuilderField>}
        <label className="studio-check"><input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} />پاسخ الزامی</label>
        {field && <details className="studio-details">
          <summary>کد پاسخ در متن نامه</summary>
          <BuilderField id={id + "-key"} label="کد پاسخ"><Input id={id + "-key"} value={variable} onChange={(event) => setVariable(event.target.value)} /></BuilderField>
        </details>}
        {error && <p role="alert" className="studio-error">{error}</p>}
        <DialogFooter>
          {field && <Button type="button" variant="ghost" className="text-destructive sm:me-auto" onClick={() => setConfirm(true)}><Trash2 />حذف</Button>}
          <Button type="button" variant="outline" onClick={onClose}>انصراف</Button>
          <Button type="submit"><Check />{field ? "ذخیره پرسش" : "افزودن به فرم"}</Button>
        </DialogFooter>
      </form>}
    </DialogContent>
  </Dialog>
}
