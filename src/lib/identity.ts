import { kindLabel } from "./labels"
import { actorName, companies } from "./org"
import type { Letter } from "./types"

export function letterKindName(letter: Letter): string {
  if (letter.kind === "custom" && letter.formTitle) return letter.formTitle
  return kindLabel[letter.kind]
}

export function letterIdentity(letter: Letter): { company: string; person: string; kind: string } {
  return {
    company: companies[letter.companyId].name,
    person: actorName(letter.requesterId),
    kind: letterKindName(letter),
  }
}
