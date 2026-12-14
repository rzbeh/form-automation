import { daysInclusive, formatJalali, formatToman, tehranTime, toFa, type Jalali } from "./dates"
import { defaultDirectory } from "./org"
import type {
  CreatableKind,
  DecisionAction,
  Draft,
  Letter,
  LetterKind,
  PreparedLetter,
  Step,
  ThreadItem,
} from "./types"

export type Result<T = Letter> =
  | { ok: true; letter: T; message: string }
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
  letterId: string,
  index: number,
  userId: string,
  text: string,
  at: Jalali,
  tone: ThreadItem["tone"] = "note",
  time = tehranTime(),
  action?: DecisionAction
): ThreadItem {
  return { id: `${letterId}/event/${index}`, userId, text, at, tone, time, action }
}

export function canCreate(userId: string, kind: CreatableKind): boolean {
  if (kind === "leave") return userId === "sara" || userId === "reza" || userId === "kamran"
  if (kind === "feed") return userId === "kamran" || userId === "elham"
  return userId === "reza" || userId === "niloofar"
}

export function buildSteps(
  kind: CreatableKind,
  requesterId: string,
  amount?: number,
  directory = defaultDirectory
): Step[] {
  if (kind === "leave") {
    const manager = directory.companyManager.farm
    const steps: Step[] = []
    if (requesterId === manager) {
      steps.push(makeStep("holding-manager", "تأیید مرخصی مدیر مجتمع", "sequential", [directory.companyManager.holding]))
    } else {
      if (requesterId !== "reza") {
        steps.push(makeStep("supervisor", "تأیید سرپرست سالن", "sequential", ["reza"]))
      }
      steps.push(makeStep("farm-manager", "تأیید مدیر مجتمع", "sequential", [manager]))
    }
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
  if (value > directory.workflow.companyCeiling) {
    steps.push(
      makeStep("holding", "تأیید مالی و بازرگانی ستاد", "parallel", [
        "homayoun",
        "shahram",
      ])
    )
  } else {
    steps.push(makeStep("procure", "تأمین داخل شرکت", "sequential", ["kianoush"]))
  }
  if (value > directory.workflow.groupCeiling) {
    steps.push(makeStep("ceo", "تأیید مدیرعامل هلدینگ", "sequential", [directory.companyManager.holding]))
  }
  steps.push(makeStep("mill", "اعلام موجودی کارخانه خوراک", "sequential", [directory.companyManager.feed]))
  steps.push(makeStep("finance-cc", "رونوشت مالی مجتمع", "cc", ["parisa"], "done"))
  return steps
}

function activateNext(letter: Letter, today: Jalali, time = tehranTime()): Letter {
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
        letter.id, threadItems.length, "system",
        "مبلغ از سقف گروه گذشته و نامه به مدیرعامل هلدینگ رسیده است.",
        today,
        "system", time
      )
    )
  }
  if (next.id === "holding") {
    threadItems.push(
      thread(
        letter.id, threadItems.length, "system",
        "مبلغ از سقف شرکت گذشته و نامه هم‌زمان به مالی و بازرگانی ستاد رفته است.",
        today,
        "system", time
      )
    )
  }
  return { ...letter, steps, thread: threadItems, status: "in_progress" }
}

export function openRoute(steps: Step[], today: Jalali, base: Letter, time?: string): Letter {
  const waiting = steps.map((step) =>
    step.mode === "cc" ? { ...step, status: "done" as const } : { ...step, status: "waiting" as const }
  )
  return activateNext({ ...base, steps: waiting, status: "in_progress" }, today, time)
}

