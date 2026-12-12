"use client"

import { ArrowLeft, ArrowRight, CalendarDays, Clock3, FilePenLine, Files, FolderOpen, Mail, Search } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { BrandMark } from "@/components/brand-mark"
import { Input } from "@/components/ui/input"
import { ChoiceSelect } from "@/components/ui/form-choice"
import { compareJalali, formatJalali, tehranDate, toFa } from "@/lib/dates"
import { kindLabel, statusLabel } from "@/lib/labels"
import { portfoliosFor, portfolioHref } from "@/lib/portfolios"
import { recordHref } from "@/lib/record-href"
import { activeStep, isActionable, matchesQuery, normalizeQuery, sortByUrgency, tabLetters } from "@/lib/selectors"
import { useStore } from "@/lib/store"
import type { CartableTab, Letter, LetterKind } from "@/lib/types"

const tabs: { id: CartableTab; label: string }[] = [
  { id: "all", label: "همهٔ نامه‌ها" }, { id: "action", label: "نوبت امضای من" }, { id: "waiting", label: "در انتظار امضای قبلی" },
  { id: "sent", label: "ارسالی‌های من" }, { id: "archive", label: "بایگانی" },
]

type Portfolio = ReturnType<typeof portfoliosFor>[number]

export function CartableView() {
  const { directory, letters, currentUser } = useStore()
  const [home, ...partners] = portfoliosFor(letters, currentUser, directory)
  const [query, setQuery] = useState("")
  const visible = partners.filter(({ company }) =>
    normalizeQuery(company.name + " " + company.full).includes(normalizeQuery(query))
  )
  const now = new Date()
  const weekday = new Intl.DateTimeFormat("fa-IR", { weekday: "long", timeZone: "Asia/Tehran" }).format(now)
  return <div className="portfolio-desk">
    <header className="portfolio-heading">
      <h1>کارتابل‌های من</h1>
      <span><CalendarDays size={17}/>{weekday}، {formatJalali(tehranDate(now))}</span>
    </header>
    <CompanyPortfolio folder={home} />
    {partners.length > 0 && <section aria-labelledby="partners-title">
      <header className="partner-heading">
        <h2 id="partners-title">مکاتبات بین‌شرکتی</h2>
        <label className="desk-search-field">
          <Search size={17}/>
          <Input type="search" aria-label="جستجوی شرکت" placeholder="جستجوی شرکت" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
      </header>
      {visible.length ? <ul className="portfolio-shelf">
        {visible.map((folder) => <li key={folder.company.id}><CompanyPortfolio folder={folder} /></li>)}
      </ul> : <div className="empty-state">
        <p>شرکتی پیدا نشد.</p>
        <button className="quiet-link" onClick={() => setQuery("")}>پاک کردن جستجو</button>
      </div>}
    </section>}
  </div>
}

function CompanyPortfolio({ folder }: { folder: Portfolio }) {
  const { company, letters, own } = folder
  const { currentUser, setSearch, setCartableTab } = useStore()
  const pending = tabLetters(letters, currentUser.id, "action").length
  const last = letters.reduce<Letter | undefined>((latest, item) =>
    !latest || compareJalali(item.createdAt, latest.createdAt) > 0 ? item : latest, undefined)
  return <Link className="folio" data-company={company.id} data-own={own} href={portfolioHref(company.id)}
    onClick={() => { setSearch(""); setCartableTab("all") }}>
    <span className="folio-label">
      <FolderMark />
      <span>
        {own && <small>کارتابل اصلی</small>}
        <strong>{company.name}</strong>
        <small>{own ? "همهٔ نامه‌های من" : last && `آخرین مکاتبه · ${formatJalali(last.createdAt)}`}</small>
      </span>
    </span>
    <span className="folio-summary">
      <span><Mail size={17}/>{toFa(letters.length)} نامه</span>
      {pending > 0 && <span className="folio-flag"><Clock3 size={15}/>{toFa(pending)} نیازمند اقدام</span>}
    </span>
    <span className="folio-entry">{own ? "ورود به کارتابل" : "مشاهده نامه‌ها"}<ArrowLeft size={16}/></span>
  </Link>
}

function FolderMark() {
  return <svg className="folder-mark" viewBox="0 0 86 72" aria-hidden="true" fill="none">
    <path d="M5 17a5 5 0 0 1 5-5h32l7-7h20a5 5 0 0 1 5 5v51H5Z" fill="currentColor"/>
    <rect x="12" y="16" width="55" height="38" rx="2" fill="#dae6ec"/>
    <rect x="15" y="20" width="55" height="38" rx="2" fill="white" stroke="#c6d6df"/>
    <path d="M22 26h24m4 0h12M22 31h40" stroke="#afc3d0" strokeWidth="1.5"/>
    <path d="M5 66V34h34l7-6h33a3 3 0 0 1 3 3l-6 31q-.7 4-5 4Z" fill="currentColor"/>
    <path d="M5 66 11 38q.6-4 5-4h23l7-6h33a3 3 0 0 1 3 3l-6 31q-.7 4-5 4Z" fill="white" opacity=".15"/>
    <path d="M55 43h16m-17 5h12" stroke="white" strokeOpacity=".86" strokeWidth="2"/>
  </svg>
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
    <section className="folio-open">
      <div className="index-tabs" role="group" aria-label="پوشه نامه‌ها">{sections.map((tab) => (
        <button key={tab.id} aria-pressed={tab.id === current.id} onClick={() => setCartableTab(tab.id)}>{tab.label}<span>{toFa(tab.letters.length)}</span></button>
      ))}</div>
      <div className="folio-lining">
        <div className="sheet-search">
          <div className="folder-choice">
            <ChoiceSelect id="folder-choice" aria-label="پوشه نامه‌ها" value={current.id}
              onChange={(value) => setCartableTab(value as CartableTab)}
              items={sections.map((tab) => ({ value: tab.id, label: `${tab.label} (${toFa(tab.letters.length)})` }))} />
          </div>
          <label className="desk-search-field"><Search size={17} /><Input type="search" aria-label="جستجوی نامه‌ها" placeholder="جستجوی موضوع یا شماره نامه" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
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
      <span className="sheet-status" data-state={acting ? "action" : letter.status}>{stamp}</span>
    </footer>
  </Link>
}
