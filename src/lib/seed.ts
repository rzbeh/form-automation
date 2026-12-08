import { day } from "./dates"
import { correspondenceForm, prepareRequest } from "./employee-forms"
import { prepareTemplate } from "./forms"
import { operationalForm, operationalScenarios } from "./operational-scenarios"
import { userById } from "./org"
import type { Attachment, Letter, PreparedLetter, Step } from "./types"
import { act, makeStep, openRoute, type Result } from "./workflow"

const estimate: Attachment = { document: "feed-estimate", name: "پیش‌فاکتور خرید دان", meta: "برآورد اولیه · ۸۶۰ میلیون تومان" }
const holdingReferral = "مبلغ از سقف شرکت گذشته و نامه هم‌زمان به مالی و بازرگانی ستاد رفته است."

function decided(
  step: Step,
  userId: string,
  note: string,
  at = day(9),
  time?: string
): Step {
  return {
    ...step,
    status: "done",
    decisions: [{ userId, action: "approve", note, at, time }],
  }
}

export function initialLetters(): Letter[] {
  const leave: Letter = {
    id: "leave-sara",
    code: "MR-1405-018",
    kind: "leave",
    title: "درخواست مرخصی استحقاقی، سه روز",
    summary: "استحقاقی · ۳ روز · ۲۲ تا ۲۴ آذر",
    body: [
      "با سلام",
      "بدین‌وسیله درخواست مرخصی استحقاقی اینجانب سارا کیانی، کارگر سالن ۲ مجتمع مرغ گوشتی نامی، از ۲۲ تا ۲۴ آذر ۱۴۰۵ (سه روز) به استحضار می‌رسد.",
      "در این بازه شیفت صبح با هماهنگی همکار سالن پوشش داده می‌شود و تحویل دان و آب سالن عقب نمی‌ماند.",
      "خواهشمند است دستور اقدام صادر فرمایید.",
    ].join("\n"),
    companyId: "farm",
    requesterId: "sara",
    priority: "normal",
    createdAt: day(14),
    deadline: day(18),
    status: "in_progress",
    steps: [
      makeStep("supervisor", "تأیید سرپرست سالن", "sequential", ["reza"], "active"),
      makeStep("farm-manager", "تأیید مدیر مجتمع", "sequential", ["kamran"]),
      makeStep("hr-cc", "رونوشت منابع انسانی ستاد", "cc", ["mina"], "done"),
    ],
    thread: [
      {
        id: "th-leave-1",
        userId: "system",
        text: "درخواست ثبت شد و برای سرپرست سالن ۲ ارسال شد.",
        at: day(14),
        tone: "system",
      },
    ],
    attachments: [{ name: "فرم مرخصی.pdf", meta: "یک برگ · نمونه" }],
  }

  const feedSmall: Letter = {
    id: "feed-small",
    code: "DN-1405-042",
    kind: "feed",
    title: "تأمین ۴۰ تن دان رشد برای سالن‌های ۱ و ۲",
    summary: "۴۰ تن · ۱۴۵ میلیون تومان · داخل سقف شرکت",
    body: [
      "با سلام",
      "موجودی سیلوی سالن ۱ تا پایان این هفته کفاف گله را نمی‌دهد. درخواست تأمین ۴۰ تن دان رشد، مطابق فرمول جاری کارخانه خوراک نامی، به مبلغ برآوردی ۱۴۵ میلیون تومان ثبت می‌شود.",
      "مبلغ در سقف اختیار مجتمع است و پس از تأیید تغذیه و تدارکات برای اعلام موجودی به کارخانه خوراک می‌رود.",
    ].join("\n"),
    companyId: "farm",
    requesterId: "kamran",
    priority: "normal",
    createdAt: day(13),
    deadline: day(19),
    amount: 145_000_000,
    quantity: "۴۰ تن",
    status: "in_progress",
    steps: [
      makeStep("nutrition", "بررسی جیره", "sequential", ["elham"], "active"),
      makeStep("procure", "تأمین داخل شرکت", "sequential", ["kianoush"]),
      makeStep("mill", "اعلام موجودی کارخانه خوراک", "sequential", ["bahram"]),
      makeStep("finance-cc", "رونوشت مالی مجتمع", "cc", ["parisa"], "done"),
    ],
    thread: [
      {
        id: "th-small-1",
        userId: "system",
        text: "درخواست مدیر مجتمع ثبت شد.",
        at: day(13),
        tone: "system",
      },
    ],
    attachments: [{ name: "برنامه دان هفته.pdf", meta: "دو برگ · نمونه" }],
  }

  const feedLarge: Letter = {
    id: "feed-large",
    code: "DN-1405-039",
    kind: "feed",
    title: "تأمین ۱۸۰ تن دان پایانی برای جوجه‌ریزی آذر",
    summary: "۱۸۰ تن · ۸۶۰ میلیون تومان · بالای سقف گروه",
    body: [
      "با سلام",
      "برای جوجه‌ریزی نوبت آذر، ۱۸۰ تن دان پایانی لازم است. برآورد خرید از کارخانه خوراک نامی ۸۶۰ میلیون تومان است.",
      "این رقم از سقف ۲۰۰ میلیون تومان مجتمع و از سقف ۵۰۰ میلیون تومان گروه بالاتر است. پس از تأیید تغذیه، مالی و بازرگانی ستاد هم‌زمان بررسی می‌کنند و سپس مدیرعامل هلدینگ تصمیم می‌گیرد.",
      "جایگزین خرید خارج از گروه پیشنهاد نشده است.",
    ].join("\n"),
    companyId: "farm",
    requesterId: "kamran",
    priority: "urgent",
    createdAt: day(8),
    deadline: day(12),
    amount: 860_000_000,
    quantity: "۱۸۰ تن",
    status: "in_progress",
    steps: [
      decided(
        makeStep("nutrition", "بررسی جیره", "sequential", ["elham"]),
        "elham",
        "جیره با فرمول جاری کارخانه خوراک منطبق است. جایگزین داخلی دیگری موجود نیست.",
        day(9), "09:10"
      ),
      makeStep("holding", "تأیید مالی و بازرگانی ستاد", "parallel", ["homayoun", "shahram"], "active"),
      makeStep("ceo", "تأیید مدیرعامل هلدینگ", "sequential", ["amirhossein"]),
      makeStep("mill", "اعلام موجودی کارخانه خوراک", "sequential", ["bahram"]),
      makeStep("finance-cc", "رونوشت مالی مجتمع", "cc", ["parisa"], "done"),
    ],
    thread: [
      {
        id: "th-large-1",
        action: "approve",
        time: "09:10",
        userId: "elham",
        text: "جیره با فرمول جاری کارخانه خوراک منطبق است. جایگزین داخلی دیگری موجود نیست.",
        at: day(9),
        tone: "note",
      },
      {
        id: "th-large-2",
        userId: "system",
        text: holdingReferral,
        time: "09:10",
        at: day(9),
        tone: "system",
      },
    ],
    attachments: [estimate],
  }

  const vaccine: Letter = {
    id: "vaccine-nd",
    code: "DR-1405-011",
    kind: "vaccine",
    title: "کسری واکسن نیوکاسل، سالن ۳",
    summary: "۱۲٬۰۰۰ دز · ۲۸ میلیون تومان · تأیید موازی",
    body: [
      "با سلام",
      "موجودی واکسن یادآور نیوکاسل سالن ۳ تمام شده و تلفات امروز این سالن از حد روزانه بالاتر رفته است.",
      "درخواست ۱۲ هزار دز به برآورد ۲۸ میلیون تومان ثبت می‌شود. تا دامپزشک ضرورت را تأیید نکند و مالی بودجه را نبیند، تدارکات دستور خرید ندارد.",
      "رد دامپزشک، کل درخواست را برمی‌گرداند.",
    ].join("\n"),
    companyId: "farm",
    requesterId: "reza",
    priority: "immediate",
    createdAt: day(13),
    deadline: day(16),
    amount: 28_000_000,
    quantity: "۱۲٬۰۰۰ دز",
    status: "in_progress",
    steps: [
      makeStep("vet-finance", "ضرورت دامپزشکی و تأمین بودجه", "parallel", ["niloofar", "parisa"], "active"),
      makeStep("pharmacy", "خرید دارو", "sequential", ["kianoush"]),
    ],
    thread: [
      {
        id: "th-vac-1",
        userId: "system",
        text: "گزارش سرپرست سالن ثبت شد و هم‌زمان روی میز دامپزشک و مالی مجتمع است.",
        at: day(13),
        tone: "system",
      },
    ],
    attachments: [{ name: "برگ تلفات سالن ۳.pdf", meta: "نمونه" }],
  }

  const incoming: Letter = {
    id: "incoming-vet",
    code: "1405/و/1248",
    kind: "incoming",
    title: "بازدید بهداشتی و نمونه‌برداری سالن ۳",
    summary: "نامه وارده · اداره کل دامپزشکی",
    body: [
      "اداره کل دامپزشکی",
      "موضوع: اعلام بازدید بهداشتی و نمونه‌برداری",
      "بدین‌وسیله بازدید دوره‌ای مجتمع مرغ گوشتی نامی و نمونه‌برداری از سالن ۳ در برنامه هفته جاری قرار گرفت. مقتضی است دامپزشک مقیم، سوابق واکسیناسیون، تلفات و موجودی دارو را آماده کند و مدیر مجتمع هماهنگی ورود اکیپ را بر عهده بگیرد.",
      "مهلت اعلام آمادگی: ۲۰ آذر ۱۴۰۵.",
    ].join("\n"),
    companyId: "holding",
    requesterId: "mina",
    priority: "urgent",
    createdAt: day(14),
    deadline: day(20),
    status: "in_progress",
    counterpart: "اداره کل دامپزشکی",
    steps: [
      makeStep("vet-reply", "اظهار نظر و اقدام دامپزشک", "sequential", ["niloofar"], "active"),
      makeStep("farm-cc", "رونوشت مدیر مجتمع", "cc", ["kamran"], "done"),
    ],
    thread: [
      {
        id: "th-in-1",
        userId: "mina",
        text: "نامه وارده در دبیرخانه ستاد ثبت و به دامپزشک مجتمع ارجاع شد. مدیر مجتمع رونوشت دارد.",
        at: day(14),
        tone: "note",
      },
    ],
    attachments: [{ name: "تصویر نامه وارده.pdf", meta: "شماره ۱۴۰۵/و/۱۲۴۸" }],
  }

  const directive: Letter = {
    id: "directive-ceiling",
    code: "1405/س/044",
    kind: "directive",
    title: "الزام ثبت خرید نهاده و رعایت سقف",
    summary: "ابلاغ ستاد به سه شرکت · اعلام رویت",
    body: [
      "مدیران مجتمع گوشتی، کارخانه خوراک و کشتارگاه",
      "از ۱۵ آذر ۱۴۰۵ هر خرید دان، دارو و نهاده خارج از کارتابل پذیرفته نمی‌شود.",
      "سقف اقدام داخل شرکت ۲۰۰ میلیون تومان است. بالاتر از آن، مالی و بازرگانی ستاد هم‌زمان تأیید می‌کنند. بالاتر از ۵۰۰ میلیون تومان، پس از آن دو، تأیید مدیرعامل هلدینگ لازم است.",
      "این ابلاغ را تا ۱۷ آذر رویت کنید. رویت به معنی اجرای سقف است، نه مجوز خرید.",
    ].join("\n"),
    companyId: "holding",
    requesterId: "amirhossein",
    priority: "urgent",
    createdAt: day(10),
    deadline: day(17),
    status: "in_progress",
    steps: [
      makeStep(
        "ack",
        "اعلام رویت مدیران شرکت‌ها",
        "acknowledge",
        ["kamran", "bahram", "javad"],
        "active"
      ),
    ],
    thread: [
      {
        id: "th-dir-1",
        userId: "system",
        text: "ابلاغ مدیرعامل برای رویت سه شرکت ارسال شد.",
        at: day(10),
        tone: "system",
      },
    ],
    attachments: [],
  }

  const archived: Letter = {
    id: "leave-done",
    code: "MR-1405-014",
    kind: "leave",
    title: "مرخصی استحقاقی رضا مرادی، یک روز",
    summary: "تمام‌شده · ۱۰ آذر",
    body: "درخواست مرخصی یک‌روزه ۱۰ آذر، برای کار اداری خارج از مجتمع. شیفت به سرپرست جایگزین سپرده شد.",
    companyId: "farm",
    requesterId: "reza",
    priority: "normal",
    createdAt: day(2),
    deadline: day(5),
    status: "done",
    steps: [
      decided(makeStep("farm-manager", "تأیید مدیر مجتمع", "sequential", ["kamran"]), "kamran", "موافق است.", day(3)),
      makeStep("hr-cc", "رونوشت منابع انسانی ستاد", "cc", ["mina"], "done"),
    ],
    thread: [
      {
        id: "th-old-1",
        userId: "kamran",
        text: "موافق است.",
        at: day(3),
        tone: "note",
      },
      {
        id: "th-old-2",
        userId: "system",
        text: "مسیر تمام شد و در بایگانی مجتمع نشست.",
        at: day(3),
        tone: "system",
      },
    ],
    attachments: [],
  }

  return [leave, feedSmall, feedLarge, vaccine, incoming, directive, archived, ...operationalLetters()]
}

