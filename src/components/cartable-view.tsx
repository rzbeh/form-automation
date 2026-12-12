"use client"

import { ArrowRight, Bird, Building2, CalendarDays, Egg, Factory, FilePenLine, Files, FolderOpen, Landmark, Search, Wheat } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { BrandMark } from "@/components/brand-mark"
import { Input } from "@/components/ui/input"
import { ChoiceSelect } from "@/components/ui/form-choice"
import { formatJalali, tehranDate, toFa } from "@/lib/dates"
import { kindLabel, statusLabel } from "@/lib/labels"
import { portfoliosFor, portfolioHref } from "@/lib/portfolios"
import { recordHref } from "@/lib/record-href"
import { activeStep, isActionable, matchesQuery, sortByUrgency, tabLetters } from "@/lib/selectors"
import { useStore } from "@/lib/store"
import type { CartableTab, Letter, LetterKind } from "@/lib/types"

const tabs: { id: CartableTab; label: string }[] = [
  { id: "all", label: "همهٔ نامه‌ها" }, { id: "action", label: "نوبت امضای من" }, { id: "waiting", label: "در انتظار امضای قبلی" },
  { id: "sent", label: "ارسالی‌های من" }, { id: "archive", label: "بایگانی" },
]

const emblems: Record<string, typeof Wheat> = { holding: Landmark, farm: Bird, feed: Wheat, hatchery: Egg, slaughter: Factory }

export function CartableView() {
  const { directory, letters, currentUser, setSearch, setCartableTab } = useStore()
  const folders = portfoliosFor(letters, currentUser, directory)
  return <div className="portfolio-desk">
    <header className="portfolio-heading">
      <h1>کارتابل‌های من</h1>
      <span><CalendarDays size={17}/>{formatJalali(tehranDate(new Date()))}</span>
    </header>
    <ul className="portfolio-shelf">
      {folders.map(({ company, letters, own }) => {
        const Emblem = emblems[company.id] ?? Building2
        const pending = tabLetters(letters, currentUser.id, "action").length
        return <li key={company.id}>
          <Link className="folio" data-company={company.id} href={portfolioHref(company.id)}
            onClick={() => { setSearch(""); setCartableTab("all") }}>
            <span className="folio-tab">{toFa(letters.length)} نامه</span>
            <span className="folio-pages" aria-hidden="true"/>
            <span className="folio-cover leather">
              <span className="folio-hinge" aria-hidden="true" />
              <span className="folio-corners" aria-hidden="true" />
              <span className="folio-crest"><Emblem strokeWidth={1.5} /></span>
              <span className="folio-label">
                <small>{own ? "همهٔ نامه‌های من" : "مکاتبات با"}</small>
                <strong>{company.name}</strong>
              </span>
              {pending > 0 && <span className="folio-flag">{toFa(pending)} برای اقدام</span>}
            </span>
          </Link>
        </li>
      })}
    </ul>
  </div>
}

export function OpenPortfolio({ companyId }: { companyId: string }) {
  const { directory, letters, currentUser, cartableTab, search, setSearch, setCartableTab } = useStore()
  const [kind, setKind] = useState<LetterKind | "all">("all")
  const folder = portfoliosFor(letters, currentUser, directory).find(({ company }) => company.id === companyId)
  if (!folder) return <div className="empty-state"><h1>کارتابل در دسترس نیست</h1><Link href="/">بازگشت به کارتابل‌ها</Link></div>
  const sections = tabs.map((tab) => ({ ...tab, letters: tabLetters(folder.letters, currentUser.id, tab.id) }))
  const current = sections.find((item) => item.id === cartableTab) ?? sections[0]
  const sheets = sortByUrgency(current.letters.filter((letter) =>
    (kind === "all" || letter.kind === kind) && matchesQuery(letter, search, directory)
  ))
  const filtered = kind !== "all" || Boolean(search)
  return <div className="open-portfolio" data-company={companyId}>
    <header className="portfolio-toolbar">
      <div>
        <Link href="/" className="desk-back"><ArrowRight size={16}/>کارتابل‌ها</Link>
        <h1>کارتابل {folder.company.name}</h1>
      </div>
      <div className="portfolio-actions">
        <Link href="/forms"><Files size={17} />ثبت فرم</Link>
        <Link href={{ pathname: "/letters/new", query: { kind: "correspondence", desk: companyId } }}><FilePenLine size={18}/>نامهٔ جدید</Link>
      </div>
    </header>
    <section className="folio-open leather">
      <div className="index-tabs" role="group" aria-label="پوشه نامه‌ها">{sections.map((tab) => (
        <button key={tab.id} aria-pressed={tab.id === current.id} onClick={() => setCartableTab(tab.id)}>{tab.label}<span>{toFa(tab.letters.length)}</span></button>
      ))}</div>
      <div className="folio-lining">
        <div className="sheet-search">
          <label><Search size={17} /><Input type="search" aria-label="جستجوی نامه‌ها" placeholder="جستجوی موضوع یا شماره نامه" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          <ChoiceSelect id="letter-kind" aria-label="نوع نامه" value={kind} onChange={(value) => setKind(value as LetterKind | "all")}
            items={[{ value: "all", label: "همه انواع نامه" }, ...Object.entries(kindLabel).map(([value, label]) => ({ value, label }))]} />
        </div>
        {sheets.length ? <ul className="letter-sheets">
          {sheets.map((letter) => <li key={letter.id}><LetterSheet letter={letter} desk={companyId}/></li>)}
        </ul> : <div className="empty-state"><FolderOpen /><p>{filtered ? "نامه‌ای با این فیلترها پیدا نشد." : `پوشه «${current.label}» خالی است.`}</p>
          {filtered && <button className="quiet-link" onClick={() => { setSearch(""); setKind("all") }}>پاک کردن فیلترها</button>}</div>}
      </div>
    </section>
  </div>
}

function LetterSheet({ letter, desk }: { letter: Letter; desk: string }) {
  const { currentUser, directory } = useStore()
  const acting = isActionable(letter, currentUser.id)
  const step = activeStep(letter)
  const turn = step?.assigneeIds.map(directory.actorName).join("، ")
  const stamp = letter.status !== "in_progress" ? statusLabel[letter.status] :
    acting ? (step?.mode === "acknowledge" ? "برای رؤیت" : "برای امضای شما") : "در گردش"
  return <Link className="mini-letter" href={{ pathname: recordHref("letters", letter.id), query: { desk } }}>
    <div className="mini-head">
      <BrandMark compact />
      <span>{directory.companies[letter.companyId].name}</span>
      <small><bdi>{toFa(letter.code)}</bdi><br/>{formatJalali(letter.createdAt)}</small>
    </div>
    <h2>{letter.title}</h2>
    <p>{toFa(letter.body)}</p>
    <footer>
      <div><strong>{directory.actorName(letter.requesterId)}</strong>
        {!acting && turn && letter.status === "in_progress" && <small>نوبت {turn}</small>}
      </div>
      <span className="ink-stamp" data-state={acting ? "action" : letter.status}>{stamp}</span>
    </footer>
  </Link>
}
