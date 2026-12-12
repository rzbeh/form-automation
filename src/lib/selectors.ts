import { TODAY, compareJalali, fromFaDigits } from "./dates"
import { kindLabel } from "./labels"
import { defaultDirectory } from "./org"
import type { CartableTab, Jalali, Letter, RangeKey } from "./types"

export function isOverdue(letter: Letter, today: Jalali = TODAY): boolean {
  return letter.status === "in_progress" && compareJalali(letter.deadline, today) < 0
}

export function activeStep(letter: Letter) {
  return letter.steps.find((step) => step.status === "active")
}

export function userDecided(letter: Letter, userId: string): boolean {
  const step = activeStep(letter)
  if (!step) return false
  return step.decisions.some(
    (decision) => decision.userId === userId && decision.action !== "note"
  )
}

export function isActionable(letter: Letter, userId: string): boolean {
  if (letter.status === "returned" && letter.requesterId === userId) return true
  if (letter.status !== "in_progress") return false
  const step = activeStep(letter)
  if (!step || step.mode === "cc") return false
  if (!step.assigneeIds.includes(userId)) return false
  return !userDecided(letter, userId)
}

export function isCopy(letter: Letter, userId: string): boolean {
  return letter.steps.some((step) => step.mode === "cc" && step.assigneeIds.includes(userId))
}

export function isInvolved(letter: Letter, userId: string): boolean {
  if (letter.requesterId === userId) return true
  return actedPreviously(letter, userId) || letter.steps.some((step) => step.assigneeIds.includes(userId))
}

function actedPreviously(letter: Letter, userId: string): boolean {
  return letter.thread.some((event) => event.userId === userId && event.action && event.action !== "note")
}

export function hasReachedDesk(letter: Letter, userId: string): boolean {
  return letter.requesterId === userId || actedPreviously(letter, userId) || letter.steps.some((step) =>
    step.assigneeIds.includes(userId) &&
    (step.mode === "cc" || step.status !== "waiting" || step.decisions.some((decision) => decision.userId === userId))
  )
}

export function progressOf(letter: Letter): number {
  const steps = letter.steps.filter((step) => step.mode !== "cc")
  if (steps.length === 0) return 0
  const done = steps.filter((step) => step.status === "done").length
  return Math.round((done / steps.length) * 100)
}

export function onDesk(letter: Letter, userId: string, range: RangeKey, today: Jalali = TODAY): boolean {
  if (isActionable(letter, userId)) return true
  return inRange(letter, range, today)
}

export function inRange(letter: Letter, range: RangeKey, today: Jalali = TODAY): boolean {
  if (isOverdue(letter, today)) return true
  if (range === "month") return letter.createdAt.m === today.m && letter.createdAt.y === today.y
  const horizon = range === "today" ? today.d : today.d + 7
  const due =
    letter.deadline.y === today.y &&
    letter.deadline.m === today.m &&
    letter.deadline.d >= today.d &&
    letter.deadline.d <= horizon
  const born =
    letter.createdAt.y === today.y &&
    letter.createdAt.m === today.m &&
    letter.createdAt.d === today.d
  if (range === "today") return due || born
  return due || born || (letter.createdAt.d >= today.d - 7 && letter.createdAt.m === today.m)
}

export function normalizeQuery(value: string): string {
  return fromFaDigits(value).replace(/\s+/g, " ").trim().toLowerCase()
}

export function matchesQuery(letter: Letter, query: string, directory = defaultDirectory): boolean {
  const needle = normalizeQuery(query)
  if (!needle) return true
  const haystack = normalizeQuery(
    [
      letter.title,
      letter.code,
      letter.body,
      letter.summary,
      letter.counterpart ?? "",
      letter.formTitle ?? "",
      directory.actorName(letter.requesterId),
      kindLabel[letter.kind],
      directory.companies[letter.companyId].name,
      ...letter.steps.flatMap((step) => step.assigneeIds.map((id) => directory.actorName(id))),
    ].join(" ")
  )
  return haystack.includes(needle)
}

export function tabLetters(letters: Letter[], userId: string, tab: CartableTab): Letter[] {
  return letters.filter((letter) => {
    if (tab === "all") return isInvolved(letter, userId)
    if (tab === "waiting") return waitingAhead([letter], userId).length > 0
    if (tab === "action") return isActionable(letter, userId)
    if (tab === "cc") return isCopy(letter, userId) && !isActionable(letter, userId)
    if (tab === "sent") return letter.requesterId === userId && letter.status !== "done" && letter.status !== "rejected"
    return isInvolved(letter, userId) && (letter.status === "done" || letter.status === "rejected")
  })
}

export function waitingAhead(letters: Letter[], userId: string): Letter[] {
  return letters.filter((letter) => {
    if (letter.status !== "in_progress") return false
    const activeIndex = letter.steps.findIndex((step) => step.status === "active")
    if (activeIndex < 0) return false
    return letter.steps.some(
      (step, index) =>
        index > activeIndex && step.mode !== "cc" && step.assigneeIds.includes(userId)
    )
  })
}

export function sortByUrgency(letters: Letter[], today: Jalali = TODAY): Letter[] {
  return [...letters].sort((a, b) => {
    const overdue = Number(isOverdue(b, today)) - Number(isOverdue(a, today))
    if (overdue !== 0) return overdue
    return compareJalali(a.deadline, b.deadline)
  })
}
