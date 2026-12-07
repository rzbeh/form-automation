import { daysInclusive, formatToman, toFa, type Jalali } from "./dates"
import { actorName, COMPANY_CEILING, GROUP_CEILING } from "./org"
import type {
  CompanyId,
  CreatableKind,
  DecisionAction,
  Draft,
  Letter,
  LetterKind,
  Priority,
  Step,
  ThreadItem,
} from "./types"

export type Result =
  | { ok: true; letter: Letter; message: string }
  | { ok: false; error: string }

let sequence = 100

function nextId(prefix: string): string {
  sequence += 1
  return `${prefix}-${sequence}`
}

export function makeStep(
  id: string,
  title: string,
  mode: Step["mode"],
  assigneeIds: string[],
  status: Step["status"] = "waiting"
): Step {
  return { id, title, mode, assigneeIds, status, decisions: [] }
}

function thread(
  userId: string,
  text: string,
  at: Jalali,
  tone: ThreadItem["tone"] = "note"
): ThreadItem {
  return { id: nextId("th"), userId, text, at, tone }
}

export function canCreate(userId: string, kind: CreatableKind): boolean {
  if (kind === "leave") return userId === "sara" || userId === "reza"
  if (kind === "feed") return userId === "kamran" || userId === "elham"
  return userId === "reza" || userId === "niloofar"
}

export function buildSteps(
  kind: CreatableKind,
  requesterId: string,
  amount?: number
): Step[] {
  if (kind === "leave") {
    const steps: Step[] = []
    if (requesterId !== "reza") {
      steps.push(makeStep("supervisor", "تأیید سرپرست سالن", "sequential", ["reza"]))
    }
    steps.push(makeStep("farm-manager", "تأیید مدیر مجتمع", "sequential", ["kamran"]))
    steps.push(makeStep("hr-cc", "رونوشت منابع انسانی ستاد", "cc", ["mina"], "done"))
    return steps
  }

  if (kind === "vaccine") {
    const steps: Step[] = []
    if (requesterId === "niloofar") {
      steps.push(makeStep("budget", "تأمین بودجه", "sequential", ["parisa"]))
    } else {
      steps.push(
        makeStep("vet-finance", "ضرورت دامپزشکی و تأمین بودجه", "parallel", [
          "niloofar",
          "parisa",
        ])
      )
    }
    steps.push(makeStep("pharmacy", "خرید دارو", "sequential", ["kianoush"]))
    return steps
  }

  const steps: Step[] = []
  if (requesterId !== "elham") {
    steps.push(makeStep("nutrition", "بررسی جیره", "sequential", ["elham"]))
  }
  const value = amount ?? 0
  if (value > COMPANY_CEILING) {
    steps.push(
      makeStep("holding", "تأیید مالی و بازرگانی ستاد", "parallel", [
        "homayoun",
        "shahram",
      ])
    )
  } else {
    steps.push(makeStep("procure", "تأمین داخل شرکت", "sequential", ["kianoush"]))
  }
  if (value > GROUP_CEILING) {
    steps.push(makeStep("ceo", "تأیید مدیرعامل هلدینگ", "sequential", ["amirhossein"]))
  }
  steps.push(makeStep("mill", "اعلام موجودی کارخانه خوراک", "sequential", ["bahram"]))
  steps.push(makeStep("finance-cc", "رونوشت مالی مجتمع", "cc", ["parisa"], "done"))
  return steps
}

function activateNext(letter: Letter, today: Jalali): Letter {
  const steps = letter.steps.map((step) => ({ ...step, decisions: [...step.decisions] }))
  const next = steps.find((step) => step.status === "waiting" && step.mode !== "cc")
  const threadItems = [...letter.thread]
  if (!next) {
    return { ...letter, steps, thread: threadItems, status: "done" }
  }
  next.status = "active"
  if (next.id === "ceo") {
    threadItems.push(
      thread(
        "system",
        "مبلغ از سقف گروه گذشته و نامه به مدیرعامل هلدینگ رسیده است.",
        today,
        "system"
      )
    )
  }
  if (next.id === "holding") {
    threadItems.push(
      thread(
        "system",
        "مبلغ از سقف شرکت گذشته و نامه هم‌زمان به مالی و بازرگانی ستاد رفته است.",
        today,
        "system"
      )
    )
  }
  return { ...letter, steps, thread: threadItems, status: "in_progress" }
}

export function openRoute(steps: Step[], today: Jalali, base: Letter): Letter {
  const waiting = steps.map((step) =>
    step.mode === "cc" ? { ...step, status: "done" as const } : { ...step, status: "waiting" as const }
  )
  return activateNext({ ...base, steps: waiting, status: "in_progress" }, today)
}

