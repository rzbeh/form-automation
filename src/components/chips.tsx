import type { ReactNode } from "react"
import { toFa } from "@/lib/dates"
import { kindLabel, priorityLabel, statusLabel } from "@/lib/labels"
import type { LetterKind, LetterStatus, Priority } from "@/lib/types"
import { cn } from "@/lib/utils"

const statusClass: Record<LetterStatus, string> = {
  in_progress: "bg-accent text-accent-foreground",
  done: "bg-[#e5f6ec] text-[#0d7a45]",
  rejected: "bg-(--destructive-surface) text-destructive",
  returned: "bg-(--warning-surface) text-(--warning-foreground)",
}

const priorityClass: Record<Priority, string> = {
  normal: "bg-muted text-foreground",
  urgent: "bg-(--warning-surface) text-(--warning-foreground)",
  immediate: "bg-(--destructive-surface) text-destructive",
}

export function Chip({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold leading-4", className)}>
      {children}
    </span>
  )
}

export function StatusChip({ status }: { status: LetterStatus }) {
  return <Chip className={statusClass[status]}><i aria-hidden="true" className="size-1.5 rounded-full bg-current" />{statusLabel[status]}</Chip>
}

export function PriorityChip({ priority }: { priority: Priority }) {
  return <Chip className={priorityClass[priority]}>{priorityLabel[priority]}</Chip>
}

export function KindChip({ kind, label }: { kind: LetterKind; label?: string }) {
  return <Chip className="bg-white text-foreground ring-1 ring-black/10">{label ?? kindLabel[kind]}</Chip>
}

export function ProgressMeter({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </span>
      <span className="w-8 text-xs tabular-nums text-muted-foreground">{toFa(value)}٪</span>
    </span>
  )
}
