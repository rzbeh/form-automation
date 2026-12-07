import type { ReactNode } from "react"
import { toFa } from "@/lib/dates"
import { kindLabel, priorityLabel, statusLabel } from "@/lib/labels"
import type { LetterKind, LetterStatus, Priority } from "@/lib/types"
import { cn } from "@/lib/utils"

const statusClass: Record<LetterStatus, string> = {
  in_progress: "bg-[#e7eefc] text-[#1e4e9c]",
  done: "bg-[#e5f6ec] text-[#0d7a45]",
  rejected: "bg-[#fde8e8] text-[#b42318]",
  returned: "bg-[#f8f1dc] text-[#8a6410]",
}

const priorityClass: Record<Priority, string> = {
  normal: "bg-[#f2f2f4] text-[#3f3f46]",
  urgent: "bg-[#f8efe4] text-[#8a5a12]",
  immediate: "bg-[#fde8f0] text-[#9d174d]",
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
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-black/10">
        <span className="block h-full rounded-full bg-black" style={{ width: `${value}%` }} />
      </span>
      <span className="w-8 text-xs tabular-nums text-muted-foreground">{toFa(value)}٪</span>
    </span>
  )
}
