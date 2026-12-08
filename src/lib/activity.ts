import { compareJalali, formatJalali, formatToman, tehranDate, tehranTime, toFa } from "./dates"
import { defaultDirectory, type Directory, type User } from "./org"
import { activeStep, normalizeQuery } from "./selectors"
import type { CompanyId, DecisionAction, FormTemplate, Jalali, Letter } from "./types"

export const actionText = {
  register: "نامه را ثبت کرد", approve: "درخواست را تأیید کرد", return: "درخواست را برای اصلاح برگرداند",
  reject: "درخواست را رد کرد", acknowledge: "رؤیت ابلاغ را ثبت کرد", note: "یادداشت گذاشت",
  resubmit: "درخواست اصلاح‌شده را دوباره فرستاد", history: "رویدادی را در سابقه نامه ثبت کرد", respond: "پاسخ نامه را ثبت کرد",
  draft: "پیش‌نویس فرم را ایجاد کرد", edit: "پیش‌نویس فرم را ویرایش کرد",
  publish: "فرم را منتشر کرد", republish: "نسخه جدید فرم را منتشر کرد",
  discard: "پیش‌نویس فرم را حذف کرد", remove: "فرم را حذف کرد",
  photo: "عکس پروفایل خود را تغییر داد", removePhoto: "عکس پروفایل خود را حذف کرد",
} as const

export type Activity = {
  id: string
  subject: "letter" | "form" | "profile"
  subjectId: string
  title: string
  code?: string
  companyId: CompanyId
  actorId: string
  action: keyof typeof actionText
  at: Jalali
  time?: string
  recordedAt?: number
  detail?: string
  stage?: string
  outcome?: string
}

export function canSeeActivity(user: User, company: CompanyId, directory = defaultDirectory) {
  return directory.hasPermission(user, "admin") || (directory.hasPermission(user, "reports") && (user.companyId === "holding" || user.companyId === company))
}

export function eventStamp() {
  const now = new Date()
  return { id: `activity-${now.getTime()}-${Math.random().toString(36).slice(2)}`, at: tehranDate(now), time: tehranTime(now), recordedAt: now.getTime() }
}

export function letterDestination(letter: Letter, directory = defaultDirectory): string {
  if (letter.status === "returned") return `برای اصلاح به ${directory.actorName(letter.requesterId)} برگشت.`
  if (letter.status === "rejected") return "نامه با نتیجه رد درخواست بسته شد."
  if (letter.status === "done") return "گردش نامه تمام شد و نامه به بایگانی رفت."
  const step = activeStep(letter)
  if (!step) return ""
  const pending = step.assigneeIds.filter((id) => !step.decisions.some((d) => d.userId === id && d.action !== "note"))
  return pending.length ? `در انتظار اقدام ${pending.map(directory.actorName).join(" و ")} برای «${step.title}».` : ""
}

function letterSubject(letter: Letter) {
  return { subject: "letter" as const, subjectId: letter.id, title: letter.title, code: letter.code, companyId: letter.companyId }
}

export function letterActivity(letter: Letter, actorId: string, action: DecisionAction | "register", before?: Letter, directory = defaultDirectory): Activity {
  const item = letter.thread.findLast((event) => event.userId === actorId && event.action === action)
  const detail = action === "register" && letter.amount != null ? `مبلغ درخواست ${formatToman(letter.amount)} است.` : item?.text
  const stage = before && action !== "note" ? activeStep(before)?.title : undefined
  return { ...eventStamp(), ...letterSubject(letter), actorId, action: (letter.kind === "incoming" || letter.kind === "correspondence") && action === "approve" ? "respond" : action,
    stage, detail, outcome: action === "note" ? undefined : letterDestination(letter, directory) }
}

// Existing letters have a thread and signer decisions. The same decision often occurs in both.
export function existingLetterActivity(letters: Letter[]): Activity[] {
  const result: Activity[] = []
  const registrationIds = new Set(["th-leave-1", "th-small-1", "th-vac-1", "th-in-1", "th-dir-1"])
  for (const letter of letters) {
    const subject = letterSubject(letter)
    const registration = letter.thread.find((event) => registrationIds.has(event.id) ||
      (event.userId === "system" && event.text === "درخواست در کارتابل ثبت شد."))
    result.push({ ...subject, id: letter.id + "/registered", actorId: letter.requesterId, action: "register",
      at: letter.createdAt, time: registration?.time, detail: registration?.text })
    const decisions = letter.steps.flatMap((step) => step.decisions)
    for (const [i, item] of letter.thread.entries()) {
      if (item === registration) continue
      const match = decisions.findIndex((d) => d.userId === item.userId && d.note === item.text &&
        compareJalali(d.at, item.at) === 0 && (!item.action || d.action === item.action) && (!item.time || !d.time || item.time === d.time))
      const decision = match >= 0 ? decisions.splice(match, 1)[0] : undefined
      const action = item.action ?? decision?.action ?? "history"
      result.push({ ...subject, id: `${letter.id}/thread/${i}`, actorId: item.userId,
        action: (letter.kind === "incoming" || letter.kind === "correspondence") && action === "approve" ? "respond" : action, detail: item.text, at: item.at, time: item.time ?? decision?.time })
    }
    for (const [i, d] of decisions.entries()) {
      result.push({ ...subject, id: `${letter.id}/decision/${i}`, actorId: d.userId,
        action: d.action, detail: d.note, at: d.at, time: d.time })
    }
  }
  return result.sort((a, b) => compareJalali(a.at, b.at) || (a.time ?? "").localeCompare(b.time ?? ""))
}

