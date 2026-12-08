import type { LetterKind, LetterStatus, Priority } from "./types"

export const kindLabel: Record<LetterKind, string> = {
  leave: "مرخصی",
  feed: "خرید دان",
  vaccine: "واکسن و دارو",
  incoming: "نامه وارده",
  directive: "ابلاغ ستاد",
  correspondence: "نامه اداری",
  custom: "فرم",
}

export const statusLabel: Record<LetterStatus, string> = {
  in_progress: "در جریان",
  returned: "برگشت برای اصلاح",
  rejected: "رد شده",
  done: "تمام‌شده",
}

export const priorityLabel: Record<Priority, string> = {
  normal: "عادی",
  urgent: "فوری",
  immediate: "آنی",
}
