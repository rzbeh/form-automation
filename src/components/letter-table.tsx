"use client"

import { BriefcaseBusiness, CalendarDays, ChevronLeft, FileText, MailOpen, Megaphone, Syringe, Wheat, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { ReactNode } from "react"
import { StatusChip } from "@/components/chips"
import { recordHref } from "@/lib/record-href"
import { formatJalali, toFa } from "@/lib/dates"
import { useStore } from "@/lib/store"
import { activeStep, isActionable } from "@/lib/selectors"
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
  const { currentUser, directory } = useStore()
  if (!letters.length) return <>{empty}</>
  return <div className="letter-list">
    <table className="letter-table">
      <thead><tr><th>شماره نامه</th><th>موضوع نامه</th><th>وضعیت</th><th>نوبت فعلی</th><th>تاریخ</th><th><span className="sr-only">مشاهده نامه</span></th></tr></thead>
      <tbody>{letters.map((letter) => (
        <tr key={letter.id} onClick={(event) => { if (!(event.target as Element).closest("a")) router.push(recordHref("letters", letter.id)) }}>
          <td><bdi className="registry-number">{toFa(letter.code)}</bdi></td>
          <td><Link href={recordHref("letters", letter.id)}><Subject letter={letter} /></Link></td>
          <td><StatusChip status={letter.status} /></td>
          <td>{isActionable(letter, currentUser.id) ? <strong className="text-primary">شما</strong> : activeStep(letter)?.assigneeIds.map(directory.actorName).join("، ") ?? "—"}</td>
          <td><span className="due-date"><CalendarDays size={13} />{formatJalali(letter.createdAt, false)}</span></td>
          <td><ChevronLeft size={15} /></td>
        </tr>
      ))}</tbody>
    </table>
    <ul className="mobile-letters">{letters.map((letter) => (
      <li key={letter.id}><Link href={recordHref("letters", letter.id)}>
        <Subject letter={letter} /><span className="mobile-letter-meta"><StatusChip status={letter.status} /><bdi className="registry-number">{toFa(letter.code)}</bdi><span className="due-date">{formatJalali(letter.createdAt, false)}</span></span>
      </Link></li>
    ))}</ul>
  </div>
}