const scopeName = (form: FormTemplate, directory: Directory) => form.companyId === "all" ? "همه شرکت‌ها" : directory.companies[form.companyId].name

function formChanges(before: FormTemplate, after: FormTemplate, detailed: boolean, directory: Directory) {
  const changes: string[] = []
  if (before.title !== after.title) changes.push(detailed ? `نام فرم از «${before.title}» به «${after.title}» تغییر کرد.` : "نام فرم تغییر کرد.")
  if (before.companyId !== after.companyId) changes.push(`دامنه استفاده از ${scopeName(before, directory)} به ${scopeName(after, directory)} تغییر کرد.`)
  const oldFields = new Map(before.fields.map((field) => [field.id, field]))
  const newFields = new Set(after.fields.map((field) => field.id))
  for (const field of after.fields) {
    const old = oldFields.get(field.id)
    if (!old) changes.push(`پرسش «${field.label || "بدون نام"}» اضافه شد.`)
    else if (old.label !== field.label) changes.push(detailed ? `نام پرسش «${old.label}» به «${field.label}» تغییر کرد.` : "نام پرسش ویرایش شد.")
    else if (JSON.stringify(old) !== JSON.stringify(field)) changes.push(`تنظیمات پرسش «${field.label}» تغییر کرد.`)
  }
  for (const field of before.fields) {
    if (!newFields.has(field.id)) changes.push(`پرسش «${field.label || "بدون نام"}» حذف شد.`)
  }
  if (before.fields.length === after.fields.length && before.fields.every((field) => newFields.has(field.id)) &&
      before.fields.some((field, index) => after.fields[index]?.id !== field.id)) changes.push("ترتیب پرسش‌ها تغییر کرد.")
  if (before.body !== after.body) changes.push("متن نامه تغییر کرد.")
  if (before.policy !== after.policy || JSON.stringify(before.route) !== JSON.stringify(after.route)) changes.push("مسیر تأیید تغییر کرد.")
  if (before.summary !== after.summary) changes.push("توضیح فرم تغییر کرد.")
  return changes.join(" ")
}

type FormAction = "draft" | "edit" | "publish" | "republish" | "discard" | "remove"
export function formActivity(action: FormAction, user: User, form: FormTemplate, before?: FormTemplate, directory = defaultDirectory): Activity {
  const detail = before && (action === "edit" || action === "republish") ? formChanges(before, form, action === "republish", directory) : undefined
  const outcomes: Record<FormAction, string> = {
    draft: "پیش‌نویس برای ادامه ویرایش ذخیره شد.", edit: "تغییرات در پیش‌نویس ذخیره شد.",
    publish: `کارکنان ${scopeName(form, directory)} می‌توانند فرم را تکمیل کنند. فرم ${toFa(form.fields.length)} پرسش دارد.`,
    republish: `نسخه جدید برای کارکنان ${scopeName(form, directory)} در دسترس است.`,
    discard: "ویرایش‌های این پیش‌نویس کنار گذاشته شد.", remove: "این فرم از فهرست فرم‌ها برداشته شد.",
  }
  return { ...eventStamp(), subject: "form", subjectId: form.id, title: form.title || "فرم بی‌نام", actorId: user.id, action,
    companyId: form.companyId === "all" ? "holding" : form.companyId, detail, outcome: outcomes[action] }
}

export function appendActivity(entries: Activity[], entry?: Activity): Activity[] {
  if (!entry) return entries
  const last = entries.at(-1)
  // Typing into an autosaved field counts as one edit, while distinct changes stay visible.
  if (entry.action === "edit" && last?.action === "edit" && entry.actorId === last.actorId && entry.subjectId === last.subjectId &&
      entry.companyId === last.companyId && entry.detail === last.detail && entry.recordedAt! - last.recordedAt! < 60_000) {
    return [...entries.slice(0, -1), { ...entry, id: last.id }]
  }
  return [...entries, entry]
}

export function activityMatches(event: Activity, query: string, directory = defaultDirectory) {
  const normalize = (input: string) => normalizeQuery(input).replaceAll("ي", "ی").replaceAll("ك", "ک").replaceAll("\u200c", " ").toLowerCase()
  const text = normalize([event.code, event.title, directory.actorName(event.actorId), directory.companies[event.companyId].name,
    actionText[event.action], event.stage, event.detail, event.outcome, formatJalali(event.at)].filter(Boolean).join(" "))
  return normalize(query).split(" ").every((word) => text.includes(word))
}
