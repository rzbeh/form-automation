"use client"

import { ArrowDown, ArrowRight, Check, History, Printer, Route } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"
import { KindChip, PriorityChip, StatusChip } from "@/components/chips"
import { useSearchParams } from "next/navigation"
import { portfolioHref, portfoliosFor } from "@/lib/portfolios"
import { LetterDocument } from "@/components/letter-document"
import { RequestReview } from "@/components/request-review"
import { RequestEditor } from "@/components/new-letter-view"
import { Avatar } from "@/components/person"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { formatJalali, toFa } from "@/lib/dates"
import { revisionForm } from "@/lib/employee-forms"
import { canSeeActivity } from "@/lib/activity"
import { activeStep, isActionable, isInvolved } from "@/lib/selectors"
import { useStore } from "@/lib/store"
import type { DecisionAction, Letter, Step } from "@/lib/types"

const decisionLabel: Record<DecisionAction, string> = {
  approve: "تأیید شد", reject: "رد شد", return: "برگشت برای اصلاح",
  acknowledge: "رؤیت شد", note: "هامش", resubmit: "ارسال مجدد",
}

export function LetterView({ id }: { id: string }) {
  const { currentUser } = useStore()
  return <LetterDetails key={`${id}/${currentUser.id}`} id={id} />
}

