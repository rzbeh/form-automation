"use client"

import { useId } from "react"
import { Button } from "@/components/ui/button"
import { ChoiceSelect, MultiChoice, SearchChoice, type Choice } from "@/components/ui/form-choice"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { PersianDatePicker } from "@/components/ui/persian-date-picker"
import { formatToman, parseAmount, toFa } from "@/lib/dates"
import { encodeSelection, readCorrespondenceSelection, type RequestField } from "@/lib/employee-forms"
import { parseMultipleChoices } from "@/lib/forms"

type FieldProps = {
  field: RequestField
  value: string
  choices?: Choice[]
  placeholder?: string
  disabled?: boolean
  error?: string
  onChange: (value: string) => void
}

export function EmployeeField({ field, value, error, choices, placeholder, disabled, onChange }: FieldProps) {
  const id = useId()
  const amount = field.type === "amount" ? parseAmount(value) : null
  const hint = amount ? formatToman(amount) : ""
  const props = {
    id,
    name: field.variable,
    value,
    required: field.required,
    "aria-invalid": Boolean(error),
    "aria-describedby": error || hint ? `${id}-help` : undefined,
  }
  const choicesForField = choices ?? field.options?.filter(Boolean).map((option) => ({ value: option, label: option })) ?? []
  const selectedIds = field.type === "multiselect" ? (choices ? readCorrespondenceSelection(value) : parseMultipleChoices(value)) ?? [] : []
  const allSelected = choicesForField.length > 0 && choicesForField.every((item) => selectedIds.includes(item.value))
  const wide = field.type === "textarea" || field.type === "multiselect"
  const ChoiceControl = choices || choicesForField.length > 6 ? SearchChoice : ChoiceSelect
  return (
    <div data-request-field={field.variable} className={`request-field ${wide ? "wide-field" : ""}`}>
      <div className="request-field-heading">
        <Label htmlFor={id}>{field.label}{!field.required && <small>اختیاری</small>}</Label>
        {choices && !disabled && <div className="flex flex-wrap gap-1">
          {!allSelected && choicesForField.length > 1 && <Button
            type="button" variant="ghost" size="sm" onClick={() => onChange(encodeSelection(choicesForField.map((item) => item.value)))}
            aria-label={`انتخاب همهٔ ${field.label}`}>
            انتخاب همه
          </Button>}
          {selectedIds.length > 0 && <Button type="button" variant="ghost" size="sm"
            onClick={() => onChange("")} aria-label={`پاک کردن همهٔ ${field.label}`}>
            پاک کردن همه
          </Button>}
        </div>}
      </div>
      {field.type === "multiselect" ? (
        <MultiChoice {...props} items={choicesForField} value={selectedIds} disabled={disabled}
          placeholder={disabled ? "ابتدا شرکت مقصد را انتخاب کنید" : undefined}
          onChange={(selected) => onChange(encodeSelection(selected))} />
      ) : field.type === "date" ? (
        <PersianDatePicker {...props} disabled={disabled} onChange={onChange} />
      ) : field.type === "select" ? (
        <ChoiceControl {...props} items={choicesForField} disabled={disabled}
          placeholder={choices || choicesForField.length > 6 ? "جستجو و انتخاب" : "انتخاب کنید"}
          {...(ChoiceControl === ChoiceSelect ? { clearable: !field.required } : {})} onChange={onChange} />
      ) : field.type === "textarea" ? (
        <Textarea {...props} placeholder={placeholder} rows={3} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input {...props} placeholder={placeholder} type="text"
          inputMode={field.type === "amount" || field.integer ? "numeric" : field.type === "number" ? "decimal" : "text"}
          onChange={(event) => onChange(event.target.value)} />
      )}
      {(error || hint) && <p id={`${id}-help`} className={error ? "request-error" : "field-hint"} role={error ? "alert" : undefined}>{toFa(error || hint || "")}</p>}
    </div>
  )
}
