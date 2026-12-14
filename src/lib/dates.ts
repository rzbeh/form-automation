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
  return value.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15))
}

export function day(d: number, m = 9, y = 1405): Jalali {
  return { y, m, d }
}

export function tehranTime(now = new Date()) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now)
}

export function tehranDate(now: Date): Jalali {
  const parts = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
    timeZone: "Asia/Tehran", year: "numeric", month: "numeric", day: "numeric",
  }).formatToParts(now)
  const part = (key: Intl.DateTimeFormatPartTypes) => Number(parts.find((item) => item.type === key)?.value)
  return { y: part("year"), m: part("month"), d: part("day") }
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

const DAY_MS = 86400000
const yearStarts = new Map<number, number>()

// March 23 is always in Farvardin. Use the same Persian calendar as tehranDate.
function yearStart(y: number) {
  const cached = yearStarts.get(y)
  if (cached !== undefined) return cached
  const march = Date.UTC(y + 621, 2, 23)
  const start = march / DAY_MS - tehranDate(new Date(march)).d + 1
  yearStarts.set(y, start)
  return start
}

export function monthLength(y: number, m: number) {
  return m <= 6 ? 31 : m <= 11 ? 30 : yearStart(y + 1) - yearStart(y) - 336
}

function dayIndex({ y, m, d }: Jalali) {
  return yearStart(y) + (m - 1) * 30 + Math.min(m - 1, 6) + d - 1
}

export function shiftDate(date: Jalali, days: number) {
  return tehranDate(new Date((dayIndex(date) + days) * DAY_MS))
}

export function dateValue({ y, m, d }: Jalali) {
  return [y, String(m).padStart(2, "0"), String(d).padStart(2, "0")].join("/")
}

export function parseDateValue(value = ""): Jalali | null {
  const text = fromFaDigits(value.trim())
  // Earlier demo requests stored just the day of Azar 1405.
  const legacy = /^[0-9]{1,2}$/.test(text)
  if (!legacy && !/^[0-9]{4}[/][0-9]{1,2}[/][0-9]{1,2}$/.test(text)) return null
  const [y, m, d] = legacy ? [TODAY.y, TODAY.m, Number(text)] : text.split("/").map(Number)
  if (y < 1000 || m < 1 || m > 12 || d < 1 || d > monthLength(y, m)) return null
  return { y, m, d }
}

/** Saturday = 0. */
export function weekdayIndex(date: Jalali): number {
  return (new Date(dayIndex(date) * DAY_MS).getUTCDay() + 1) % 7
}

export function daysInclusive(start: Jalali, end: Jalali): number {
  return dayIndex(end) - dayIndex(start) + 1
}

export function parseAmount(input: string, allowDecimal = false): number | null {
  const latin = fromFaDigits(input.trim()).replaceAll("٬", ",").replaceAll("٫", ".")
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(latin)) return null
  const value = Number(latin.replaceAll(",", ""))
  if (!Number.isFinite(value) || value <= 0 || value > Number.MAX_SAFE_INTEGER) return null
  if (!allowDecimal && !Number.isSafeInteger(value)) return null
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
