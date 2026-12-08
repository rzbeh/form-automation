"use client"

import { BriefcaseBusiness, CalendarDays, ChevronLeft, FileText, MailOpen, Megaphone, Syringe, Wheat, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { ReactNode } from "react"
import { PriorityChip, ProgressMeter, StatusChip } from "@/components/chips"
import { recordHref } from "@/lib/record-href"
import { formatJalali } from "@/lib/dates"
import { useStore } from "@/lib/store"
import { isOverdue, progressOf } from "@/lib/selectors"
import type { Letter, LetterKind } from "@/lib/types"

const symbols: Record<LetterKind, { icon: LucideIcon; tone: string }> = {
  leave: { icon: BriefcaseBusiness, tone: "sage" },
  feed: { icon: Wheat, tone: "gold" },
  vaccine: { icon: Syringe, tone: "neutral" },
  incoming: { icon: MailOpen, tone: "teal" },
  directive: { icon: Megaphone, tone: "gold" },
  correspondence: { icon: MailOpen, tone: "sage" },
  custom: { icon: FileText, tone: "teal" },
}

function Subject({ letter }: { letter: Letter }) {
  const { actorName, companies } = useStore().directory
  const { icon: Icon, tone } = symbols[letter.kind]
  return <span className="letter-subject">
    <span className={`letter-symbol tone-${tone}`}><Icon size={16} /></span>
    <span><strong>{letter.title}</strong><small>{companies[letter.companyId].name} · {actorName(letter.requesterId)}</small></span>
  </span>
}

export function LetterTable({ letters, empty }: { letters: Letter[]; empty: ReactNode }) {
  const router = useRouter()
  if (!letters.length) return <>{empty}</>
  return <div className="letter-list">
    <table className="letter-table">
      <thead><tr><th>موضوع نامه</th><th>وضعیت</th><th>پیشرفت</th><th>اولویت</th><th>مهلت</th><th><span className="sr-only">مشاهده نامه</span></th></tr></thead>
      <tbody>{letters.map((letter) => (
        <tr key={letter.id} onClick={(event) => { if (!(event.target as Element).closest("a")) router.push(recordHref("letters", letter.id)) }}>
          <td><Link href={recordHref("letters", letter.id)}><Subject letter={letter} /></Link></td>
          <td><StatusChip status={letter.status} /></td>
          <td><ProgressMeter value={progressOf(letter)} /></td>
          <td><PriorityChip priority={letter.priority} /></td>
          <td><span className={isOverdue(letter) ? "due-date overdue" : "due-date"}><CalendarDays size={13} />{formatJalali(letter.deadline, false)}</span>{isOverdue(letter) && <small className="overdue">عقب‌افتاده</small>}</td>
          <td><ChevronLeft size={15} /></td>
        </tr>
      ))}</tbody>
    </table>
    <ul className="mobile-letters">{letters.map((letter) => (
      <li key={letter.id}><Link href={recordHref("letters", letter.id)}>
        <Subject letter={letter} /><span className="mobile-letter-meta"><StatusChip status={letter.status} /><PriorityChip priority={letter.priority} />
          <span className={isOverdue(letter) ? "due-date overdue" : "due-date"}>{isOverdue(letter) ? "عقب‌افتاده · " : ""}{formatJalali(letter.deadline, false)}</span></span>
      </Link></li>
    ))}</ul>
  </div>
}