export function outcomeMessage(before: Letter, after: Letter, directory = defaultDirectory): string {
  if (after.status === "rejected") return "نامه بسته شد و دلیل رد در سابقه ماند."
  if (after.status === "returned") {
    return `نامه برای اصلاح به ${directory.actorName(after.requesterId)} برگشت.`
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
  return `نوبت ${(pending.length ? pending : active.assigneeIds).map(directory.actorName).join(" و ")} است.`
}

function withDecision(letter: Letter, stepIndex: number, userId: string, action: DecisionAction, note: string, today: Jalali, time: string): Letter {
  const steps = letter.steps.map((step, index) => {
    if (index !== stepIndex) return step
    return {
      ...step,
      decisions: [...step.decisions, { userId, action, note, at: today, time }],
    }
  })
  return {
    ...letter,
    steps,
    thread: [...letter.thread, thread(letter.id, letter.thread.length, userId, note, today, "note", time, action)],
  }
}

export function act(
  letter: Letter,
  userId: string,
  action: Exclude<DecisionAction, "resubmit">,
  note: string,
  today: Jalali,
  time = tehranTime(),
  directory = defaultDirectory
): Result {
  const trimmed = note.trim()

  if (action === "note") {
    if (trimmed.length < 2) return { ok: false, error: "هامش را بنویسید." }
    const next = {
      ...letter,
      thread: [...letter.thread, thread(letter.id, letter.thread.length, userId, trimmed, today, "note", time, "note")],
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
    let next = withDecision(letter, stepIndex, userId, action, trimmed || "رویت شد.", today, time)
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
      next = activateNext(next, today, time)
    }
    return { ok: true, letter: next, message: outcomeMessage(letter, next, directory) }
  }

  if (step.mode === "acknowledge") {
    return { ok: false, error: "برای این ابلاغ فقط رویت ثبت می‌شود." }
  }

  if ((action === "reject" || action === "return") && (letter.kind === "incoming" || letter.kind === "directive")) {
    return { ok: false, error: "این نامه رد یا برگشت ندارد." }
  }

  if ((action === "reject" || action === "return" || (action === "approve" && (letter.kind === "incoming" || (letter.kind === "correspondence" && !step.id.startsWith("sign-"))))) && trimmed.length < 3) {
    return { ok: false, error: "دلیل را کوتاه ننویسید." }
  }

  if (action === "reject" || action === "return") {
    const status = action === "reject" ? "rejected" : "returned"
    const next = withDecision(letter, stepIndex, userId, action, trimmed, today, time)
    const closed: Letter = {
      ...next,
      status,
      steps: next.steps.map((item) =>
        item.mode === "cc" ? item : { ...item, status: item.status === "done" ? "done" : "waiting" }
      ),
    }
    return { ok: true, letter: closed, message: outcomeMessage(letter, closed, directory) }
  }

  if (action !== "approve") return { ok: false, error: "این اقدام برای نامه تعریف نشده است." }

  let next = withDecision(letter, stepIndex, userId, "approve", trimmed || "تأیید شد.", today, time)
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
    next = activateNext(next, today, time)
  }
  return { ok: true, letter: next, message: outcomeMessage(letter, next, directory) }
}

export function resubmit(letter: Letter, userId: string, revision: string | PreparedLetter, today: Jalali, directory = defaultDirectory): Result {
  if (letter.status !== "returned" || letter.requesterId !== userId) {
    return { ok: false, error: "فقط ثبت‌کننده می‌تواند نامه برگشتی را دوباره بفرستد." }
  }
  if (typeof revision === "string" && (letter.amount != null || letter.templateSnapshot)) {
    return { ok: false, error: "اطلاعات را در فرم درخواست اصلاح کنید." }
  }
  if (typeof revision !== "string" && (revision.requesterId !== userId || revision.kind !== letter.kind || revision.companyId !== letter.companyId)) {
    return { ok: false, error: "فرم با درخواست اولیه مطابقت ندارد." }
  }
  const updated = typeof revision === "string" ? { ...letter, body: revision.trim() } : { ...letter, ...revision }
  if (updated.body.trim().length < 8) return { ok: false, error: "متن اصلاح‌شده کوتاه است." }
  const changes = ["درخواست پس از اصلاح دوباره ارسال شد."]
  if (letter.amount !== updated.amount) {
    const money = (value?: number) => value == null ? "ثبت‌نشده" : formatToman(value)
    changes.push(`مبلغ از ${money(letter.amount)} به ${money(updated.amount)} تغییر کرد.`)
  }
  const steps = updated.steps.map((step) => ({
    ...step,
    status: step.mode === "cc" ? ("done" as const) : ("waiting" as const),
    decisions: [],
  }))
  const reopened = activateNext(
    {
      ...updated,
      createdAt: letter.createdAt,
      status: "in_progress",
      steps,
      thread: [...letter.thread, thread(letter.id, letter.thread.length, userId, changes.join(" "), today, "note", tehranTime(), "resubmit")],
    },
    today
  )
  return { ok: true, letter: reopened, message: outcomeMessage(letter, reopened, directory) }
}

