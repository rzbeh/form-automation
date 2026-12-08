"use client"

import {
  Archive, ArrowDownLeft, ArrowLeft, CalendarDays, CheckCheck, ChevronLeft,
  CircleDot, Clock3, FolderOpen, Inbox, ListTodo, MailPlus, ClipboardList, Route,
  type LucideIcon,
} from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { LetterTable } from "@/components/letter-table"
import { PriorityChip } from "@/components/chips"
import { Avatar } from "@/components/person"
import { recordHref } from "@/lib/record-href"
import { formatJalali, formatToman, monthName, TODAY, toFa, weekdayIndex } from "@/lib/dates"
import { actorName, companies } from "@/lib/org"
import { activeStep, hasReachedDesk, isActionable, isOverdue, matchesQuery, onDesk, progressOf, sortByUrgency, waitingAhead } from "@/lib/selectors"
import { useStore } from "@/lib/store"
import type { Letter, RangeKey } from "@/lib/types"

const ranges: { id: RangeKey; label: string }[] = [
  { id: "today", label: "امروز" }, { id: "week", label: "این هفته" }, { id: "month", label: "این ماه" },
]
const weekdays = ["ش", "ی", "د", "س", "چ", "پ", "ج"]
const weekdayNames = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"]

export function DashboardView() {
  const { currentUser: user, letters, search, range, setRange, setCartableTab, ceoDemo, exitCeoDemo } = useStore()
  const personal = letters.filter((letter) => hasReachedDesk(letter, user.id))
  const visible = sortByUrgency(personal.filter((letter) => matchesQuery(letter, search) && onDesk(letter, user.id, range)))
  const pending = visible.filter((letter) => isActionable(letter, user.id))
  const moving = visible.filter((letter) => letter.status === "in_progress" && !isActionable(letter, user.id))
  const archived = visible.filter((letter) => letter.status === "done" || letter.status === "rejected")
  const rest = visible.filter((letter) => !pending.includes(letter) && !archived.includes(letter))
  const ordered = [...pending, ...rest, ...archived]
  const upcoming = waitingAhead(letters, user.id).find((letter) => matchesQuery(letter, search))
  const focus = pending[0] ?? moving[0]
  const decision = user.id === "amirhossein" ? pending.find((letter) => letter.kind === "feed" && letter.amount != null) : undefined
  const queue = personal.filter((letter) => letter.status === "in_progress" && matchesQuery(letter, search))

  return (
    <div className="dashboard">
      <header className="page-heading">
        <div>
          <p className="desk-date"><CalendarDays size={14} />{weekdayNames[weekdayIndex(TODAY)]}، {formatJalali(TODAY)}</p>
          <h1>میز کار</h1>
          <p className="heading-note">{companies[user.companyId].full}<span className="mx-2">/</span>{user.title}</p>
        </div>
        <div className="heading-actions">
          {ceoDemo ? <button className="quiet-link" onClick={exitCeoDemo}>خروج از دموی مدیرعامل</button> :
            <Link className="quiet-link" href="/demo/ceo">دموی مدیرعامل<ArrowLeft size={14} /></Link>}
          <div className="range-switch" role="group" aria-label="بازه نمایش">
            {ranges.map((item) => <button key={item.id} aria-pressed={range === item.id} onClick={() => setRange(item.id)}>{item.label}</button>)}
          </div>

        </div>
      </header>

      <nav className="desk-shortcuts" aria-label="کارهای روزانه">
        <Link href="/letters/new?kind=correspondence"><MailPlus /><span>نامه جدید</span><ChevronLeft /></Link>
        <Link href="/letters/new"><ClipboardList /><span>ارسال فرم</span><ChevronLeft /></Link>
        <Link href="/cartable" onClick={() => setCartableTab("action")}><Inbox /><span>منتظر اقدام من</span><b>{toFa(personal.filter(letter => isActionable(letter, user.id)).length)}</b></Link>
      </nav>

      {decision && <section className="decision-brief" aria-labelledby="decision-title">
        <div>
          <p><Clock3 size={15} />منتظر تصمیم شما</p>
          <h2 id="decision-title">{decision.title}</h2>
          <div className="decision-facts">
            <strong>{formatToman(decision.amount!)}</strong>
            <span>مهلت {formatJalali(decision.deadline, false)}</span>
            {isOverdue(decision) && <strong className="deadline-warning">{decision.deadline.m === TODAY.m && decision.deadline.y === TODAY.y ? `${toFa(TODAY.d - decision.deadline.d)} روز ` : ""}گذشته از مهلت</strong>}
          </div>
        </div>
        <Link className="primary-action" href={recordHref("letters", decision.id)}>بررسی و تصمیم<ArrowLeft size={16} /></Link>
      </section>}

      <div className="dashboard-columns">
        <div className="dashboard-work">
          <dl className="desk-metrics">
            <Metric icon={Inbox} label="نیاز به اقدام من" value={pending.length} tone="sage" />
            <Metric icon={Route} label="در گردش" value={visible.filter((letter) => letter.status === "in_progress").length} tone="blue" />
            <Metric icon={Clock3} label="گذشته از مهلت" value={visible.filter((letter) => isOverdue(letter)).length} tone="clay" />
            <Metric icon={Archive} label="بایگانی شده" value={archived.length} tone="lilac" />
          </dl>

          <section className="surface inbox-panel">
            <header className="panel-heading">
              <div className="section-title"><span className="heading-icon"><Inbox /></span><h2>مکاتبات من</h2></div>
              <Link className="quiet-link" href="/cartable" onClick={() => setCartableTab("action")}>ورود به کارتابل<ArrowLeft size={14} /></Link>
            </header>
            <LetterTable letters={ordered.slice(0, 5)} empty={
              <div className="empty-state"><FolderOpen /><p>{search ? "نامه‌ای با این مشخصات پیدا نشد." : "در این بازه نامه‌ای روی میز شما نیست."}</p>
                {upcoming && !search && <small>«{upcoming.title}» اکنون در مرحلهٔ {activeStep(upcoming)?.title} است.</small>}
              </div>
            } />
            <footer className="table-caption"><span>{toFa(Math.min(ordered.length, 5))} از {toFa(ordered.length)} نامه</span><span><CircleDot size={12} />ابتدا نامه‌های نیازمند اقدام</span></footer>
          </section>

          <details className="board-section">
            <summary className="board-heading"><ListTodo size={19} />میز پیگیری<ChevronLeft size={16} /></summary>
            <div className="desk-board">
              <Lane title="منتظر من" tone="sage" letters={pending} />
              <Lane title="نزد همکاران" tone="blue" letters={moving} />
              <Lane title="بایگانی" tone="lilac" letters={archived} />
            </div>
          </details>
        </div>
        <aside className="dashboard-side">
          <DeadlineCalendar key={user.id} letters={queue} />
          {focus && focus !== decision && <FocusLetter letter={focus} pending={isActionable(focus, user.id)} />}
        </aside>
      </div>
    </div>
  )
}

