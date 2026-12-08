import { kindLabel } from "./labels"
import { defaultDirectory } from "./org"
import type { Letter } from "./types"

export function letterKindName(letter: Letter): string {
  if (letter.kind === "custom" && letter.formTitle) return letter.formTitle
  return kindLabel[letter.kind]
}

export function letterIdentity(letter: Letter, directory = defaultDirectory): { company: string; person: string; kind: string } {
  return {
    company: directory.companies[letter.companyId].name,
    person: directory.actorName(letter.requesterId),
    kind: letterKindName(letter),
  }
}
