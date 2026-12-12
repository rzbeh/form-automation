"use client"

import { FileText, FolderOpen, Inbox, Plus, Search } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { LetterTable } from "@/components/letter-table"
import { Input } from "@/components/ui/input"
import { ChoiceSelect } from "@/components/ui/form-choice"
import { toFa } from "@/lib/dates"
import { kindLabel } from "@/lib/labels"
import { matchesQuery, sortByUrgency, tabLetters } from "@/lib/selectors"
import { useStore } from "@/lib/store"
import type { CartableTab, LetterKind } from "@/lib/types"

const tabs: { id: CartableTab; label: string }[] = [
  { id: "all", label: "همهٔ نامه‌ها" }, { id: "action", label: "نوبت امضای من" }, { id: "waiting", label: "در انتظار امضای قبلی" },
  { id: "sent", label: "ارسالی‌های من" }, { id: "archive", label: "بایگانی" },
]

export function CartableView() {
  const { directory, letters, currentUser, cartableTab, search, setSearch, setCartableTab } = useStore()
  const [kind, setKind] = useState<LetterKind | "all">("all")
  const sections = tabs.map((tab) => ({ ...tab, letters: tabLetters(letters, currentUser.id, tab.id) }))
  const current = sections.find((item) => item.id === cartableTab)!
  const rows = sortByUrgency(current.letters.filter((letter) =>
    (kind === "all" || letter.kind === kind) && matchesQuery(letter, search, directory)
  ))
  const filtered = kind !== "all" || Boolean(search)
  return <div className="registry-desk">
    <header className="registry-desk-head">
      <div><p className="desk-date"><Inbox size={15}/>{directory.companies[currentUser.companyId].name}</p>
        <h1>کارتابل {directory.companies[currentUser.companyId].name}</h1><p className="heading-note">{currentUser.name} · {currentUser.title}</p></div>
      <div className="registry-actions"><Link href="/forms" className="registry-secondary"><FileText size={17} />ثبت فرم</Link>
      <Link href="/letters/new?kind=correspondence" className="primary-action"><Plus size={17}/>نامهٔ جدید</Link></div>
    </header>
    <section className="surface">
      <header className="inbox-tools">
        <div className="inbox-tabs" role="group" aria-label="پوشه نامه‌ها">{sections.map((tab) => (
          <button key={tab.id} aria-pressed={tab.id === cartableTab} onClick={() => setCartableTab(tab.id)}>{tab.label}<span>{toFa(tab.letters.length)}</span></button>
        ))}</div>
        <div className="registry-filters">
          <div><Search size={17} /><Input aria-label="جستجوی نامه‌ها" placeholder="جستجوی موضوع یا شماره نامه" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
          <ChoiceSelect id="letter-kind" aria-label="نوع نامه" value={kind} onChange={(value) => setKind(value as LetterKind | "all")}
            items={[{ value: "all", label: "همه انواع نامه" }, ...Object.entries(kindLabel).map(([value, label]) => ({ value, label }))]} />
        </div>
      </header>
      <LetterTable letters={rows} empty={<div className="empty-state"><FolderOpen /><p>{filtered ? "نامه‌ای با این فیلترها پیدا نشد." : `پوشه «${current.label}» خالی است.`}</p>
        {filtered && <button className="quiet-link" onClick={() => { setSearch(""); setKind("all") }}>پاک کردن فیلترها</button>}</div>} />
      <footer className="table-caption"><span>{toFa(rows.length)} نامه</span><span>مرتب‌شده بر اساس مهلت</span></footer>
    </section>
  </div>
}
