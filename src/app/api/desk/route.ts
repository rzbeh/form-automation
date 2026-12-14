import { randomBytes, randomUUID } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { letterActivity } from "@/lib/activity"
import { tehranDate } from "@/lib/dates"
import { canReadDeskLetter, demoAccounts, deskSnapshot, freshDesk, upgradeNamiDesk, resolveSubmission, updateDeskForm, type DeskCommand, type Submission } from "@/lib/desk"
import { authenticate, saveDirectory, type StoredDesk } from "@/lib/desk-administration"
import { makeDirectory, type User } from "@/lib/org"
import { activeStep, isActionable } from "@/lib/selectors"
import type { FormTemplate, SignatureStrokes } from "@/lib/types"
import { act, registerLetter, resubmit } from "@/lib/workflow"

const cookieName = "nami-desk"
const lifetime = 8 * 60 * 60
const file = process.env.NAMI_DESK_FILE || join(process.cwd(), ".nami-demo", "desk.json")
const sessions = new Map<string, { userId: string; expires: number }>()
let queue: Promise<unknown> = Promise.resolve()
type Stored = StoredDesk

function ordered<T>(work: () => Promise<T>) {
  const result = queue.then(work)
  queue = result.catch(() => {})
  return result
}

async function readDesk(): Promise<Stored> {
  let stored: Stored
  try {
    stored = JSON.parse(await readFile(/* turbopackIgnore: true */ file, "utf8")) as Stored
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
    return { revision: 0, data: freshDesk() }
  }
  if (upgradeNamiDesk(stored.data)) {
    stored.revision++
    await writeDesk(stored)
  }
  return stored
}

async function writeDesk(stored: Stored) {
  await mkdir(dirname(file), { recursive: true, mode: 0o700 })
  const temporary = file + ".tmp"
  await writeFile(temporary, JSON.stringify(stored), { mode: 0o600 })
  await rename(temporary, file)
}

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
const fail = (error: string, status = 400) => json({ error }, status)
const unauthorized = () => fail("برای ادامه وارد حساب خود شوید.", 401)

function validSubmission(input: unknown): input is Submission {
  if (!input || typeof input !== "object") return false
  const { kind, formId, values } = input as Submission
  return typeof kind === "string" && (formId === undefined || typeof formId === "string") &&
    !!values && typeof values === "object" && !Array.isArray(values) && Object.values(values).every((value) => typeof value === "string")
}

function validFormShape(input: unknown): input is FormTemplate {
  if (!input || typeof input !== "object") return false
  const form = input as FormTemplate
  return typeof form.id === "string" && /^[\p{L}\p{N}_-]{1,100}$/u.test(form.id) &&
    [form.title, form.companyId, form.body, form.summary].every((value) => typeof value === "string") &&
    Array.isArray(form.fields) && form.fields.every((field) => field && typeof field.id === "string" &&
      typeof field.label === "string" && typeof field.variable === "string" && typeof field.required === "boolean" &&
      ["text", "textarea", "number", "amount", "date", "select", "multiselect"].includes(field.type) &&
      Array.isArray(field.options) && field.options.every((option) => typeof option === "string")) &&
    Array.isArray(form.route) && form.route.every((rule) => rule && typeof rule.id === "string" && typeof rule.title === "string" &&
      ["supervisor", "company-manager", "holding-pair", "ceo", "person", "role"].includes(rule.kind) &&
      ["always", "above-company", "above-group"].includes(rule.when))
}

function validSignature(input: unknown): input is SignatureStrokes {
  return Array.isArray(input) && input.length <= 30 && input.every((stroke) => Array.isArray(stroke) &&
    stroke.length >= 2 && stroke.length <= 500 && stroke.every((point) => Array.isArray(point) && point.length === 2 &&
      point.every((value) => typeof value === "number" && value >= 0 && value <= 1)))
}