function Metric({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: number; tone: string }) {
  return <div className={`metric tone-${tone}`}><dt><span className="metric-icon"><Icon size={17} /></span>{label}</dt><dd>{toFa(value)}</dd></div>
}

function DeadlineCalendar({ letters }: { letters: Letter[] }) {
  const [selected, setSelected] = useState(TODAY.d)
  const monthLetters = letters.filter((letter) => letter.deadline.y === TODAY.y && letter.deadline.m === TODAY.m)
  const due = monthLetters.filter((letter) => letter.deadline.d === selected)
  return <section className="surface calendar-panel">
    <header className="panel-heading"><div className="section-title"><span className="heading-icon"><CalendarDays /></span><h2>تقویم مهلت‌ها</h2></div>
      <button className="subtle-button" onClick={() => setSelected(TODAY.d)}>امروز</button></header>
    <div className="calendar-body">
      <div className="calendar-month"><strong>{monthName(TODAY.m)} {toFa(TODAY.y)}</strong><span><i />دارای مهلت</span></div>
      <div className="month-grid">
        {weekdays.map((name, index) => <span className="weekday" key={name} aria-label={weekdayNames[index]}>{name}</span>)}
        {Array.from({ length: weekdayIndex({ ...TODAY, d: 1 }) }, (_, i) => <span key={`blank-${i}`} />)}
        {Array.from({ length: 30 }, (_, i) => {
          const d = i + 1
          const marked = monthLetters.some((letter) => letter.deadline.d === d)
          return <button key={d} aria-pressed={selected === d} aria-current={TODAY.d === d ? "date" : undefined}
            aria-label={`${toFa(d)} ${monthName(TODAY.m)}${marked ? "، دارای مهلت" : ""}`} onClick={() => setSelected(d)}>
            {toFa(d)}{marked && <i />}</button>
        })}
      </div>
      <div className="daily-agenda" aria-live="polite">
        <strong>{toFa(selected)} {monthName(TODAY.m)}</strong>
        {due.length ? due.map((letter) => <Link key={letter.id} href={recordHref("letters", letter.id)}>{letter.title}<ChevronLeft size={13} /></Link>)
          : <span>برای این روز مهلتی ثبت نشده است.</span>}
      </div>
    </div>
  </section>
}

function FocusLetter({ letter, pending }: { letter: Letter; pending: boolean }) {
  const step = activeStep(letter)
  const percent = progressOf(letter)
  return <section className="focus-letter">
    <div className="focus-heading"><span><ArrowDownLeft size={16} />{pending ? "اقدام بعدی شما" : "در حال پیگیری"}</span><PriorityChip priority={letter.priority} /></div>
    <h2>{letter.title}</h2>
    <p>{letter.status === "returned" ? "اصلاح و ارسال دوباره" : step?.title}</p>
    <div className="focus-progress"><span>پیشرفت گردش نامه</span><b>{toFa(percent)}٪</b></div>
    <div className="focus-track"><i style={{ width: `${percent}%` }} /></div>
    <Link href={recordHref("letters", letter.id)}>{pending ? "بررسی درخواست" : "مشاهده نامه"}<ArrowLeft size={15} /></Link>
  </section>
}

function Lane({ title, tone, letters }: { title: string; tone: string; letters: Letter[] }) {
  return <section className={`desk-lane tone-${tone}`}>
    <header><i /><h3>{title}</h3><span>{toFa(letters.length)}</span></header>
    {letters.length ? letters.slice(0, 3).map((letter) => (
      <Link key={letter.id} className="lane-letter" href={recordHref("letters", letter.id)}>
        <small><bdi>{letter.code}</bdi><ArrowDownLeft size={13} /></small>
        <strong>{letter.title}</strong>
        <span><Avatar userId={letter.requesterId} size="sm" />{actorName(letter.requesterId)}</span>
      </Link>
    )) : <div className="lane-empty"><CheckCheck size={16} />نامه‌ای در این بخش نیست.</div>}
  </section>
}
