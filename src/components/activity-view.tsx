"use client"

import { ArrowLeft, Check, ClipboardList, FilePenLine, History, Info, MessageSquare, RotateCcw, Search, Send, UserRound, X } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useState } from "react"
import { OfficeHeading } from "@/components/office-heading"
import { ChoiceSelect } from "@/components/ui/form-choice"
import { Input } from "@/components/ui/input"
import { recordHref } from "@/lib/record-href"
import { actionText, activityMatches, canSeeActivity, letterDestination, type Activity } from "@/lib/activity"
import { formatJalali, toFa } from "@/lib/dates"
import { canEditForm } from "@/lib/forms"
import { useStore } from "@/lib/store"

const subjectNames = { letter: "نامه", form: "فرم", profile: "پروفایل" }
const sections = { all: "همه فعالیت‌ها", letter: "نامه‌ها", form: "فرم‌ها", profile: "پروفایل‌ها" } as const
const actionNames: Record<Activity["action"], string> = {
  register: "ثبت نامه", approve: "تأیید", reject: "رد درخواست", return: "برگشت برای اصلاح", acknowledge: "اعلام رؤیت",
  note: "یادداشت", resubmit: "ارسال مجدد", history: "سابقه نامه", respond: "ثبت پاسخ", draft: "ساخت پیش‌نویس", edit: "ویرایش پیش‌نویس",
  publish: "انتشار فرم", republish: "انتشار نسخه جدید", remove: "حذف فرم", discard: "حذف پیش‌نویس", photo: "تغییر عکس", removePhoto: "حذف عکس",
}

export function ActivityView() {
  const { directory, currentUser, hydrated } = useStore()
  const params = useSearchParams()
  if (!hydrated) return <p role="status">در حال آماده‌سازی گزارش…</p>
  if (!canSeeActivity(currentUser, currentUser.companyId, directory)) return <section className="surface empty-state">
    <History /><h1>گزارش فعالیت‌ها ویژه مدیران است</h1>
    <Link className="quiet-link" href="/">بازگشت به میز کار</Link>
  </section>
  return <ManagerActivity key={currentUser.id} subject={params.get("subject")} id={params.get("id")} />
}

function ManagerActivity({ subject, id }: { subject: string | null; id: string | null }) {
  const { directory, currentUser, activity } = useStore()
  const [section, setSection] = useState<keyof typeof sections>("all")
  const [query, setQuery] = useState("")
  const [action, setAction] = useState("")
  const [company, setCompany] = useState("")
  const [limit, setLimit] = useState(30)
  const group = currentUser.companyId === "holding" || directory.hasPermission(currentUser, "admin")
  const allowed = activity.filter((event) => canSeeActivity(currentUser, event.companyId, directory))
  if (subject || id) {
    return <SubjectHistory events={allowed.filter((event) => event.subject === subject && event.subjectId === id)} />
  }
  const scoped = allowed.filter((event) => (section === "all" || event.subject === section) && (!company || event.companyId === company))
  const actions = [...new Set(scoped.map((event) => event.action))]
  const filtered = scoped.filter((event) => (!action || event.action === action) && activityMatches(event, query, directory)).reverse()
  const rows = filtered.slice(0, limit)
  function clear() {
    setSection("all")
    setQuery("")
    setCompany("")
    setAction("")
    setLimit(30)
  }
  return <div className="activity-page">
    <OfficeHeading title="گزارش فعالیت‌ها" subtitle={group ? "کارتابل‌های نامی طیور" : directory.companies[currentUser.companyId].full} />
    <div className="surface activity-panel">
      <div className="activity-tools">
        <div className="office-tabs" role="group" aria-label="موضوع گزارش">
          {(Object.keys(sections) as (keyof typeof sections)[]).map((key) => <button key={key} aria-pressed={key === section} onClick={() => {
            setSection(key); setAction(""); setLimit(30)
          }}>{sections[key]}</button>)}
        </div>
        <div className="activity-filters">
          <label className="desk-search-field"><Search size={17} aria-hidden /><Input type="search" aria-label="جست‌وجو در فعالیت‌ها"
            placeholder="نام همکار، موضوع یا شماره نامه" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(30) }} /></label>
          <ChoiceSelect id="report-action" aria-label="نوع اقدام" placeholder="همه اقدام‌ها" value={action} onChange={(value) => { setAction(value); setLimit(30) }}
            items={[{ value: "", label: "همه اقدام‌ها" }, ...actions.map((key) => ({ value: key, label: actionNames[key] }))]} />
          {group && <ChoiceSelect id="report-company" aria-label="شرکت" placeholder="همه شرکت‌ها" value={company} onChange={(value) => { setCompany(value); setAction(""); setLimit(30) }}
            items={[{ value: "", label: "همه شرکت‌ها" }, ...directory.companyOrder.map((key) => ({ value: key, label: directory.companies[key].name }))]} />}
        </div>
      </div>
      <div className="activity-count"><span role="status">{toFa(filtered.length)} فعالیت · تازه‌ترین ابتدا · به وقت تهران</span>
        {(section !== "all" || query || action || company) && <button className="quiet-link" onClick={clear}>پاک کردن فیلترها</button>}
      </div>
      {rows.length ? <ActivityDays events={rows} /> :
        <div className="empty-state"><Search /><p>{allowed.length ? "فعالیتی با این مشخصات پیدا نشد." : "هنوز فعالیتی برای این شرکت ثبت نشده است."}</p></div>}
      {rows.length < filtered.length && <button className="quiet-link activity-more" onClick={() => setLimit(limit + 30)}>نمایش فعالیت‌های بیشتر</button>}
    </div>
  </div>
}