async function mutate(stored: Stored, user: User, command: DeskCommand) {
  const data = stored.data
  const directory = makeDirectory(data.organization)
  if (command.type === "save-letter" || command.type === "discard-letter" || command.type === "send") {
    const drafts = data.letterDrafts ?? []
    const ref = command.draft
    const previous = drafts.find((item) => item.ownerId === user.id && item.id === ref?.id)
    if (ref && (!previous || previous.version !== ref.version)) {
      return { error: "پیش‌نویس تغییر کرده است. آن را دوباره از کارتابل باز کنید." }
    }
    if (command.type === "save-letter") {
      if (!directory.companyOrder.includes(command.desk) || !validSubmission({ kind: "correspondence", values: command.values })) {
        return { error: "مشخصات پیش‌نویس معتبر نیست." }
      }
      const draft = {
        id: previous?.id ?? randomUUID(), ownerId: user.id, version: (previous?.version ?? 0) + 1,
        desk: command.desk, values: command.values,
      }
      data.letterDrafts = [draft, ...drafts.filter((item) => item !== previous)]
      return { id: draft.id }
    }
    if (command.type === "discard-letter") {
      if (!previous) return { error: "پیش‌نویس پیدا نشد." }
      data.letterDrafts = drafts.filter((item) => item !== previous)
      return { message: "پیش‌نویس حذف شد." }
    }
  }
  if (command.type === "signature") {
    if (!validSignature(command.strokes)) return { error: "طرح امضا معتبر نیست." }
    data.accountSignatures ??= {}
    if (command.strokes.length) data.accountSignatures[user.id] = command.strokes
    else delete data.accountSignatures[user.id]
    return { message: "امضا ذخیره شد." }
  }
  if (command.type === "send") {
    if (!validSubmission(command.submission)) return { error: "اطلاعات فرم کامل نیست." }
    const prepared = resolveSubmission(data, user, command.submission, directory)
    if (!prepared.ok) return { error: prepared.error }
    if (command.draft) {
      if (prepared.letter.kind !== "correspondence") return { error: "نوع پیش‌نویس با نامه مطابقت ندارد." }
      data.letterDrafts = data.letterDrafts?.filter((item) => item.id !== command.draft?.id || item.ownerId !== user.id)
    }
    const letter = registerLetter(data.letters, prepared.letter)
    data.letters.unshift(letter)
    data.activity.push(letterActivity(letter, user.id, "register", undefined, directory))
    return { id: letter.id }
  }
  if (command.type === "act" || command.type === "revise") {
    const index = data.letters.findIndex((letter) => letter.id === command.id && canReadDeskLetter(letter, user.id))
    if (index < 0) return { error: "نامه در دسترس نیست." }
    const before = data.letters[index]
    const today = tehranDate(new Date())
    if (command.type === "act") {
      if (typeof command.note !== "string" || !["approve", "reject", "return", "acknowledge", "note"].includes(command.action)) return { error: "اقدام معتبر نیست." }
      if (command.action === "note" ? before.status !== "in_progress" : !isActionable(before, user.id) || activeStep(before)?.id !== command.stepId) {
        return { error: "وضعیت نامه تغییر کرده یا هنوز نوبت امضای شما نیست." }
      }
      const result = act(before, user.id, command.action, command.note, today, undefined, directory)
      if (!result.ok) return { error: result.error }
      if (command.action === "approve") {
        const decision = result.letter.steps.find((step) => step.id === command.stepId)?.decisions.at(-1)
        const mark = demoAccounts.find(({ id }) => id === user.id)?.sign
        if (!mark && !data.accountSignatures?.[user.id]?.length) return { error: "ابتدا در پروفایل، امضای خود را ثبت کنید." }
        if (!decision || decision.userId !== user.id) return { error: "امضای این حساب در دسترس نیست." }
        const signature = { name: user.name, title: user.title, mark: mark ?? user.name, serial: randomUUID().slice(0, 8).toUpperCase(), strokes: data.accountSignatures?.[user.id] }
        decision.signature = signature
        const event = result.letter.thread.findLast((entry) => entry.userId === user.id && entry.action === "approve")
        if (event) event.signature = signature
      }
      data.letters[index] = result.letter
      data.activity.push(letterActivity(result.letter, user.id, command.action, before, directory))
      return { message: result.message }
    }
    if (before.requesterId !== user.id || before.status !== "returned") return { error: "این نامه آمادهٔ اصلاح نیست." }
    let patch
    if (typeof command.submission === "string") patch = command.submission
    else {
      if (!validSubmission(command.submission)) return { error: "اطلاعات فرم کامل نیست." }
      const revised = resolveSubmission(data, user, command.submission, directory, before)
      if (!revised.ok) return { error: revised.error }
      patch = revised.letter
    }
    const result = resubmit(before, user.id, patch, today, directory)
    if (!result.ok) return { error: result.error }
    data.letters[index] = result.letter
    data.activity.push(letterActivity(result.letter, user.id, "resubmit", before, directory))
    return { message: result.message }
  }
  if (command.type === "organization") {
    if (!directory.hasPermission(user, "admin")) return { error: "دسترسی مدیریت سامانه لازم است." }
    const issue = await saveDirectory(stored, command.change)
    if (issue) return { error: issue }
    return { message: "تغییرات ذخیره شد." }
  }
  if (command.type === "save-draft" || command.type === "publish-form" || command.type === "discard-draft" || command.type === "remove-form") {
    if ("form" in command && !validFormShape(command.form)) return { error: "ساختار قالب معتبر نیست." }
    const error = updateDeskForm(data, user, command, directory)
    return error ? { error } : { message: "تغییرات ذخیره شد." }
  }
  return { error: "عملیات معتبر نیست." }
}

