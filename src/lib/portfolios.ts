import { compareJalali } from "./dates"
import type { Directory, User } from "./org"
import { isActionable, isInvolved } from "./selectors"
import type { Letter } from "./types"

export function portfolioHref(companyId: string) {
  return "/cartable/" + encodeURIComponent(companyId)
}

const priorityRank = { normal: 0, urgent: 1, immediate: 2 }

function registrationTime(letter: Letter) {
  const first = letter.thread[0]
  return first?.tone === "system" && compareJalali(first.at, letter.createdAt) === 0 ? first.time ?? "" : ""
}

function compareForDesk(a: Letter, b: Letter, userId: string) {
  return Number(isActionable(b, userId)) - Number(isActionable(a, userId))
    || priorityRank[b.priority] - priorityRank[a.priority]
    || compareJalali(b.createdAt, a.createdAt)
    || registrationTime(b).localeCompare(registrationTime(a))
}

// The home portfolio gathers the user's entire file. Partner portfolios are
// cross-references to exchanges with that company, never its private inbox.
export function portfoliosFor(letters: Letter[], user: User, directory: Directory) {
  const compare = (a: Letter, b: Letter) => compareForDesk(a, b, user.id)
  const personal = letters.filter((letter) => isInvolved(letter, user.id)).sort(compare)
  const exchanges = new Map<string, Letter[]>()
  for (const letter of personal) {
    const partners = letter.requesterId === user.id
      ? letter.steps.flatMap((step) => step.assigneeIds.map((id) => directory.userById(id)?.companyId))
      : [letter.companyId]
    for (const partner of new Set(partners)) {
      if (!partner || partner === user.companyId) continue
      const items = exchanges.get(partner) ?? []
      items.push(letter)
      exchanges.set(partner, items)
    }
  }
  return [
    { company: directory.companies[user.companyId], letters: personal, own: true },
    ...directory.companyOrder.filter((id) => exchanges.has(id)).map((id) => ({
      company: directory.companies[id], letters: exchanges.get(id)!, own: false,
    })).sort((a, b) => compare(a.letters[0], b.letters[0])),
  ]
}