function SubjectHistory({ events }: { events: Activity[] }) {
  const { directory, letters, forms, formDrafts, currentUser } = useStore()
  const latest = events.at(-1)
  const letter = latest?.subject === "letter" ? letters.find((item) => item.id === latest.subjectId && canSeeActivity(currentUser, item.companyId, directory)) : undefined
  const form = latest?.subject === "form" ? [...formDrafts, ...forms].find((item) => item.id === latest.subjectId && canEditForm(currentUser, item, directory)) : undefined
  return <div className="activity-page">
    {!latest ? <>
      <OfficeHeading title="پیگیری فعالیت‌ها" back={{ href: "/activity", label: "همه فعالیت‌ها" }} />
      <div className="surface empty-state"><History /><p>سابقه‌ای در محدوده گزارش شما پیدا نشد.</p></div>
    </> : <>
      <OfficeHeading title={latest.title} back={{ href: "/activity", label: "همه فعالیت‌ها" }}
        subtitle={directory.companies[latest.companyId].full + (latest.code ? " · " + toFa(latest.code) : "")}
        actions={<>
          {letter && <Link className="office-button" href={recordHref("letters", letter.id)}>باز کردن نامه<ArrowLeft size={15} /></Link>}
          {form && <Link className="office-button" href={recordHref("forms", form.id)}>باز کردن فرم<ArrowLeft size={15} /></Link>}
        </>} />
      {letter && <p className="activity-current"><ClipboardList size={18}/><strong>وضعیت فعلی</strong>{letterDestination(letter, directory)}</p>}
      <section className="surface activity-panel">
        <div className="panel-heading"><h2 className="font-bold">مسیر فعالیت‌ها</h2><small>{toFa(events.length)} فعالیت · از ابتدا تاکنون</small></div>
        <ActivityDays events={events} trace />
      </section>
    </>}
  </div>
}

function ActivityDays({ events, trace = false }: { events: Activity[]; trace?: boolean }) {
  const days = new Map<string, Activity[]>()
  for (const event of events) {
    const date = formatJalali(event.at)
    const day = days.get(date)
    if (day) day.push(event)
    else days.set(date, [event])
  }
  return [...days].map(([date, items]) => <section key={date} className="activity-day">
    <h3>{date}</h3><ol>{items.map((item) => <ActivityRow key={item.id} event={item} trace={trace}/>)}</ol>
  </section>)
}

function ActivityRow({ event, trace }: { event: Activity; trace: boolean }) {
  const { directory } = useStore()
  const { action } = event
  const Icon = event.subject === "form" ? FilePenLine : event.subject === "profile" ? UserRound :
    action === "approve" || action === "acknowledge" ? Check : action === "return" ? RotateCcw : action === "reject" ? X :
    action === "note" ? MessageSquare : action === "history" ? Info : Send
  const detail = event.detail && !["تأیید شد.", "رویت شد.", "درخواست در کارتابل ثبت شد."].includes(event.detail) ? event.detail : undefined
  const subject = subjectNames[event.subject]
  return <li className="activity-row">
    <span className="activity-symbol" data-action={action}><Icon size={17} aria-hidden /></span>
    <div className="activity-content">
      <p className="activity-who"><strong>{directory.actorName(event.actorId)}</strong> {actionText[action]}.</p>
      {event.stage && <small className="text-muted-foreground">مرحله · {event.stage}</small>}
      {!trace && <div className="activity-subject"><span>{event.title}</span>{event.code && <bdi>{toFa(event.code)}</bdi>}<small>{directory.companies[event.companyId].name}</small></div>}
      {detail && <p className="activity-detail">{(action === "return" || action === "reject") && <b>دلیل · </b>}{toFa(detail)}</p>}
      {event.outcome && <p className="activity-outcome">{toFa(event.outcome)}</p>}
    </div>
    <div className="activity-links">{event.time ? <bdi>{toFa(event.time)}</bdi> : <small>ساعت ثبت نشده</small>}
      {!trace && <Link className="quiet-link" aria-label={`پیگیری ${subject}، ${event.title}`}
        href={{ pathname: "/activity", query: { subject: event.subject, id: event.subjectId } }}>پیگیری {subject}<ArrowLeft size={13} /></Link>}
    </div>
  </li>
}
