"use client"

import { Filter, FolderOpen, Inbox, Plus } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { LetterTable } from "@/components/letter-table"
import { toFa } from "@/lib/dates"
import { kindLabel } from "@/lib/labels"
import { companies } from "@/lib/org"
import { matchesQuery, sortByUrgency, tabLetters } from "@/lib/selectors"
import { useStore } from "@/lib/store"
import type { CartableTab, LetterKind } from "@/lib/types"

const tabs: { id: CartableTab; label: string }[] = [
  { id: "action", label: "نیاز به اقدام" }, { id: "cc", label: "رونوشت" },
  { id: "sent", label: "ارسالی‌های من" }, { id: "archive", label: "بایگانی" },
]

export function CartableView() {
  const { letters, currentUser, cartableTab, search, setSearch, setCartableTab } = useStore()
  const [kind, setKind] = useState<LetterKind | "all">("all")
  const sections = tabs.map((tab) => ({ ...tab, letters: tabLetters(letters, currentUser.id, tab.id) }))
  const current = sections.find((item) => item.id === cartableTab)!
  const rows = sortByUrgency(current.letters.filter((letter) =>
    (kind === "all" || letter.kind === kind) && matchesQuery(letter, search)
  ))
  const filtered = kind !== "all" || Boolean(search)
  return <div>
    <header className="page-heading">
      <div><p className="desk-date"><Inbox size={15}/>{companies[currentUser.companyId].name}</p>
        <h1>کارتابل</h1><p className="heading-note">{currentUser.name} · {currentUser.title}</p></div>
      <Link href="/letters/new?kind=correspondence" className="primary-action"><Plus size={16}/>نامه جدید</Link>
    </header>
    <section className="surface">
      <header className="inbox-tools">
        <div className="inbox-tabs" role="group" aria-label="پوشه نامه‌ها">{sections.map((tab) => (
          <button key={tab.id} aria-pressed={tab.id === cartableTab} onClick={() => setCartableTab(tab.id)}>{tab.label}<span>{toFa(tab.letters.length)}</span></button>
        ))}</div>
        <label className="type-filter"><Filter size={14}/><select aria-label="نوع نامه" value={kind} onChange={(event) => setKind(event.target.value as LetterKind | "all")}>
          <option value="all">همه انواع نامه</option>{Object.entries(kindLabel).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
      </header>
      <LetterTable letters={rows} empty={<div className="empty-state"><FolderOpen /><p>{filtered ? "نامه‌ای با این فیلترها پیدا نشد." : `پوشه «${current.label}» خالی است.`}</p>
        {filtered && <button className="quiet-link" onClick={() => { setSearch(""); setKind("all") }}>پاک کردن فیلترها</button>}</div>} />
      <footer className="table-caption"><span>{toFa(rows.length)} نامه</span><span>مرتب‌شده بر اساس مهلت</span></footer>
    </section>
  </div>
}