export function prepareLetter(draft: Draft, today: Jalali, directory = defaultDirectory): Result<PreparedLetter> {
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
      `بدین‌وسیله درخواست مرخصی ${draft.leaveType} به مدت ${toFa(count)} روز از ${formatJalali(draft.start)} تا ${formatJalali(draft.end)} به استحضار می‌رسد.`,
      draft.reason.trim(),
      draft.cover.trim() ? `پوشش شیفت: ${draft.cover.trim()}.` : "",
    ]
      .filter(Boolean)
      .join("\n")
    const letter: PreparedLetter = {
      kind: "leave",
      title,
      summary: `${draft.leaveType} · ${countLabel}`,
      body,
      companyId: "farm",
      requesterId: draft.requesterId,
      priority: count > 3 ? "urgent" : "normal",
      deadline: draft.start,
      createdAt: today,
      steps: buildSteps("leave", draft.requesterId, undefined, directory),
    }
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
      draft.amount > directory.workflow.groupCeiling
        ? "مبلغ از سقف گروه بالاتر است و پس از ستاد به مدیرعامل می‌رسد."
        : draft.amount > directory.workflow.companyCeiling
          ? "مبلغ از سقف شرکت بالاتر است و هم‌زمان به مالی و بازرگانی ستاد می‌رود."
          : "مبلغ در سقف اختیار شرکت است.",
    ].join("\n")
    const letter: PreparedLetter = {
      kind: "feed",
      title,
      summary: `${draft.tons} تن · ${formatToman(draft.amount)}`,
      body,
      companyId: "farm",
      requesterId: draft.requesterId,
      priority: draft.amount > directory.workflow.companyCeiling ? "urgent" : "normal",
      deadline: draft.needed,
      createdAt: today,
      amount: draft.amount,
      quantity: `${draft.tons} تن`,
      steps: buildSteps("feed", draft.requesterId, draft.amount, directory),
    }
    return { ok: true, letter, message: "درخواست دان ثبت شد." }
  }

  if (!draft.vaccineName.trim()) return { ok: false, error: "نام واکسن یا دارو را بنویسید." }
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
  const letter: PreparedLetter = {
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
    steps: buildSteps("vaccine", draft.requesterId, draft.amount, directory),
  }
  return {
    ok: true,
    letter,
    message:
      draft.requesterId === "niloofar"
        ? "گزارش کسری ثبت شد و برای تأمین بودجه به مالی مجتمع رفت."
        : "گزارش کسری ثبت شد و هم‌زمان به دامپزشک و مالی رفت.",
  }
}

export function registerLetter(existing: Letter[], prepared: PreparedLetter): Letter {
  const prefix = `${codePrefix(prepared.kind)}-${prepared.createdAt.y}-`
  const usedNumbers = existing.filter((letter) => letter.code.startsWith(prefix))
    .map((letter) => Number(letter.code.slice(prefix.length))).filter(Number.isSafeInteger)
  const serial = String(Math.max(39, ...usedNumbers) + 1).padStart(3, "0")
  let id = nextId(prepared.kind)
  while (existing.some((letter) => letter.id === id)) id = nextId(prepared.kind)
  return openRoute(prepared.steps, prepared.createdAt, {
    ...prepared,
    id,
    code: prefix + serial,
    status: "in_progress",
    steps: [],
    thread: [thread(id, 0, "system", "درخواست در کارتابل ثبت شد.", prepared.createdAt, "system")],
    attachments: [],
  })
}

function codePrefix(kind: LetterKind): string {
  if (kind === "leave") return "MR"
  if (kind === "feed") return "DN"
  if (kind === "vaccine") return "DR"
  if (kind === "correspondence") return "LT"
  if (kind === "custom") return "FR"
  if (kind === "incoming") return "IN"
  return "ST"
}

export function createLetter(existing: Letter[], draft: Draft, today: Jalali): Result {
  const result = prepareLetter(draft, today)
  if (!result.ok) return result
  return { ...result, letter: registerLetter(existing, result.letter) }
}