function openSample(id: string, code: string, result: Result<PreparedLetter>): Letter {
  if (!result.ok) throw new Error(`${id}: ${result.error}`)
  const prepared = result.letter
  return openRoute(prepared.steps, prepared.createdAt, {
    ...prepared, id, code, status: "in_progress", attachments: [],
    thread: [{ id: id + "/event/0", userId: "system", tone: "system", text: "درخواست در کارتابل ثبت شد.", at: prepared.createdAt, time: "08:30" }],
  }, "08:30")
}

export function operationalLetters(): Letter[] {
  const cases = operationalScenarios.map((scenario) => {
    const answers = Object.fromEntries(scenario.questions.map((q) => [q.variable, q.value]))
    const prepared = prepareTemplate(operationalForm(scenario), scenario.requesterId, answers, day(scenario.filedDay))
    let letter = openSample("case-" + scenario.id, scenario.code, prepared)
    for (const decision of scenario.decisions ?? []) {
      const result = act(letter, decision.actor, decision.action, decision.note, letter.createdAt, decision.time)
      if (!result.ok) throw new Error(`${letter.id}: ${result.error}`)
      letter = result.letter
    }
    return letter
  })
  const statement = prepareRequest(correspondenceForm, userById("group-accounts")!, {
    company: "distribution", recipient: "sales-orders", subject: "ارسال رسیدهای تحویل سفارش‌های آذر",
    body: "برای تطبیق صورت‌حساب دوره اول آذر، لطفاً شماره سفارش‌های تحویل‌شده و رسید هر مشتری را برای حسابداری ستاد بفرستید.", needed: "18",
  }, day(14))
  const truck = prepareRequest(correspondenceForm, userById("dispatch")!, {
    company: "slaughter", recipient: "slaughter-office", subject: "هماهنگی ساعت حضور خودروی یخچال‌دار",
    body: "خودروی مسیر غرب برای دریافت محموله رزرو شده است. لطفاً ساعت مراجعه به سکوی بارگیری و شماره حواله را برای واحد پخش اعلام کنید.", needed: "15",
  }, day(13))
  return [...cases, openSample("case-delivery-receipts", "LT-1405-025", statement), openSample("case-truck-arrival", "LT-1405-026", truck)]
}