async function accountId() {
  const token = (await cookies()).get(cookieName)?.value
  if (!token) return undefined
  const session = sessions.get(token)
  if (session && session.expires > Date.now()) return session.userId
  sessions.delete(token)
}

export async function GET(request: Request) {
  try {
    const id = await accountId()
    if (!id) return unauthorized()
    return await ordered(async () => {
      const stored = await readDesk()
      const key = new URL(request.url).searchParams.get("cover")
      if (key !== null) {
        const photo = /^[0-9a-f]{64}$/.test(key) && stored.photos?.[key]
        return photo ? new Response(new Uint8Array(Buffer.from(photo, "base64")), {
          headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
        }) : fail("تصویر پیدا نشد.", 404)
      }
      const { data, revision } = stored
      const user = data.organization.users.find((person) => person.id === id)
      return user ? json({ snapshot: deskSnapshot(data, user, revision) }) : unauthorized()
    })
  } catch (error) {
    console.error(error)
    return fail("کارتابل در دسترس نیست.", 500)
  }
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      request.headers.get("sec-fetch-site") === "cross-site") return fail("درخواست معتبر نیست.", 403)
  try {
    const raw = await request.text()
    if (raw.length > 250_000) return fail("اندازهٔ درخواست بیش از حد مجاز است.", 413)
    const command = JSON.parse(raw) as DeskCommand | { type: "login"; username: string; password: string } | { type: "logout" }
    if (command?.type === "login") {
      if (typeof command.username !== "string" || typeof command.password !== "string") return fail("نام کاربری و گذرواژه را وارد کنید.")
      return ordered(async () => {
        const stored = await readDesk()
        const user = await authenticate(stored, command.username, command.password)
        if (!user) return fail("نام کاربری یا گذرواژه درست نیست.", 401)
        if (stored.revision === 0) { stored.revision = 1; await writeDesk(stored) }
        const jar = await cookies()
        const previous = jar.get(cookieName)?.value
        if (previous) sessions.delete(previous)
        for (const [token, session] of sessions) if (session.expires <= Date.now()) sessions.delete(token)
        const token = randomBytes(32).toString("base64url")
        sessions.set(token, { userId: user.id, expires: Date.now() + lifetime * 1000 })
        const response = json({ snapshot: deskSnapshot(stored.data, user, stored.revision) })
        response.cookies.set(cookieName, token, { httpOnly: true, sameSite: "strict", secure: new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https", path: "/", maxAge: lifetime })
        return response
      })
    }
    if (command?.type === "logout") {
      const token = (await cookies()).get(cookieName)?.value
      if (token) sessions.delete(token)
      const response = json({})
      response.cookies.delete(cookieName)
      return response
    }
    const id = await accountId()
    if (!id) return unauthorized()
    return await ordered(async () => {
      const stored = await readDesk()
      const user = stored.data.organization.users.find((person) => person.id === id)
      if (!user) return unauthorized()
      const result = await mutate(stored, user, command)
      if (result.error) return fail(result.error, 409)
      stored.revision++
      await writeDesk(stored)
      if (command.type === "organization" && command.change.kind === "user" && command.change.password) {
        const token = (await cookies()).get(cookieName)?.value
        for (const [key, session] of sessions) {
          if (session.userId === command.change.user.id && key !== token) sessions.delete(key)
        }
      }
      return json({ ...result, snapshot: deskSnapshot(stored.data, user, stored.revision) })
    })
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) return fail("اطلاعات درخواست معتبر نیست.")
    console.error(error)
    return fail("ثبت عملیات انجام نشد.", 500)
  }
}
