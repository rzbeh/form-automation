import { TODAY, tehranDate } from "./dates"
import { correspondenceForm, availableForms, prepareRequest, revisionForm } from "./employee-forms"
import { formActivity, existingLetterActivity, type Activity } from "./activity"
import { initialOrganization, makeDirectory, type Directory, type Organization, type OrganizationChange, type User } from "./org"
import { canEditForm, validateForm } from "./forms"
import { isInvolved } from "./selectors"
import type { DecisionAction, FormTemplate, Letter, LetterKind, PreparedLetter, SignatureStrokes } from "./types"
import { makeStep, registerLetter } from "./workflow"

export const demoAccounts = [
  { id: "reza", username: "farm", password: "Farm-4178", name: "رضا مرادی", company: "مجتمع گوشتی", sign: "ر. مرادی" },
  { id: "bahram", username: "feed", password: "Feed-4178", name: "بهرام قاسمی", company: "کارخانه خوراک", sign: "ب. قاسمی" },
  { id: "hatch-manager", username: "hatch", password: "Hatch-4178", name: "پویا رستمی", company: "جوجه‌کشی", sign: "پ. رستمی" },
  { id: "javad", username: "plant", password: "Plant-4178", name: "جواد صالحی", company: "کشتارگاه", sign: "ج. صالحی" },
  { id: "amirhossein", username: "holding", password: "Holding-4178", name: "امیرحسین نامی", company: "ستاد هلدینگ", sign: "ا. نامی" },
] as const

export type DeskData = {
  organization: Organization
  letters: Letter[]
  forms: FormTemplate[]
  formDrafts: FormTemplate[]
  activity: Activity[]
  accountSignatures?: Record<string, SignatureStrokes>
}
export type DeskSnapshot = Omit<DeskData, "accountSignatures"> & { userId: string; revision: number; mySignature: SignatureStrokes }

export type Submission = { kind: LetterKind; formId?: string; values: Record<string, string> }
export type DeskCommand =
  | { type: "signature"; strokes: SignatureStrokes }
  | { type: "send"; submission: Submission }
  | { type: "revise"; id: string; submission: Submission | string }
  | { type: "act"; id: string; action: Exclude<DecisionAction, "resubmit">; note: string; stepId?: string }
  | { type: "save-draft" | "publish-form"; form: FormTemplate }
  | { type: "discard-draft" | "remove-form"; id: string }
  | { type: "organization"; change: OrganizationChange }

export function deskOrganization(): Organization {
  const original = initialOrganization()
  const users = demoAccounts.map(({ id }) => ({ ...original.users.find((person) => person.id === id)!, roleId: id === "amirhossein" ? "admin" : "manager" }))
  const companyOrder = users.map((user) => user.companyId)
  return { ...original, users, companyOrder,
    companies: Object.fromEntries(companyOrder.map((id) => [id, original.companies[id]])),
    companyManager: Object.fromEntries(users.map((user) => [user.companyId, user.id])),
    workflow: { ...makeDirectory(original).workflow, hiddenForms: ["leave", "feed", "vaccine"] },
  }
}

function recurringForm(id: string, title: string, author: User, signers: User[]): FormTemplate {
  return {
    id, title, summary: title, ownerId: author.id, companyId: author.companyId,
    body: "با سلام و احترام،\n{{شرح}}\nبا سپاس\n{{نام}} · {{سمت}}",
    fields: [{ id: "شرح", variable: "شرح", label: "شرح درخواست", type: "textarea", required: true, options: [] }],
    route: signers.map((signer) => ({ id: signer.id, kind: "person", userId: signer.id, title: `امضای ${signer.title}`, when: "always" })),
  }
}

export function freshDesk(): DeskData {
  const organization = deskOrganization()
  const [farm, feed, hatch, plant, holding] = organization.users
  const samples = [
    { form: recurringForm("delivery-permit", "درخواست هماهنگی انتقال محموله", farm, [feed, plant, holding]), author: farm,
      text: "خواهشمند است برنامهٔ انتقال محمولهٔ مجتمع را بررسی و برای هماهنگی واحدهای مربوط تأیید فرمایید." },
    { form: recurringForm("stock-check", "درخواست تأیید رسید انبار", hatch, [farm, feed]), author: hatch,
      text: "خواهشمند است شمارهٔ رسید محمولهٔ تحویلی را بررسی و نتیجه را در همین پرونده ثبت فرمایید." },
    { form: recurringForm("delivery-report", "ارسال گزارش دریافت محموله", plant, [holding]), author: plant,
      text: "گزارش دریافت محموله جهت بررسی و ثبت در دفتر مرکزی ارسال می‌شود." },
  ]
  const directory = makeDirectory(organization)
  const letters: Letter[] = []
  for (const { form, author, text } of samples) {
    const prepared = prepareDeskRequest({ kind: "custom", template: form, title: form.title, description: "", fields: form.fields }, author, { شرح: text }, directory, TODAY)
    if (!prepared.ok) throw new Error(prepared.error)
    letters.push(registerLetter(letters, { ...prepared.letter, title: form.title }))
  }
  return { organization, letters, forms: samples.map(({ form }) => form), formDrafts: [], activity: existingLetterActivity(letters) }
}