export function initialCeoLetters(): Letter[] {
  return initialLetters().map((letter) => {
    if (letter.id !== "feed-large") return letter
    const finance = act(letter, "homayoun", "approve", "بودجه خرید بر اساس پیش‌فاکتور تأمین شده است.", day(10), "10:15")
    if (!finance.ok) throw new Error(finance.error)
    const commercial = act(finance.letter, "shahram", "approve", "نرخ هر تن و هزینه حمل با برآورد کارخانه مطابقت دارد.", day(11), "11:20")
    if (!commercial.ok) throw new Error(commercial.error)
    return commercial.letter
  })
}

export function refreshSampleEvidence(letter: Letter): Letter {
  if (letter.id !== "feed-large") return letter
  const original = letter.thread.find((item) => item.id === "th-large-1")
  return {
    ...letter,
    attachments: letter.attachments.map((item) => item.name === "برآورد خرید دان.xlsx" ? estimate : item),
    thread: letter.thread.map((item) => {
      if (item.id === "th-large-2") return { ...item, text: holdingReferral, time: "09:10" }
      if (item.id === "th-large-1") return { ...item, action: "approve", time: "09:10" }
      return item
    }),
    steps: letter.steps.map((step) => step.id !== "nutrition" ? step : {
      ...step, decisions: step.decisions.map((d) =>
        original && d.userId === original.userId && d.note === original.text && d.at.d === 9 && !d.time ? { ...d, time: "09:10" } : d),
    }),
  }
}
