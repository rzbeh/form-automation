import type { Directory, User } from "./org"
import { isInvolved } from "./selectors"
import type { Letter } from "./types"

export function portfolioHref(companyId: string) {
  return "/cartable/" + encodeURIComponent(companyId)
}

// The home portfolio gathers the user's entire file. Partner portfolios are
// cross-references to exchanges with that company, never its private inbox.
export function portfoliosFor(letters: Letter[], user: User, directory: Directory) {
  const personal = letters.filter((letter) => isInvolved(letter, user.id))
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
    })),
  ]
}