function names(ids: string[]): string {
  return ids.map((id) => actorName(id)).join(" و ")
}

export function outcomeMessage(before: Letter, after: Letter): string {
  if (after.status === "rejected") return "نامه بسته شد و دلیل رد در سابقه ماند."
  if (after.status === "returned") {
    return `نامه برای اصلاح به ${actorName(after.requesterId)} برگشت.`
  }
  if (before.status === "returned" && after.status === "in_progress") {
    return "نامه دوباره از ایستگاه اول به جریان افتاد."
  }
  if (after.status === "done") return "مسیر تمام شد و نامه به بایگانی رفت."
  const active = after.steps.find((step) => step.status === "active")
  if (!active) return "اقدام ثبت شد."
  const pending = active.assigneeIds.filter(
    (id) =>
      !active.decisions.some(
        (decision) =>
          decision.userId === id &&
          (decision.action === "approve" || decision.action === "acknowledge")
      )
  )
  return `نوبت ${names(pending.length ? pending : active.assigneeIds)} است.`
}

function withDecision(letter: Letter, stepIndex: number, userId: string, action: DecisionAction, note: string, today: Jalali): Letter {
  const steps = letter.steps.map((step, index) => {
    if (index !== stepIndex) return step
    return {
      ...step,
      decisions: [...step.decisions, { userId, action, note, at: today }],
    }
  })
  return {
    ...letter,
    steps,
    thread: [...letter.thread, thread(userId, note, today)],
  }
}

export function act(
  letter: Letter,
  userId: string,
  action: Exclude<DecisionAction, "resubmit">,
  note: string,
  today: Jalali
): Result {
  const trimmed = note.trim()

  if (action === "note") {
    if (trimmed.length < 2) return { ok: false, error: "هامش را بنویسید." }
    const next = {
      ...letter,
      thread: [...letter.thread, thread(userId, trimmed, today)],
    }
    return { ok: true, letter: next, message: "هامش در سابقه نامه ثبت شد." }
  }

  if (letter.status === "done" || letter.status === "rejected") {
    return { ok: false, error: "این نامه بسته شده است." }
  }

  const stepIndex = letter.steps.findIndex(
    (step) =>
      step.status === "active" &&
      step.mode !== "cc" &&
      step.assigneeIds.includes(userId) &&
      !step.decisions.some((decision) => decision.userId === userId && decision.action !== "note")
  )
  if (stepIndex < 0) return { ok: false, error: "این نامه حالا روی میز شما نیست." }
  const step = letter.steps[stepIndex]
  if (!step) return { ok: false, error: "این نامه حالا روی میز شما نیست." }

  if (action === "acknowledge") {
    if (step.mode !== "acknowledge") return { ok: false, error: "این ایستگاه رویت نمی‌خواهد." }
    let next = withDecision(letter, stepIndex, userId, action, trimmed || "رویت شد.", today)
    const current = next.steps[stepIndex]
    if (!current) return { ok: false, error: "این نامه حالا روی میز شما نیست." }
    const everyone = current.assigneeIds.every((id) =>
      current.decisions.some((decision) => decision.userId === id && decision.action === "acknowledge")
    )
    if (everyone) {
      next = {
        ...next,
        steps: next.steps.map((item, index) =>
          index === stepIndex ? { ...item, status: "done" } : item
        ),
      }
      next = activateNext(next, today)
    }
    return { ok: true, letter: next, message: outcomeMessage(letter, next) }
  }

  if (step.mode === "acknowledge") {
    return { ok: false, error: "برای این ابلاغ فقط رویت ثبت می‌شود." }
  }

  if ((action === "reject" || action === "return") && (letter.kind === "incoming" || letter.kind === "directive")) {
    return { ok: false, error: "این نامه رد یا برگشت ندارد." }
  }

  if ((action === "reject" || action === "return" || (action === "approve" && letter.kind === "incoming")) && trimmed.length < 3) {
    return { ok: false, error: "دلیل را کوتاه ننویسید." }
  }

  if (action === "reject" || action === "return") {
    const status = action === "reject" ? "rejected" : "returned"
    const next = withDecision(letter, stepIndex, userId, action, trimmed, today)
    const closed: Letter = {
      ...next,
      status,
      steps: next.steps.map((item) =>
        item.mode === "cc" ? item : { ...item, status: item.status === "done" ? "done" : "waiting" }
      ),
    }
    return { ok: true, letter: closed, message: outcomeMessage(letter, closed) }
  }

  if (action !== "approve") return { ok: false, error: "این اقدام برای نامه تعریف نشده است." }

  let next = withDecision(letter, stepIndex, userId, "approve", trimmed || "تأیید شد.", today)
  const current = next.steps[stepIndex]
  if (!current) return { ok: false, error: "این نامه حالا روی میز شما نیست." }
  const finished =
    current.mode === "sequential" ||
    current.assigneeIds.every((id) =>
      current.decisions.some((decision) => decision.userId === id && decision.action === "approve")
    )
  if (finished) {
    next = {
      ...next,
      steps: next.steps.map((item, index) =>
        index === stepIndex ? { ...item, status: "done" } : item
      ),
    }
    next = activateNext(next, today)
  }
  return { ok: true, letter: next, message: outcomeMessage(letter, next) }
}

