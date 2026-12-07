import type { Jalali } from "./types"

export type { Jalali }

export const TODAY: Jalali = { y: 1405, m: 9, d: 14 }

const MONTHS = [
  "",
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
]

const DIGITS = "۰۱۲۳۴۵۶۷۸۹"

export function toFa(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => DIGITS[Number(digit)] ?? digit)
}

export function fromFaDigits(value: string): string {
  return value.replace(/[۰-۹]/g, (digit) => String(DIGITS.indexOf(digit)))
}

export function day(d: number, m = 9, y = 1405): Jalali {
  return { y, m, d }
}

export function compareJalali(a: Jalali, b: Jalali): number {
  if (a.y !== b.y) return a.y - b.y
  if (a.m !== b.m) return a.m - b.m
  return a.d - b.d
}

export function formatJalali(date: Jalali, withYear = true): string {
  const month = MONTHS[date.m] ?? ""
  const base = `${toFa(date.d)} ${month}`
  return withYear ? `${base} ${toFa(date.y)}` : base
}

export function monthName(month: number): string {
  return MONTHS[month] ?? ""
}

/** Saturday = 0. The demo date (14 Azar 1405) is a Saturday. */
export function weekdayIndex(date: Jalali): number {
  const anchor = TODAY
  const anchorWeekday = 0
  const diff = date.d - anchor.d
  return (anchorWeekday + diff + 70) % 7
}

export function daysInclusive(start: Jalali, end: Jalali): number {
  return end.d - start.d + 1
}

export function parseAmount(input: string): number | null {
  const latin = fromFaDigits(input).replace(/[^\d]/g, "")
  if (!latin) return null
  const value = Number(latin)
  if (!Number.isFinite(value) || value <= 0) return null
  return value
}

export function formatToman(amount: number): string {
  const million = amount / 1_000_000
  if (amount % 1_000_000 === 0 && million >= 1) {
    return `${toFa(million)} میلیون تومان`
  }
  return `${toFa(amount.toLocaleString("en-US"))} تومان`
}

export function greeting(now = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "Asia/Tehran",
    }).format(now)
  )
  if (hour < 12) return "صبح بخیر"
  if (hour < 17) return "روز بخیر"
  if (hour < 21) return "عصر بخیر"
  return "شب بخیر"
}
