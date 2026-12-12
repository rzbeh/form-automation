"use client"

import { ArrowLeft, ArrowRight, CalendarDays, Clock3, FilePenLine, Files, FolderOpen, LayoutGrid, Mail, Rows3, Search } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { BrandMark } from "@/components/brand-mark"
import { CompanyFolder, MailArt } from "@/components/desk-art"
import { FolderTabs, folderTabs, useOpenDesk } from "@/components/desk-folders"
import { Input } from "@/components/ui/input"
import { ChoiceSelect } from "@/components/ui/form-choice"
import { compareJalali, formatJalali, tehranDate, toFa } from "@/lib/dates"
import { kindLabel, statusLabel } from "@/lib/labels"
import { portfoliosFor, portfolioHref } from "@/lib/portfolios"
import { recordHref } from "@/lib/record-href"
import { activeStep, isActionable, matchesQuery, normalizeQuery, sortByUrgency, tabLetters } from "@/lib/selectors"
import { useStore } from "@/lib/store"
import type { CartableTab, Letter, LetterKind } from "@/lib/types"

type Portfolio = ReturnType<typeof portfoliosFor>[number]

export function CartableView() {
  const { directory, letters, currentUser } = useStore()
  const [home, ...partners] = portfoliosFor(letters, currentUser, directory)
  const [query, setQuery] = useState("")
  const [compact, setCompact] = useState(false)
  const openDesk = useOpenDesk()
  const visible = partners.filter(({ company }) =>
    normalizeQuery(company.name + " " + company.full).includes(normalizeQuery(query))
  )
  const now = new Date()
  const weekday = new Intl.DateTimeFormat("fa-IR", { weekday: "long", timeZone: "Asia/Tehran" }).format(now)
  const href = portfolioHref(home.company.id)
  return <div className="portfolio-desk">
    <header className="portfolio-heading">
      <div>
        <h1>کارتابل‌های من</h1>
        <time><CalendarDays size={15}/>{weekday}، {formatJalali(tehranDate(now))}</time>
      </div>
      <div className="portfolio-actions">
        <Link href="/forms"><Files size={17}/>ثبت فرم</Link>
        <Link className="inline-compose" href={{ pathname: "/letters/new", query: { kind: "correspondence", desk: home.company.id } }}><FilePenLine size={17}/>نامهٔ جدید</Link>
      </div>
    </header>
    <section className="desk-overview" aria-label="کارتابل اصلی">
      <Link className="folio home-folio" href={href} data-company={home.company.id} onClick={() => openDesk()}>
        <MailArt/>
        <span className="home-identity">
          <small>کارتابل اصلی</small>
          <strong>{home.company.name}</strong>
          <span><Mail size={16}/>{toFa(home.letters.length)} نامه</span>
        </span>
        <span className="home-entry">ورود به کارتابل<ArrowLeft size={16}/></span>
      </Link>
      <div className="desk-counts">
        {folderTabs.slice(1).map(({ id, label, icon: Icon }) => <Link key={id} href={href}
          data-tab={id} onClick={() => openDesk(id)} aria-label={label + " در کارتابل اصلی"}>
          <span className="count-icon"><Icon size={20}/></span>
          <span><strong>{toFa(tabLetters(home.letters, currentUser.id, id).length)}</strong><small>{label}</small></span>
        </Link>)}
      </div>
    </section>
    {partners.length > 0 && <section className="company-files" aria-labelledby="partners-title">
      <header className="partner-heading">
        <h2 id="partners-title">مکاتبات بین‌شرکتی</h2>
        <label className="desk-search-field">
          <Search size={17}/>
          <Input type="search" aria-label="جستجوی شرکت" placeholder="جستجوی شرکت" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <div className="view-switch" role="group" aria-label="نحوه نمایش کارتابل‌ها">
          <button aria-label="نمای شبکه‌ای" title="نمای شبکه‌ای" aria-pressed={!compact} onClick={() => setCompact(false)}><LayoutGrid size={17}/></button>
          <button aria-label="نمای فشرده" title="نمای فشرده" aria-pressed={compact} onClick={() => setCompact(true)}><Rows3 size={17}/></button>
        </div>
      </header>
      {visible.length ? <ul className="portfolio-shelf" data-compact={compact}>
        {visible.map((folder) => <li key={folder.company.id}><CompanyPortfolio folder={folder} /></li>)}
      </ul> : <div className="empty-state">
        <p>شرکتی پیدا نشد.</p>
        <button className="quiet-link" onClick={() => setQuery("")}>پاک کردن جستجو</button>
      </div>}
    </section>}
  </div>
}

function CompanyPortfolio({ folder }: { folder: Portfolio }) {
  const { company, letters } = folder
  const { currentUser } = useStore()
  const openDesk = useOpenDesk()
  const pending = tabLetters(letters, currentUser.id, "action").length
  const last = letters.reduce<Letter | undefined>((latest, item) =>
    !latest || compareJalali(item.createdAt, latest.createdAt) > 0 ? item : latest, undefined)
  return <Link className="folio partner-folio" data-company={company.id} href={portfolioHref(company.id)} onClick={() => openDesk()}>
    <CompanyFolder company={company.id}/>
    {pending > 0 && <span className="folio-flag"><Clock3 size={14}/>{toFa(pending)} اقدام</span>}
    <span className="folio-label">
      <strong>{company.name}</strong>
      <small>{last && `آخرین مکاتبه · ${formatJalali(last.createdAt)}`}</small>
    </span>
    <span className="folio-summary"><Mail size={15}/>{toFa(letters.length)} نامه<ArrowLeft size={16}/></span>
  </Link>
}

export function OpenPortfolio({ companyId }: { companyId: string }) {
  const { directory, letters, currentUser, cartableTab, search, setSearch, setCartableTab } = useStore()
  const [kind, setKind] = useState<LetterKind | "all">("all")
  const folder = portfoliosFor(letters, currentUser, directory).find(({ company }) => company.id === companyId)
  if (!folder) return <div className="empty-state"><h1>کارتابل در دسترس نیست</h1><Link href="/">بازگشت به کارتابل‌ها</Link></div>
  const sections = folderTabs.map((tab) => ({ ...tab, letters: tabLetters(folder.letters, currentUser.id, tab.id) }))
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
        <Link className="inline-compose" href={{ pathname: "/letters/new", query: { kind: "correspondence", desk: companyId } }}><FilePenLine size={18}/>نامهٔ جدید</Link>
      </div>
    </header>
    <section className="folio-open">
      <FolderTabs letters={folder.letters} />
      <div className="folio-lining">
        <div className="sheet-search">
          <h2>{current.label}<span>{toFa(sheets.length)}</span></h2>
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