export function canReadDeskLetter(letter: Letter, userId: string) {
  return isInvolved(letter, userId)
}

export function deskSnapshot(data: DeskData, user: User, revision: number): DeskSnapshot {
  const directory = makeDirectory(data.organization)
  const letters = data.letters.filter((letter) => canReadDeskLetter(letter, user.id))
  const forms = data.forms.filter((form) => form.companyId === "all" || form.companyId === user.companyId || canEditForm(user, form, directory))
  const formDrafts = data.formDrafts.filter((form) => canEditForm(user, form, directory))
  const visibleLetters = new Set(letters.map(({ id }) => id))
  const visibleForms = new Set([...forms, ...formDrafts].map(({ id }) => id))
  const activity = data.activity.filter((event) => event.subject === "letter" ? visibleLetters.has(event.subjectId) :
    event.subject === "form" ? visibleForms.has(event.subjectId) : event.actorId === user.id)
  return { organization: data.organization, letters, forms, formDrafts, activity, userId: user.id, revision, mySignature: data.accountSignatures?.[user.id] ?? [] }
}

export function prepareDeskRequest(form: Parameters<typeof prepareRequest>[0], user: User, values: Record<string, string>, directory: Directory, today = tehranDate(new Date())) {
  const result = prepareRequest(form, user, values, today, directory)
  if (result.ok && form.kind === "correspondence") {
    result.letter.steps = result.letter.steps.flatMap((step) => step.assigneeIds.map((id) =>
      makeStep(`sign-${id}`, `امضای ${directory.actorName(id)}`, "sequential", [id])))
  }
  return result
}

export function submissionOf(letter: PreparedLetter): Submission {
  return { kind: letter.kind, formId: letter.templateSnapshot?.id, values: letter.requestValues ?? {} }
}

export function resolveSubmission(data: DeskData, user: User, input: Submission, directory: Directory, previous?: Letter) {
  const form = previous ? revisionForm(previous, user, data.forms)?.form : input.kind === "correspondence" ? correspondenceForm :
    availableForms(user, data.forms, directory).find((item) => item.kind === input.kind && (item.kind !== "custom" || item.template.id === input.formId))
  if (!form || form.kind !== input.kind) return { ok: false, error: "این قالب برای حساب شما در دسترس نیست." } as const
  return prepareDeskRequest(form, previous ? { ...user, companyId: previous.companyId } : user, input.values, directory)
}

export function updateDeskForm(data: DeskData, user: User, command: Extract<DeskCommand, { type: "save-draft" | "publish-form" | "discard-draft" | "remove-form" }>, directory: Directory) {
  const id = "form" in command ? command.form.id : command.id
  const published = data.forms.find((form) => form.id === id)
  const draft = data.formDrafts.find((form) => form.id === id)
  const previous = draft ?? published
  if (previous && !canEditForm(user, previous, directory)) return "دسترسی ویرایش این قالب را ندارید."
  if ("form" in command) {
    const form = { ...command.form, ownerId: previous?.ownerId ?? user.id }
    if ((form.companyId !== "all" && !directory.companies[form.companyId]) || !canEditForm(user, form, directory)) return "دسترسی ویرایش این قالب را ندارید."
    if (command.type === "publish-form") {
      const issue = validateForm(form, directory)
      if (issue) return issue
      data.forms = [form, ...data.forms.filter((item) => item.id !== id)]
      data.formDrafts = data.formDrafts.filter((item) => item.id !== id)
      data.activity.push(formActivity(published ? "republish" : "publish", user, form, published, directory))
    } else {
      data.formDrafts = [form, ...data.formDrafts.filter((item) => item.id !== id)]
    }
  } else if (previous) {
    data.formDrafts = data.formDrafts.filter((item) => item.id !== id)
    if (command.type === "remove-form") data.forms = data.forms.filter((item) => item.id !== id)
    data.activity.push(formActivity(command.type === "remove-form" ? "remove" : "discard", user, previous, undefined, directory))
  }
}
