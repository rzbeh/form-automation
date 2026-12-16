import { dateValue, shiftDate, TODAY, tehranDate } from "./dates"
import { correspondenceForm, availableForms, prepareRequest, revisionForm } from "./employee-forms"
import { formActivity, existingLetterActivity, type Activity } from "./activity"
import { namiCompany, type DeskCompany } from "./nami-companies"
import { delegates, originalAccounts, demoAccounts } from "./nami-accounts"
import { networkForms } from "./network-forms"
import { sampleCorrespondence } from "./sample-correspondence"
import { namiScenarios } from "./nami-scenarios"
import { initialOrganization, makeDirectory, type Directory, type Organization, type OrganizationChange, type User } from "./org"
import { canEditForm, publicationIssue } from "./forms"
import { isInvolved } from "./selectors"
import type { DecisionAction, FormTemplate, Letter, LetterKind, PreparedLetter, SignatureStrokes } from "./types"
import { makeStep, registerLetter } from "./workflow"

export { demoAccounts }

export type LetterDraft = {
  id: string
  version: number
  ownerId: string
  desk: string
  values: Record<string, string>
}
export type DraftRef = Pick<LetterDraft, "id" | "version">

export type DeskData = {
  namiSeedVersion?: number
  organization: Organization
  letters: Letter[]
  forms: FormTemplate[]
  formDrafts: FormTemplate[]
  letterDrafts?: LetterDraft[]
  activity: Activity[]
  accountSignatures?: Record<string, SignatureStrokes>
}
export type DeskSnapshot = Omit<DeskData, "accountSignatures"> & { userId: string; revision: number; mySignature: SignatureStrokes }

export type Submission = { kind: LetterKind; formId?: string; values: Record<string, string> }
export type DeskCommand =
  | { type: "signature"; strokes: SignatureStrokes }
  | { type: "send"; submission: Submission; draft?: DraftRef }
  | { type: "save-letter"; desk: string; values: Record<string, string>; draft?: DraftRef }
  | { type: "discard-letter"; draft: DraftRef }
  | { type: "revise"; id: string; submission: Submission | string }
  | { type: "act"; id: string; action: Exclude<DecisionAction, "resubmit">; note: string; stepId?: string }
  | { type: "save-draft" | "publish-form"; form: FormTemplate }
  | { type: "discard-draft" | "remove-form"; id: string }
  | { type: "organization"; change: OrganizationChange }

export function deskOrganization(): Organization {
  const original = initialOrganization()
  const users = originalAccounts.map(({ id }) => ({ ...original.users.find((person) => person.id === id)!, roleId: id === "amirhossein" ? "admin" : "manager" }))
  const companyOrder = originalAccounts.map((account) => account.companyId)
  const organization: Organization = { ...original, users, companyOrder,
    companies: Object.fromEntries(companyOrder.map((id) => [id, namiCompany(id)])),
    companyManager: Object.fromEntries(users.map((user) => [user.companyId, user.id])),
    workflow: { ...makeDirectory(original).workflow, hiddenForms: ["leave", "feed", "vaccine"] },
  }
  addNetworkDesks(organization)
  return organization
}

function addNetworkDesks(organization: Organization) {
  for (const { id, companyId, name, title } of delegates) {
    if (organization.companies[companyId] || organization.users.some((user) => user.id === id)) continue
    organization.companies[companyId] = namiCompany(companyId)
    organization.companyOrder.push(companyId)
    organization.companyManager[companyId] = id
    organization.users.push({ id, companyId, name, title, roleId: "manager", bg: "#dcefed", fg: "#185b58" })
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
  const data: DeskData = { organization, letters, forms: samples.map(({ form }) => form), formDrafts: [], activity: existingLetterActivity(letters) }
  upgradeNamiDesk(data)
  return data
}

// Called inside the desk write queue. Existing correspondence and its signed
// snapshots stay intact, even if an administrator later removes a seed form.
export function upgradeNamiDesk(data: DeskData): boolean {
  const version = data.namiSeedVersion ?? 0
  if (version >= 4) return false
  const ceo = data.organization.users.find((person) => person.id === "amirhossein")
  if (ceo?.name === "امیرحسین نامی") ceo.name = "جعفر میرزایی"
  data.namiSeedVersion = 4
  if (version === 3) return true
  if (version < 2) upgradeCompanyForms(data, version)

  const directory = makeDirectory(data.organization)
  const today = tehranDate(new Date())
  const added: Letter[] = []
  for (const sample of sampleCorrespondence) {
    const sender = directory.userById(directory.companyManager[sample.from])
    const recipient = directory.userById(directory.companyManager[sample.to])
    if (sender?.companyId !== sample.from || recipient?.companyId !== sample.to) continue
    const values = {
      company: sample.to, recipient: recipient.id, subject: sample.subject,
      body: "با سلام و احترام،\n" + sample.body + "\nبا سپاس\n" + sender.name,
      needed: dateValue(shiftDate(today, 3)),
    }
    const result = prepareDeskRequest(correspondenceForm, sender, values, directory, today)
    if (!result.ok) throw new Error(result.error)
    added.push(registerLetter([...data.letters, ...added], result.letter))
  }
  data.letters.push(...added)
  data.activity.push(...existingLetterActivity(added))
  return true
}

function upgradeCompanyForms(data: DeskData, version: number) {
  const { organization } = data
  addNetworkDesks(organization)
  const legacy = initialOrganization().companies
  const accounts = new Map<DeskCompany, User>()
  for (const account of demoAccounts) {
    const person = organization.users.find((user) => user.id === account.id)
    const id = account.companyId
    if (!person || person.companyId !== id) continue
    const company = organization.companies[id]
    if (!company) continue
    const next = namiCompany(id)
    if (version < 1 && company.name === legacy[id]?.name && company.full === legacy[id].full) {
      organization.companies[id] = { ...company, ...next, place: company.place === legacy[id].place ? next.place : company.place }
    } else if (company.name !== next.name || company.full !== next.full) continue
    accounts.set(id, person)
  }

  const directory = makeDirectory(organization)
  const today = tehranDate(new Date())
  const previous = version < 1 ? namiScenarios(today) : []
  for (const sample of [...previous, ...networkForms(today)]) {
    const author = accounts.get(sample.from)
    const signers = sample.to.map((id) => accounts.get(id)).filter((user): user is User => !!user)
    if (!author || signers.length !== sample.to.length) continue
    if ([...data.forms, ...data.formDrafts].some((form) => form.id === sample.id) ||
        data.letters.some((letter) => letter.templateSnapshot?.id === sample.id)) continue
    const form = recurringForm(sample.id, sample.title, author, signers)
    form.fields = sample.fields
    form.body = "با سلام و احترام،\n" + sample.text + "\nبا سپاس\n{{نام}} · {{سمت}}"
    const prepared = prepareDeskRequest({ kind: "custom", template: form, title: form.title, description: "", fields: form.fields }, author, sample.values, directory, today)
    if (!prepared.ok) throw new Error(prepared.error)
    data.forms.push(form)
    if ("example" in sample && !sample.example) continue
    const letter = registerLetter(data.letters, prepared.letter)
    data.letters.push(letter)
    data.activity.push(...existingLetterActivity([letter]))
  }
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
  const letterDrafts = data.letterDrafts?.filter((draft) => draft.ownerId === user.id) ?? []
  return { organization: data.organization, letters, forms, formDrafts, letterDrafts, activity, userId: user.id, revision, mySignature: data.accountSignatures?.[user.id] ?? [] }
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
      const issue = publicationIssue(form, directory)
      if (issue) return issue.message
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