function LetterDetails({ id }: { id: string }) {
  const store = useStore()
  const deskId = useSearchParams().get("desk")
  const { actorName } = store.directory
  const letter = store.letters.find((item) => item.id === id)
  const [note, setNote] = useState("")
  const [bodyDraft, setBodyDraft] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [reviewBody, setReviewBody] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!store.hydrated) return <p role="status">در حال باز کردن نامه…</p>
  if (!letter || !isInvolved(letter, store.currentUser.id)) {
    return (
      <div className="surface px-6 py-16 text-center">
        <h1 className="text-lg font-semibold">نامه در دسترس نیست</h1>

        <Link href="/cartable" className="mt-4 inline-block text-sm font-medium">
          برگشت به کارتابل
        </Link>
      </div>
    )
  }

  const user = store.currentUser
  const desk = portfoliosFor([letter], user, store.directory).find(({ company }) => company.id === deskId)?.company
  const acting = isActionable(letter, user.id)
  const step = activeStep(letter)
  const returnedToMe = letter.status === "returned" && letter.requesterId === user.id
  const revision = returnedToMe ? revisionForm(letter, user, store.forms) : null
  const reason = returnedToMe ? letter.steps.flatMap((item) => item.decisions).find((item) => item.action === "return") : undefined
  const canNote = isInvolved(letter, user.id) && letter.status === "in_progress" && !acting

  function finish(result: { error: string } | { message: string }) {
    if ("error" in result) {
      setError(result.error)
      toast.error(result.error)
      return
    }
    setError("")
    setNote("")
    toast.success(result.message)
  }

  async function run(action: Exclude<DecisionAction, "resubmit">) {
    if (!letter || busy) return
    setBusy(true)
    finish(await store.act(letter.id, action, note))
    setBusy(false)
  }

  if (returnedToMe && editing && revision) {
    return <RequestEditor form={revision.form} initialValues={revision.values} revision={letter} onCancel={() => setEditing(false)} />
  }
  if (returnedToMe && reviewBody !== null) {
    return (
      <RequestReview
        letter={{ ...letter, body: reviewBody }}
        originalCode={letter.code}
        attachments={letter.attachments}
        onEdit={() => setReviewBody(null)}
        onSend={async () => {
          const result = await store.resubmit(letter.id, reviewBody)
          if ("error" in result) return result.error
          setReviewBody(null)
          setBodyDraft(null)
          finish(result)
        }}
      />
    )
  }

  return (
    <div className="letter-print-view grid gap-4">
      <header className="document-tools letter-screen-only">
        <Link href={desk ? portfolioHref(desk.id) : "/"} className="desk-back">
          <ArrowRight size={17} />{desk ? "کارتابل " + desk.name : "کارتابل‌ها"}
        </Link>
        <div className="flex flex-wrap gap-3">
          {(returnedToMe || (acting && step)) && <a href="#letter-action" className="action-jump">
            <ArrowDown size={16}/>
            {returnedToMe ? "اصلاح نامه" : step?.mode === "acknowledge" ? "اعلام رؤیت" : "بررسی و امضا"}
          </a>}
          <button type="button" onClick={() => window.print()}><Printer size={17}/>چاپ نامه</button>
        </div>
      </header>

      <div className="document-layout">
        <div className="document-stack">
          <LetterDocument letter={letter} code={letter.code} attachments={letter.attachments} showTitle sealed />
          <section className="letter-screen-only surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold"><History size={17} />سابقه نامه</h2>
            {canSeeActivity(user, letter.companyId, store.directory) && <Link className="quiet-link" href={{ pathname: "/activity", query: { subject: "letter", id: letter.id } }}>پیگیری در گزارش فعالیت‌ها</Link>}
          </div>
          <ol className="mt-3 grid gap-3">
            {letter.thread.map((item, index) => (
              <li key={`${item.id}-${index}`} className="flex gap-3">
                {item.userId === "system" ? (
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-black text-[10px] font-semibold text-white">
                    ن
                  </span>
                ) : (
                  <Avatar userId={item.userId} size="sm" />
                )}
                <div>
                  <p className="text-xs">
                    <span className="font-medium">{actorName(item.userId)}</span>
                    {item.action && <span className="ms-2">{letter.kind === "correspondence" && item.action === "approve" ? "امضا شد" : decisionLabel[item.action]}</span>}
                    <span className="mx-1.5 text-muted-foreground">{formatJalali(item.at, false)}</span>
                    {item.time && <bdi className="text-muted-foreground">{toFa(item.time)}</bdi>}
                  </p>
                  <p className="mt-1 text-sm leading-7 text-foreground/90">{toFa(item.text)}</p>
                  {item.signature && <small>شمارهٔ امضا <bdi>{item.signature.serial}</bdi></small>}
                </div>
              </li>
            ))}
          </ol>
          </section>
        </div>

        <aside className="letter-screen-only grid gap-4">
          <div className="flex flex-wrap gap-2">
            <KindChip kind={letter.kind} />
            <StatusChip status={letter.status} />
            <PriorityChip priority={letter.priority} />
          </div>
          {returnedToMe ? (
            <section id="letter-action" className="surface action-panel">
              <h2 className="text-sm font-semibold">اصلاح و ارسال دوباره</h2>
              {reason && <p className="my-2 text-sm leading-7">دلیل برگشت از طرف {actorName(reason.userId)}<br/>{toFa(reason.note)}</p>}
              {revision ? <Button className="mt-3 h-10 w-full rounded-xl" onClick={() => setEditing(true)}>اصلاح اطلاعات درخواست</Button> :
                letter.amount != null ? <p className="text-sm leading-7">قالب اصلی این درخواست قدیمی در دسترس نیست. برای ثبت برآورد جدید، فرم مربوط را از مدیر شرکت بخواهید.</p> : <>
              <Textarea
                aria-label="متن اصلاح‌شده نامه"
                value={bodyDraft ?? letter.body}
                onChange={(event) => setBodyDraft(event.target.value)}
                className="mt-3 min-h-36 rounded-xl bg-muted"
              />
              {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
              <Button
                className="mt-3 h-10 w-full rounded-xl"
                onClick={() => {
                  const edited = (bodyDraft ?? letter.body).trim()
                  if (edited.length < 8) {
                    setError("متن اصلاح‌شده کوتاه است.")
                    return
                  }
                  setError("")
                  setReviewBody(edited)
                }}
              >
                بازبینی درخواست اصلاح‌شده
              </Button>
              </>}
            </section>
          ) : null}

          {!acting && step?.status === "active" && letter.steps.some((item) => item.status === "waiting" && item.assigneeIds.includes(user.id)) &&
            <div className="surface p-4 text-sm">این نامه برای شما قابل مشاهده است. نوبت امضا با {step.assigneeIds.map(actorName).join(" و ")} است.</div>}
          {acting && step && !returnedToMe ? (
            <section id="letter-action" className="surface action-panel">
              <h2 className="text-sm font-semibold">
                {step.mode === "acknowledge" ? "اعلام رؤیت" : step.mode === "parallel" ? "نظر شما در تأیید هم‌زمان" : "اقدام شما"}
              </h2>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">{step.title}</p>
              {step.mode === "acknowledge" ? (
                <Button className="mt-3 h-10 w-full rounded-xl" onClick={() => run("acknowledge")}>
                  رویت شد
                </Button>
              ) : (
                <>
                  <label className="mt-3 block text-xs font-medium" htmlFor="note">
                    {(letter.kind === "incoming" || letter.kind === "correspondence") ? "پاسخ و اقدام" : "هامش یا دلیل"}
                  </label>
                  <Textarea
                    id="note"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder={letter.kind === "correspondence" ? "نظر یا پاسخ شما (اختیاری)" : letter.kind === "incoming" ? "آمادگی بازدید و موجودی دارو را بنویسید" : "اگر رد یا برگشت می‌دهید، دلیل لازم است"}
                    className="mt-2 min-h-28 rounded-xl bg-muted"
                  />
                  {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
                  <div className="mt-3 grid gap-2">
                    <Button className="h-10 rounded-xl" disabled={busy} onClick={() => run("approve")}>
                      <Check size={15}/>
                      امضا با حساب {user.name}
                    </Button>
                    {letter.kind !== "incoming" ? (
                      <div className="grid grid-cols-2 gap-2">
                        <Button variant="outline" className="h-10 rounded-xl" onClick={() => run("return")}>
                          برگشت برای اصلاح
                        </Button>
                        <Button variant="destructive" className="h-10 rounded-xl" onClick={() => run("reject")}>
                          رد
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </>
              )}
            </section>
          ) : null}

          <section className="surface p-5">
            <h2 className="flex items-center gap-2 text-base font-bold"><Route size={17}/>مسیر گردش نامه</h2>
            <ol className="mt-4 grid gap-0">
              {letter.steps.map((item, index) => (
                <StepRow key={item.id} step={item} last={index === letter.steps.length - 1} letter={letter} />
              ))}
            </ol>
          </section>

          {canNote ? (
            <section className="surface p-4">
              <h2 className="text-sm font-semibold">هامش</h2>
              <Textarea
                aria-label="هامش نامه"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                className="mt-3 min-h-24 rounded-xl bg-muted"
                placeholder="یادداشت شما مسیر را جابه‌جا نمی‌کند"
              />
              {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
              <Button variant="outline" className="mt-3 h-10 w-full rounded-xl" onClick={() => run("note")}>
                ثبت هامش
              </Button>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  )
}

function StepRow({ step, last, letter }: { step: Step; last: boolean; letter: Letter }) {
  const { actorName, userById } = useStore().directory
  const rejected = step.decisions.some((decision) => decision.action === "reject" || decision.action === "return")
  const label =
    step.mode === "cc"
      ? "رونوشت"
      : rejected
        ? "متوقف شد"
        : step.status === "done"
          ? "انجام شد"
          : step.status === "active"
            ? "همین حالا"
            : "نرسیده"
  return (
    <li className="relative flex gap-3 pb-4">
      {last ? null : <span className="absolute start-[7px] top-4 h-[calc(100%-8px)] w-px bg-black/10" />}
      <span
        className={`relative z-10 mt-1 size-3.5 shrink-0 rounded-full ${
          step.status === "active" ? "bg-primary" : step.status === "done" ? "bg-black/70" : "bg-white ring-1 ring-black/20"
        }`}
      />
      <div>
        <p className="text-sm font-medium">{step.title}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {label}
        </p>
        <ul className="signer-list">
          {step.assigneeIds.map((id) => {
            const decision = step.decisions.find((item) => item.userId === id && item.action !== "note")
            const status = decision ? (letter.kind === "correspondence" && decision.action === "approve" ? "امضا شد" : decisionLabel[decision.action]) : step.mode === "cc" ? "گیرنده رونوشت" :
              step.status === "active" ? (step.mode === "acknowledge" ? "منتظر رؤیت" : "منتظر تأیید") :
              (letter.status === "rejected" || letter.status === "returned") ? "متوقف" : "در انتظار نوبت"
            return <li key={id}>
              <div><strong>{actorName(id)}</strong><span data-status={decision?.action ?? step.status}>{status}</span></div>
              {step.assigneeIds.length > 1 && <small>{userById(id)?.title}</small>}
              {decision && <>
                <small>{formatJalali(decision.at, false)} {decision.time && <bdi>{toFa(decision.time)}</bdi>}</small>
                {decision.note && decision.note !== status + "." && <p>{toFa(decision.note)}</p>}
              </>}
            </li>
          })}
        </ul>
        {letter.status === "returned" && rejected ? (
          <p className="mt-1 text-[11px] text-(--warning-foreground)">برگشت خورده و منتظر اصلاح است.</p>
        ) : null}
      </div>
    </li>
  )
}
