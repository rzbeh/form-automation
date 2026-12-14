"use client"

import { Popover } from "@base-ui/react/popover"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { useState, type AriaAttributes } from "react"
import { Button } from "@/components/ui/button"
import { compareJalali, dateValue, formatJalali, monthLength, monthName, parseDateValue, tehranDate, toFa, weekdayIndex, type Jalali } from "@/lib/dates"

type DateProps = AriaAttributes & {
  id: string
  value: string
  required: boolean
  disabled?: boolean
  onChange: (value: string) => void
}

export function PersianDatePicker({ id, value, required, disabled, onChange, ...aria }: DateProps) {
  const selected = parseDateValue(value)
  const [open, setOpen] = useState(false)
  const today = tehranDate(new Date())
  const [month, setMonth] = useState(selected ?? today)
  const { y, m } = month
  const offset = weekdayIndex({ y, m, d: 1 })

  function choose(date: Jalali | null) {
    onChange(date ? dateValue(date) : "")
    setOpen(false)
  }

  return <Popover.Root open={open} onOpenChange={(next) => {
    if (next) setMonth(selected ?? today)
    setOpen(next)
  }}>
    <Popover.Trigger id={id} type="button" disabled={disabled} className="choice-control choice-trigger date-trigger" {...aria}>
      <span className={selected ? undefined : "text-muted-foreground"}>{selected ? formatJalali(selected) : "انتخاب تاریخ"}</span>
      <CalendarDays size={17} />
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Positioner sideOffset={6} collisionPadding={8} className="z-[100]">
        <Popover.Popup dir="rtl" className="date-calendar" aria-label="انتخاب تاریخ">
          <div className="flex items-center justify-between">
            <Button type="button" variant="ghost" size="icon" aria-label="ماه قبل" disabled={y === 1000 && m === 1}
              onClick={() => setMonth({ y: m === 1 ? y - 1 : y, m: m === 1 ? 12 : m - 1, d: 1 })}><ChevronRight /></Button>
            <strong aria-live="polite">{monthName(m)} {toFa(y)}</strong>
            <Button type="button" variant="ghost" size="icon" aria-label="ماه بعد" disabled={y === 9999 && m === 12}
              onClick={() => setMonth({ y: m === 12 ? y + 1 : y, m: m === 12 ? 1 : m + 1, d: 1 })}><ChevronLeft /></Button>
          </div>
          <div className="date-grid">
            {["ش", "ی", "د", "س", "چ", "پ", "ج"].map((day) => <span key={day}>{day}</span>)}
            {Array.from({ length: monthLength(y, m) }, (_, index) => {
              const date = { y, m, d: index + 1 }
              return <button type="button" key={date.d} style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
                aria-label={formatJalali(date)} aria-pressed={!!selected && !compareJalali(selected, date)}
                aria-current={!compareJalali(date, today) ? "date" : undefined}
                onClick={() => choose(date)}>{toFa(date.d)}</button>
            })}
          </div>
          <div className="flex items-center justify-between border-t pt-2">
            <Button type="button" variant="outline" onClick={() => choose(today)}>امروز</Button>
            {!required && selected && <Button type="button" variant="ghost" onClick={() => choose(null)}>پاک کردن</Button>}
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>انصراف</Button>
          </div>
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>
}