export function resubmit(letter: Letter, userId: string, body: string, today: Jalali): Result {
  const trimmed = body.trim()
  if (letter.status !== "returned" || letter.requesterId !== userId) {
    return { ok: false, error: "فقط ثبت‌کننده می‌تواند نامه برگشتی را دوباره بفرستد." }
  }
  if (trimmed.length < 8) return { ok: false, error: "متن اصلاح‌شده کوتاه است." }
  const steps = letter.steps.map((step) => ({
    ...step,
    status: step.mode === "cc" ? ("done" as const) : ("waiting" as const),
    decisions: [],
  }))
  const reopened = activateNext(
    {
      ...letter,
      body: trimmed,
      status: "in_progress",
      steps,
      thread: [...letter.thread, thread(userId, "نامه پس از اصلاح دوباره ارسال شد.", today)],
    },
    today
  )
  return { ok: true, letter: reopened, message: outcomeMessage(letter, reopened) }
}

export function createLetter(existing: Letter[], draft: Draft, today: Jalali): Result {
  if (!canCreate(draft.requesterId, draft.kind)) {
    return { ok: false, error: "این نوع درخواست از میز شما ثبت نمی‌شود." }
  }

  if (draft.kind === "leave") {
    if (daysInclusive(draft.start, draft.end) < 1) {
      return { ok: false, error: "تاریخ پایان باید بعد از شروع باشد." }
    }
    if (draft.reason.trim().length < 8) return { ok: false, error: "دلیل مرخصی را کامل‌تر بنویسید." }
    const count = daysInclusive(draft.start, draft.end)
    const countLabel = count === 1 ? "یک روز" : `${toFa(count)} روز`
    const title = `درخواست مرخصی ${draft.leaveType}، ${countLabel}`
    const body = [
      "با سلام",
      `بدین‌وسیله درخواست مرخصی ${draft.leaveType} به مدت ${count} روز از ${draft.start.d} تا ${draft.end.d} آذر ۱۴۰۵ به استحضار می‌رسد.`,
      draft.reason.trim(),
      draft.cover.trim() ? `پوشش شیفت: ${draft.cover.trim()}.` : "",
    ]
      .filter(Boolean)
      .join("\n")
    const base = blankLetter(existing, {
      kind: "leave",
      title,
      summary: `${draft.leaveType} · ${countLabel}`,
      body,
      companyId: "farm",
      requesterId: draft.requesterId,
      priority: count > 3 ? "urgent" : "normal",
      deadline: draft.start,
      createdAt: today,
    })
    const letter = openRoute(buildSteps("leave", draft.requesterId), today, base)
    return { ok: true, letter, message: "مرخصی ثبت شد و به ایستگاه اول رفت." }
  }

  if (draft.kind === "feed") {
    if (draft.tons <= 0) return { ok: false, error: "مقدار دان را به تن وارد کنید." }
    if (draft.amount <= 0) return { ok: false, error: "مبلغ برآورد را وارد کنید." }
    if (draft.note.trim().length < 8) return { ok: false, error: "شرح نیاز را کامل‌تر بنویسید." }
    const title = `تأمین ${toFa(draft.tons)} تن دان`
    const body = [
      "با سلام",
      `درخواست تأمین ${draft.tons} تن دان به مبلغ برآوردی ${formatToman(draft.amount)} ثبت می‌شود.`,
      draft.note.trim(),
      draft.amount > GROUP_CEILING
        ? "مبلغ از سقف گروه بالاتر است و پس از ستاد به مدیرعامل می‌رسد."
        : draft.amount > COMPANY_CEILING
          ? "مبلغ از سقف شرکت بالاتر است و هم‌زمان به مالی و بازرگانی ستاد می‌رود."
          : "مبلغ در سقف اختیار شرکت است.",
    ].join("\n")
    const base = blankLetter(existing, {
      kind: "feed",
      title,
      summary: `${draft.tons} تن · ${formatToman(draft.amount)}`,
      body,
      companyId: "farm",
      requesterId: draft.requesterId,
      priority: draft.amount > COMPANY_CEILING ? "urgent" : "normal",
      deadline: draft.needed,
      createdAt: today,
      amount: draft.amount,
      quantity: `${draft.tons} تن`,
    })
    const letter = openRoute(buildSteps("feed", draft.requesterId, draft.amount), today, base)
    return { ok: true, letter, message: "درخواست دان ثبت شد." }
  }

  if (draft.doses <= 0 || draft.amount <= 0) {
    return { ok: false, error: "دز و مبلغ را وارد کنید." }
  }
  if (draft.note.trim().length < 8) return { ok: false, error: "شرح کسری را کامل‌تر بنویسید." }
  const title = `کسری ${draft.vaccineName}`
  const body = [
    "با سلام",
    `کسری ${draft.vaccineName} به میزان ${draft.doses.toLocaleString("en-US")} دز و برآورد ${formatToman(draft.amount)} گزارش می‌شود.`,
    draft.note.trim(),
    "تا تأیید دامپزشک و مالی، دستور خرید صادر نمی‌شود.",
  ].join("\n")
  const base = blankLetter(existing, {
    kind: "vaccine",
    title,
    summary: `${draft.vaccineName} · ${draft.doses.toLocaleString("en-US")} دز`,
    body,
    companyId: "farm",
    requesterId: draft.requesterId,
    priority: "immediate",
    deadline: draft.needed,
    createdAt: today,
    amount: draft.amount,
    quantity: `${draft.doses.toLocaleString("en-US")} دز`,
  })
  const letter = openRoute(buildSteps("vaccine", draft.requesterId, draft.amount), today, base)
  return {
    ok: true,
    letter,
    message:
      draft.requesterId === "niloofar"
        ? "گزارش کسری ثبت شد و برای تأمین بودجه به مالی مجتمع رفت."
        : "گزارش کسری ثبت شد و هم‌زمان به دامپزشک و مالی رفت.",
  }
}

