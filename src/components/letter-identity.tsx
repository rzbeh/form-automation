import { useStore } from "@/lib/store"
import { letterIdentity } from "@/lib/identity"
import type { Letter } from "@/lib/types"
import { cn } from "@/lib/utils"

export function LetterIdentity({ letter, className }: { letter: Letter; className?: string }) {
  const parts = letterIdentity(letter, useStore().directory)
  return (
    <span className={cn("text-xs text-muted-foreground", className)}>
      <span className="font-semibold text-foreground">{parts.company}</span>
      {" · "}{parts.person}{" · "}{parts.kind}
    </span>
  )
}

export function TenantLine({ company, person, tail }: { company: string; person: string; tail: string }) {
  return (
    <span className="text-sm text-muted-foreground">
      <span className="font-semibold text-foreground">{company}</span>
      {" · "}{person}{" · "}{tail}
    </span>
  )
}
