"use client"

import { ArrowRight, Check, FileText, History, Paperclip, Route } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"
import { KindChip, PriorityChip, StatusChip } from "@/components/chips"
import { LetterIdentity } from "@/components/letter-identity"
import { Avatar } from "@/components/person"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { formatJalali, formatToman, toFa } from "@/lib/dates"
import { actorName, companies } from "@/lib/org"
import { activeStep, isActionable, isInvolved } from "@/lib/selectors"
import { useStore } from "@/lib/store"
import type { DecisionAction, Letter, Step } from "@/lib/types"

export function LetterView({ id }: { id: string }) {
  const store = useStore()
  const letter = store.letters.find((item) => item.id === id)
  const [note, setNote] = useState("")
  const [bodyDraft, setBodyDraft] = useState<string | null>(null)
  const [error, setError] = useState("")

  if (!letter) {
    return (
      <div className="rounded-[22px] bg-white px-6 py-16 text-center ring-1 ring-black/5">
        <h1 className="text-lg font-semibold">این شماره در کارتابل نمونه نیست</h1>
        <p className="mt-2 text-sm text-muted-foreground">یا نامه پاک شده، یا آدرس را با دست عوض کرده‌اید.</p>
        <Link href="/cartable" className="mt-4 inline-block text-sm font-medium">
          برگشت به کارتابل
        </Link>
      </div>
    )
  }

  const user = store.currentUser
  const acting = isActionable(letter, user.id)
  const step = activeStep(letter)
  const returnedToMe = letter.status === "returned" && letter.requesterId === user.id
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

  function run(action: Exclude<DecisionAction, "resubmit">) {
    finish(store.act(letter!.id, action, note))
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/cartable" className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <ArrowRight className="size-3.5" />
            کارتابل
          </Link>
          <h1 className="mt-2 text-2xl font-bold leading-normal">{letter.title}</h1>
          <p className="mt-1">
            <LetterIdentity letter={letter} />
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            <bdi>{toFa(letter.code)}</bdi>
            {letter.counterpart ? ` · از ${letter.counterpart}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <KindChip kind={letter.kind} label={letter.formTitle} />
          <StatusChip status={letter.status} />
          <PriorityChip priority={letter.priority} />
          {acting && <a href="#letter-action" className="quiet-link action-jump">رفتن به اقدام</a>}
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article className="surface letter-paper">
          <header className="paper-head"><div><span className="heading-icon"><FileText /></span><strong>{companies[letter.companyId].full}</strong></div><bdi>{letter.code}</bdi></header>
          <dl className="mb-5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <Meta label="ثبت‌کننده" value={actorName(letter.requesterId)} />
            <Meta label="تاریخ ثبت" value={formatJalali(letter.createdAt)} />
            <Meta label="مهلت" value={formatJalali(letter.deadline)} />
            {letter.quantity ? <Meta label="مقدار" value={toFa(letter.quantity)} /> : null}
            {typeof letter.amount === "number" ? <Meta label="مبلغ" value={formatToman(letter.amount)} /> : null}
          </dl>
          <p className="letter-body">{toFa(letter.body)}</p>
          {letter.attachments.length > 0 ? (
            <ul className="mt-6 grid gap-2">
              {letter.attachments.map((file) => (
                <li key={file.name} className="flex items-center justify-between rounded-xl bg-[#f6f6f7] px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-2"><Paperclip size={14}/>{file.name}</span>
                  <span className="text-muted-foreground">{toFa(file.meta)} · بدون فایل</span>
                </li>
              ))}
            </ul>
          ) : null}
          <h2 className="mt-7 flex items-center gap-2 border-t pt-5 text-base font-bold"><History size={17} />سابقه نامه</h2>
          <ol className="mt-3 grid gap-3">
            {letter.thread.map((item) => (
              <li key={item.id} className="flex gap-3">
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
                    <span className="mx-1.5 text-muted-foreground">{formatJalali(item.at, false)}</span>
                  </p>
                  <p className="mt-1 text-sm leading-7 text-foreground/90">{toFa(item.text)}</p>
                </div>
              </li>
            ))}
          </ol>
        </article>

        <aside className="grid gap-4 lg:sticky lg:top-4">
          {returnedToMe ? (
            <section id="letter-action" className="surface action-panel">
              <h2 className="text-sm font-semibold">اصلاح و ارسال دوباره</h2>
              <Textarea
                aria-label="متن اصلاح‌شده نامه"
                value={bodyDraft ?? letter.body}
                onChange={(event) => setBodyDraft(event.target.value)}
                className="mt-3 min-h-36 rounded-xl bg-[#f7f7f8]"
              />
              {error ? <p className="mt-2 text-xs text-[#b42318]">{error}</p> : null}
              <Button
                className="mt-3 h-10 w-full rounded-xl"
                onClick={() => finish(store.resubmit(letter.id, bodyDraft ?? letter.body))}
              >
                ارسال دوباره
              </Button>
            </section>
          ) : null}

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
                    {letter.kind === "incoming" ? "پاسخ و اقدام" : "هامش یا دلیل"}
                  </label>
                  <Textarea
                    id="note"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder={letter.kind === "incoming" ? "آمادگی بازدید و موجودی دارو را بنویسید" : "اگر رد یا برگشت می‌دهید، دلیل لازم است"}
                    className="mt-2 min-h-28 rounded-xl bg-[#f7f7f8]"
                  />
                  {error ? <p className="mt-2 text-xs text-[#b42318]">{error}</p> : null}
                  <div className="mt-3 grid gap-2">
                    <Button className="h-10 rounded-xl" onClick={() => run("approve")}>
                      <Check size={15}/>
                      {letter.kind === "incoming" ? "ثبت اقدام" : "تأیید"}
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
            <section className="rounded-[22px] bg-white p-4 ring-1 ring-black/5">
              <h2 className="text-sm font-semibold">هامش</h2>
              <Textarea
                aria-label="هامش نامه"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                className="mt-3 min-h-24 rounded-xl bg-[#f7f7f8]"
                placeholder="یادداشت شما مسیر را جابه‌جا نمی‌کند"
              />
              {error ? <p className="mt-2 text-xs text-[#b42318]">{error}</p> : null}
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

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-[#f4f5ef] px-3 py-2.5">
      <dt className="text-[10px] text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-xs font-medium">{value}</dd>
    </div>
  )
}

function StepRow({ step, last, letter }: { step: Step; last: boolean; letter: Letter }) {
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
          step.status === "active" ? "bg-black" : step.status === "done" ? "bg-black/70" : "bg-white ring-1 ring-black/20"
        }`}
      />
      <div>
        <p className="text-sm font-medium">{step.title}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {step.assigneeIds.map((id) => actorName(id)).join(" و ")} · {label}
        </p>
        {letter.status === "returned" && rejected ? (
          <p className="mt-1 text-[11px] text-[#8a6410]">برگشت خورده و منتظر اصلاح است.</p>
        ) : null}
      </div>
    </li>
  )
}