function blankLetter(
  existing: Letter[],
  input: Omit<Letter, "id" | "code" | "status" | "steps" | "thread" | "attachments">
): Letter {
  const prefix = codePrefix(input.kind)
  const taken = existing.filter((letter) => letter.code.startsWith(prefix)).length
  const serial = String(40 + taken).padStart(3, "0")
  return {
    ...input,
    id: nextId(input.kind),
    code: `${prefix}-1405-${serial}`,
    status: "in_progress",
    steps: [],
    thread: [thread("system", "درخواست در کارتابل ثبت شد.", input.createdAt, "system")],
    attachments: [],
  }
}

function codePrefix(kind: LetterKind): string {
  if (kind === "leave") return "MR"
  if (kind === "feed") return "DN"
  if (kind === "vaccine") return "DR"
  if (kind === "custom") return "FR"
  if (kind === "incoming") return "IN"
  return "ST"
}

export function createCustomLetter(
  existing: Letter[],
  input: {
    requesterId: string
    companyId: CompanyId
    title: string
    summary: string
    body: string
    formTitle: string
    amount?: number
    priority: Priority
    deadline: Jalali
    steps: Step[]
  },
  today: Jalali
): Result {
  if (input.title.trim().length < 3) return { ok: false, error: "موضوع نامه کوتاه است." }
  if (input.body.trim().length < 8) return { ok: false, error: "متن نامه کوتاه است." }
  if (input.steps.length === 0) return { ok: false, error: "برای این فرم مسیری نمانده است." }
  const base = blankLetter(existing, {
    kind: "custom",
    title: input.title.trim(),
    summary: input.summary,
    body: input.body,
    companyId: input.companyId,
    requesterId: input.requesterId,
    priority: input.priority,
    deadline: input.deadline,
    createdAt: today,
    amount: input.amount,
    formTitle: input.formTitle,
  })
  const letter = openRoute(input.steps, today, base)
  return { ok: true, letter, message: "درخواست ثبت شد و به ایستگاه اول رفت." }
}

export function routePreview(kind: CreatableKind, requesterId: string, amount?: number): Step[] {
  return buildSteps(kind, requesterId, amount).filter((step) => step.mode !== "cc").concat(
    buildSteps(kind, requesterId, amount).filter((step) => step.mode === "cc")
  )
}
