"use client"

import { Combobox as Primitive } from "@base-ui/react/combobox"
import { Check, ChevronDown, X } from "lucide-react"
import { cn } from "cn"
import { Input } from "@/components/ui/input"

export const Combobox = Primitive.Root
export const ComboboxValue = Primitive.Value
export const ComboboxList = Primitive.List

export function ComboboxInput(props: Primitive.Input.Props) {
  return (
    <div data-slot="combobox-input-group" className="choice-control flex min-w-0 items-center gap-1">
      <Primitive.Input render={<Input className="choice-search-input" />} {...props} />
      <Primitive.Clear type="button" className="choice-icon" aria-label="پاک کردن انتخاب"><X size={15} /></Primitive.Clear>
      <ComboboxTrigger />
    </div>
  )
}

export function ComboboxTrigger() {
  return <Primitive.Trigger type="button" className="choice-icon" aria-label="نمایش گزینه‌ها"><ChevronDown size={16} /></Primitive.Trigger>
}

export function ComboboxContent({ anchor, children }: Pick<Primitive.Positioner.Props, "anchor" | "children">) {
  return (
    <Primitive.Portal>
      <Primitive.Positioner anchor={anchor} sideOffset={5} align="start" className="isolate z-[65]">
        <Primitive.Popup className="choice-menu">{children}</Primitive.Popup>
      </Primitive.Positioner>
    </Primitive.Portal>
  )
}

export function ComboboxItem({ children, ...props }: Primitive.Item.Props) {
  return (
    <Primitive.Item className="choice-item" {...props}>
      <span>{children}</span>
      <Primitive.ItemIndicator><Check size={16} /></Primitive.ItemIndicator>
    </Primitive.Item>
  )
}

export function ComboboxEmpty() {
  return <Primitive.Empty><span className="choice-empty">گزینه‌ای پیدا نشد.</span></Primitive.Empty>
}

export function ComboboxChips({ className, ...props }: Primitive.Chips.Props) {
  return <Primitive.Chips className={cn("choice-control choice-chips", className)} {...props} />
}

export function ComboboxChip({ label }: { label: string }) {
  return <Primitive.Chip className="choice-chip">
    <span>{label}</span>
    <Primitive.ChipRemove type="button" className="choice-icon" aria-label={`حذف ${label}`}><X size={13} /></Primitive.ChipRemove>
  </Primitive.Chip>
}

export function ComboboxChipsInput(props: Primitive.Input.Props) {
  return <Primitive.Input className="choice-search-input choice-chips-input" {...props} />
}
