"use client"

import { useRef, type AriaAttributes } from "react"
import {
  Combobox, ComboboxChip, ComboboxChips, ComboboxChipsInput, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger, ComboboxValue,
} from "@/components/ui/combobox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { normalizeQuery } from "@/lib/selectors"

export type Choice = { value: string; label: string }

type ChoiceProps = AriaAttributes & {
  id: string
  name?: string
  items: Choice[]
  placeholder?: string
  disabled?: boolean
  required?: boolean
}

type SingleChoice = ChoiceProps & { value: string; onChange: (value: string) => void }

export function ChoiceSelect({ id, name, items, placeholder = "انتخاب کنید", value, onChange, required, disabled, clearable = false, ...aria }: SingleChoice & { clearable?: boolean }) {
  const options = clearable ? [{ value: "", label: "بدون انتخاب" }, ...items] : items
  return (
    <Select items={options} name={name} value={value || null} onValueChange={(next) => onChange(String(next ?? ""))} required={required} disabled={disabled}>
      <SelectTrigger id={id} className="choice-control choice-trigger" {...aria}>
        <SelectValue className="!text-start" placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="choice-menu">
        {options.map((item) => <SelectItem className="choice-select-item" key={item.value} value={item.value}>{item.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

function matchChoice(item: Choice, query: string) {
  const clean = (value: string) => normalizeQuery(value).replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, "")
  return clean(query).split(" ").every((word) => clean(item.label).includes(word))
}

function ChoiceList({ anchor }: { anchor?: React.RefObject<HTMLDivElement | null> }) {
  return <ComboboxContent anchor={anchor}>
    <ComboboxEmpty />
    <ComboboxList>{(item: Choice) => <ComboboxItem key={item.value} value={item}>{item.label}</ComboboxItem>}</ComboboxList>
  </ComboboxContent>
}

export function SearchChoice({ id, name, items, placeholder = "جستجو و انتخاب", value, onChange, required, disabled, ...aria }: SingleChoice) {
  return (
    <Combobox items={items} name={name} value={items.find((item) => item.value === value) ?? null}
      onValueChange={(item) => onChange(item?.value ?? "")} isItemEqualToValue={(a, b) => a.value === b.value}
      filter={matchChoice} required={required} disabled={disabled}>
      <ComboboxInput id={id} placeholder={placeholder} {...aria} />
      <ChoiceList />
    </Combobox>
  )
}

export function MultiChoice({ id, name, items, placeholder = "جستجو و انتخاب", value, onChange, required, disabled, ...aria }: ChoiceProps & {
  value: string[]; onChange: (values: string[]) => void
}) {
  const anchor = useRef<HTMLDivElement>(null)
  const selected = value.flatMap((entry) => items.find((item) => item.value === entry) ?? [])
  return (
    <Combobox multiple items={items} name={name} value={selected} onValueChange={(choices) => onChange(choices.map((item) => item.value))}
      isItemEqualToValue={(a, b) => a.value === b.value} filter={matchChoice} required={required} disabled={disabled}>
      <ComboboxChips ref={anchor}>
        <ComboboxValue>{(choices: Choice[]) => choices.map((item) => <ComboboxChip key={item.value} label={item.label} />)}</ComboboxValue>
        <ComboboxChipsInput id={id} placeholder={placeholder} {...aria} />
        <ComboboxTrigger />
      </ComboboxChips>
      <ChoiceList anchor={anchor} />
    </Combobox>
  )
}
