import assert from "node:assert/strict"
import test from "node:test"
import { TODAY, daysInclusive, parseDateValue, shiftDate, weekdayIndex } from "./dates"
import { deskSnapshot, freshDesk, prepareDeskRequest, updateDeskForm } from "./desk"
import { fileTemplate, initialForms, prepareTemplate, publicationIssue, renderTemplate, rulesForForm, stepsForForm, validateForm } from "./forms"
import { correspondenceForm, availableForms, changeDestination, inputErrors, prepareRequest, revisionForm } from "./employee-forms"
import { addSuggestedField, addWrittenQuestion, adoptSeedPolicy, blankForm, copyForm, exampleValues, deleteQuestion, moveQuestion, newPresetDraft, sampleForm, startFromPreset, starters, suggestedFields, updateQuestion, withApprovalRoute } from "./form-builder"
import { changeOrganization, initialOrganization, makeDirectory, userById } from "./org"
import { isActionable } from "./selectors"
import { act, registerLetter, resubmit } from "./workflow"
import { letterIdentity } from "./identity"
import { initialLetters } from "./seed"

test("a filed custom request reopens with its original answers and policy after the template is removed", () => {
  const template = initialForms().find((item) => item.id === "repair")!
  const answers = { سالن: "دو", شرح: "خرابی تجهیزات سالن", مبلغ: "860000000" }
  const sent = fileTemplate([], template, "sara", answers, TODAY)
  assert.ok(sent.ok)
  const author = userById("sara")!
  const edit = revisionForm(sent.letter, author, [])
  assert.ok(edit)
  assert.deepEqual(edit.values, answers)
  const revised = prepareRequest(edit.form, author, { ...edit.values, مبلغ: "450000000" })
  assert.ok(revised.ok)
  assert.equal(revised.letter.amount, 450_000_000)
  assert.ok(revised.letter.body.includes("۴۵۰ میلیون تومان"))
  assert.ok(revised.letter.steps.some((s) => s.id === "holding"))
  assert.ok(!revised.letter.steps.some((s) => s.id === "ceo"))
})

test("letter identity reads company, then person, then kind", () => {
  const leave = initialLetters().find((item) => item.id === "leave-sara")
  assert.ok(leave)
  const parts = letterIdentity(leave)
  assert.equal(`${parts.company}.${parts.person}.${parts.kind}`, "مجتمع گوشتی.سارا کیانی.مرخصی")
})

test("template variables fill the letter text", () => {
  const text = renderTemplate("{{شرکت}}.{{نام}}.{{سالن}}", {
    شرکت: "مجتمع گوشتی",
    نام: "رضا مرادی",
    سالن: "۲",
  })
  assert.equal(text, "مجتمع گوشتی.رضا مرادی.۲")
})

test("a custom repair stays inside the farm until the amount crosses the company ceiling", () => {
  const form = initialForms().find((item) => item.id === "repair")
  assert.ok(form)
  const under = stepsForForm(form, "sara", 50_000_000)
  assert.equal(under.some((step) => step.assigneeIds.includes("homayoun")), false)
  assert.equal(under[0]?.assigneeIds[0], "reza")
  assert.equal(under[1]?.assigneeIds[0], "kamran")

  const over = stepsForForm(form, "sara", 250_000_000)
  assert.equal(over.some((step) => step.id === "holding" && step.mode === "parallel"), true)
  assert.equal(over.some((step) => step.assigneeIds.includes("amirhossein")), false)

  const group = stepsForForm(form, "sara", 860_000_000)
  assert.equal(group.some((step) => step.id === "ceo"), true)
})

test("filing a repair request renders the company into the body and opens on the supervisor", () => {
  const form = initialForms().find((item) => item.id === "repair")
  assert.ok(form)
  const result = fileTemplate([], form, "sara", { سالن: "۲", شرح: "هیتر سالن روشن نمی‌شود", مبلغ: "80000000" }, TODAY)
  assert.equal(result.ok, true)
  if (!result.ok) return
  assert.equal(result.letter.companyId, "farm")
  assert.match(result.letter.body, /مجتمع گوشتی/)
  assert.match(result.letter.body, /سالن ۲/)
  assert.equal(result.letter.steps[0]?.status, "active")
  assert.equal(result.letter.steps[0]?.assigneeIds[0], "reza")
  assert.equal(result.letter.formTitle, "تعمیر اضطراری سالن")
})

test("a slaughter form is closed to the farm", () => {
  const form = initialForms().find((item) => item.id === "petty")
  assert.ok(form)
  const result = fileTemplate([], form, "sara", { شرح: "تیغه", مبلغ: "20000000", روز: "18" }, TODAY)
  assert.equal(result.ok, false)
})

test("reviewing prepares a letter without registering it or activating an approval", () => {
  const user = userById("kamran")!
  const choices = availableForms(user, initialForms())
  const feed = choices.find((form) => form.kind === "feed")!
  const values = { tons: "۲٫۵", needed: "18", amount: "۸۶۰٬۰۰۰٬۰۰۰", note: "تأمین دان برای سالن دو" }
  const result = prepareRequest(feed, user, values)
  assert.ok(result.ok)
  assert.equal("code" in result.letter, false)
  assert.equal(result.letter.steps.some((step) => step.status === "active"), false)
  assert.equal(result.letter.quantity, "2.5 تن")
  assert.equal(result.letter.amount, 860_000_000)
  assert.ok(result.letter.steps.some((step) => step.id === "ceo"))
  const existing = initialLetters()
  const sent = registerLetter(existing, result.letter)
  assert.equal(sent.body, result.letter.body)
  assert.deepEqual(sent.steps.map((step) => step.assigneeIds), result.letter.steps.map((step) => step.assigneeIds))
  assert.equal(sent.steps[0]?.status, "active")
  assert.ok(!existing.some((item) => item.code === sent.code || item.id === sent.id))
  assert.ok(inputErrors(feed, { ...values, amount: "-۵۰" }).amount)
})

test("a template review preserves answers omitted from the letter text and allows an empty optional date", () => {
  const template = initialForms().find((form) => form.id === "repair")!
  template.fields.push({ id: "date", variable: "بازدید", label: "تاریخ بازدید", type: "date", required: false, options: [] })
  template.fields.push({ id: "contact", variable: "تماس", label: "راه تماس", type: "text", required: false, options: [] })
  const result = prepareTemplate(template, "reza", { سالن: "۲", شرح: "تعمیر فن سالن", مبلغ: "100000", تماس: "داخلی ۴۲" }, TODAY)
  assert.ok(result.ok)
  assert.deepEqual(result.letter.additionalFields, [{ label: "تاریخ بازدید", value: "—" }, { label: "راه تماس", value: "داخلی ۴۲" }])
  assert.equal(registerLetter([], result.letter).body, result.letter.body)
})

test("each starter produces a ready-to-preview draft for the manager's company", () => {
  for (const managerId of ["kamran", "javad", "bahram", "amirhossein"]) {
    const manager = userById(managerId)!
    for (const { kind } of starters) {
      const form = startFromPreset(kind, manager)
      assert.equal(form.companyId, manager.companyId)
      assert.equal(validateForm(form), null)
      assert.ok(prepareTemplate(form, manager.id, exampleValues(form, 145_000_000), TODAY).ok)
    }
  }
})

test("a blank company form becomes a request with the manager's questions and signers", () => {
  const draft = { ...blankForm(userById("bahram")!), title: "درخواست انتقال تجهیزات" }
  assert.ok(validateForm(draft))
  const question = { label: "محل تحویل", type: "select" as const, required: true, options: ["انبار", " انبار "] }
  assert.equal(addWrittenQuestion(draft, question), draft)
  const location = addWrittenQuestion(draft, { ...question, options: [...question.options, "خط تولید"] })
  const form = addWrittenQuestion(location, { label: "توضیحات", type: "textarea", required: false, options: [] })
  form.policy = undefined
  form.route = [{ id: "destination", kind: "person", when: "always", title: "امضای کشتارگاه", userId: "javad" }]
  assert.equal(validateForm(form), null)
  const employee = userById("feed-office")!
  const choice = availableForms(employee, [form]).find((item) => item.kind === "custom")
  assert.ok(choice)
  assert.deepEqual(choice.fields[0].options, ["انبار", "خط تولید"])
  assert.equal(availableForms(userById("sara")!, [form]).some((item) => item.kind === "custom"), false)
  assert.equal(prepareRequest(choice, employee, {}).ok, false)
  const sent = fileTemplate([], form, employee.id, { [choice.fields[0].variable]: "انبار" }, TODAY)
  assert.ok(sent.ok)
  assert.match(sent.letter.body, /محل تحویل: انبار/)
  assert.ok(isActionable(sent.letter, "javad"))
})

test("copying repair and adding equipment preserves the original and uses real approval rules", () => {
  const original = initialForms().find((f) => f.id === "repair")!
  const copied = copyForm(original, userById("kamran")!)
  assert.notEqual(original.id, copied.id)
  const equipment = suggestedFields(copied).find((f) => f.label === "نام دستگاه")!
  const draft = addSuggestedField(copied, equipment)
  assert.equal(addSuggestedField(draft, equipment), draft)
  assert.equal(original.fields.length, 3)
  assert.equal(original.body.includes("{{دستگاه}}"), false)
  const added = draft.fields.find((f) => f.variable === equipment.variable)!
  assert.deepEqual(deleteQuestion(draft, added), copied)
  for (const [amount, groups] of [[145_000_000, 2], [200_000_000, 2], [250_000_000, 3], [500_000_001, 4]]) {
    const result = prepareTemplate(draft, "sara", exampleValues(draft, amount), TODAY)
    assert.ok(result.ok)
    assert.match(result.letter.body, /نام دستگاه: هواکش سالن ۲/)
    assert.equal(result.letter.steps.length, groups)
    assert.equal(result.letter.steps[0].status, "waiting")
  }
})

test("legacy customized routes survive copying, including edits to a seed form", () => {
  const original = initialForms().find((f) => f.id === "repair")!
  const legacy = { ...original, policy: undefined, route: rulesForForm(original).map((r) => ({ ...r, id: "repair-" + r.id })) }
  assert.equal(adoptSeedPolicy(legacy).policy, "expense")
  legacy.route[0].title = "تأیید محلی"
  assert.equal(adoptSeedPolicy(legacy), legacy)
  const copied = copyForm(legacy, userById("kamran")!)
  copied.route[0].title = "مسیر تازه"
  assert.equal(copied.policy, undefined)
  assert.equal(legacy.route[0].title, "تأیید محلی")
})

test("the leave starter includes a selected cover in the letter and checks the date order", () => {
  const leave = startFromPreset("leave", userById("kamran")!)
  const draft = addSuggestedField(leave, suggestedFields(leave).find((f) => f.variable === "جایگزین")!)
  const values = exampleValues(draft, 0)
  const result = prepareTemplate(draft, "sara", values, TODAY)
  assert.ok(result.ok)
  assert.match(result.letter.body, /نام همکار جایگزین: رضا مرادی/)
  assert.deepEqual(result.letter.steps.map((s) => s.assigneeIds), [["reza"], ["kamran"]])
  assert.equal(prepareTemplate(draft, "sara", { ...values, پایان: "۱۶" }, TODAY).ok, false)
})

test("employees send letters within and across companies and revise a returned letter", () => {
  const author = userById("feed-office")!
  const values = { company: "slaughter", recipient: "javad", subject: "هماهنگی ارسال", body: "زمان دریافت بار را اعلام کنید.", needed: "18" }
  const prepared = prepareRequest(correspondenceForm, author, values)
  assert.ok(prepared.ok)
  const sent = registerLetter([], prepared.letter)
  assert.equal(sent.companyId, "feed")
  assert.equal(isActionable(sent, "javad"), true)
  assert.equal(isActionable(sent, author.id), false)
  assert.equal(act(sent, "javad", "approve", "", TODAY).ok, false)
  const returned = act(sent, "javad", "return", "زمان ارسال مشخص شود.", TODAY)
  assert.ok(returned.ok)
  const edit = revisionForm(returned.letter, author, [])
  assert.deepEqual(edit?.values, values)
  const revised = prepareRequest(correspondenceForm, author, { ...values, body: "ارسال برای ساعت هشت هماهنگ شده است." })
  assert.ok(revised.ok)
  const again = resubmit(returned.letter, author.id, revised.letter, TODAY)
  assert.ok(again.ok)
  const reply = act(again.letter, "javad", "approve", "دریافت بار هماهنگ شد.", TODAY)
  assert.ok(reply.ok)
  assert.equal(reply.letter.status, "done")
  assert.equal(reply.letter.code, sent.code)
  assert.equal(reply.letter.thread.at(-1)?.text, "دریافت بار هماهنگ شد.")
  assert.equal(prepareRequest(correspondenceForm, author, { ...values, company: "feed" }).ok, false)
  assert.equal(prepareRequest(correspondenceForm, author, { ...values, company: "feed", recipient: "bahram" }).ok, true)
})

test("a farm form follows its published signer order across company desks", () => {
  const template = startFromPreset("general", userById("kamran")!)
  template.policy = undefined
  template.route = [
    { id: "farm", title: "امضای مجتمع", kind: "person", when: "always", userId: "kamran" },
    { id: "office", title: "امضای دفتر مرکزی", kind: "person", when: "always", userId: "mina" },
  ]
  const filed = fileTemplate([], template, "sara", { شرح: "هماهنگی انتقال تجهیزات" }, TODAY)
  assert.ok(filed.ok)
  assert.ok(!isActionable(filed.letter, "mina"))
  const signed = act(filed.letter, "kamran", "approve", "", TODAY)
  assert.ok(signed.ok)
  assert.ok(isActionable(signed.letter, "mina"))
})

test("published role routes resolve within the chosen unit and keep filed assignees stable", () => {
  const organization = initialOrganization()
  const base = makeDirectory(organization)
  const role = { id: "dispatch-reviewer", name: "بازبین پخش", permissions: [] }
  const clerk = { ...base.userById("dispatch")!, roleId: role.id }
  const partner = { ...base.userById("sales-orders")!, roleId: role.id }
  const outsider = { ...base.userById("farm-store")!, roleId: role.id }
  const directory = makeDirectory({
    ...organization, roles: [...base.roles, role],
    users: base.users.map((user) => [clerk, partner, outsider].find((member) => member.id === user.id) ?? user),
  })
  const form = { ...startFromPreset("general", base.userById("kamran")!), policy: undefined,
    route: [{ id: "dispatch", title: "تأیید پخش", kind: "role", when: "always", roleId: role.id, companyId: "distribution" }] } as const
  const editable = { ...form, route: [...form.route] }
  const prepared = prepareTemplate(editable, "sara", { شرح: "بررسی آماده بودن بار" }, TODAY, directory)
  assert.ok(prepared.ok)
  const filed = registerLetter([], prepared.letter)
  assert.equal(filed.steps[0].mode, "parallel")
  assert.deepEqual(filed.steps[0].assigneeIds, [partner.id, clerk.id])
  const renamed = changeOrganization(directory, { kind: "user", user: { ...clerk, roleId: "employee" } })
  assert.notEqual(typeof renamed, "string")
  if (typeof renamed === "string") return
  const step = stepsForForm(editable, "sara", null, makeDirectory(renamed))[0]
  assert.deepEqual(step.assigneeIds, [partner.id])
  assert.ok(isActionable(filed, clerk.id))
  const wronglyScoped = { ...editable, route: [{ ...editable.route[0], companyId: "hatchery" }] }
  assert.ok(validateForm(wronglyScoped, directory))
})

test("only future forms use the configurable finance ceilings and the last administrator stays assigned", () => {
  const organization = initialOrganization()
  const admin = organization.roles.find((role) => role.id === "admin")!
  assert.equal(typeof changeOrganization(organization, { kind: "role", role: { ...admin, permissions: [] } }), "string")
  const configured = changeOrganization(organization, { kind: "workflow", settings: {
    companyCeiling: 100_000_000, groupCeiling: 300_000_000, hiddenForms: ["feed"],
  } })
  assert.notEqual(typeof configured, "string")
  if (typeof configured === "string") return
  const directory = makeDirectory(configured)
  assert.ok(!availableForms(directory.userById("kamran")!, [], directory).some((form) => form.kind === "feed"))
  const repair = initialForms().find((form) => form.id === "repair")!
  assert.ok(!stepsForForm(repair, "sara", 150_000_000).some((step) => step.id === "holding"))
  assert.ok(stepsForForm(repair, "sara", 150_000_000, directory).some((step) => step.id === "holding"))
})

test("editing or deleting an existing question updates its references without damaging other fields", () => {
  const draft = startFromPreset("general", userById("kamran")!)
  const field = draft.fields[0]
  draft.body += "\n" + field.label + ": {{شرح}}\n{{نام}} در بخش {{شرکت}}"
  const revised = updateQuestion(draft, field, { ...field, variable: "جزئیات", label: "جزئیات درخواست" })
  assert.equal(revised.fields[0].id, field.id)
  assert.ok(revised.body.includes("جزئیات درخواست: {{جزئیات}}"))
  assert.ok(!revised.body.includes("{{شرح}}"))
  const removed = deleteQuestion(revised, revised.fields[0])
  assert.ok(!removed.body.includes("{{جزئیات}}"))
  assert.ok(removed.body.includes("{{نام}} در بخش {{شرکت}}"))
})

test("searchable multiple-choice answers preserve all selected values and reject unknown options", () => {
  const author = userById("sara")!
  const editor = userById("kamran")!
  const template = addWrittenQuestion(startFromPreset("general", editor), {
    label: "واحدهای مقصد", required: true, type: "multiselect", options: ["کنترل، کیفیت", "فروش و پخش"],
  })
  const field = template.fields.at(-1)!
  const values = { شرح: "ارسال مدارک تحویل", [field.variable]: JSON.stringify(field.options) }
  const choice = availableForms(author, [template]).find((form) => form.kind === "custom")!
  assert.deepEqual(inputErrors(choice, values), {})
  const prepared = prepareRequest(choice, author, values, TODAY)
  assert.ok(prepared.ok)
  assert.ok(prepared.letter.body.includes("کنترل، کیفیت، فروش و پخش"))
  const registered = registerLetter([], prepared.letter)
  assert.equal(registered.requestValues?.[field.variable], values[field.variable])
  for (const invalid of ["[]", '["مقصد نامعتبر"]', '["فروش و پخش","فروش و پخش"]']) {
    assert.ok(inputErrors(choice, { ...values, [field.variable]: invalid })[field.variable])
    assert.equal(prepareTemplate(template, author.id, { ...values, [field.variable]: invalid }, TODAY).ok, false)
  }
})

test("one letter reaches all selected recipients across companies and waits for every reply", () => {
  const author = userById("feed-office")!
  const values = {
    company: '["farm","slaughter"]', recipient: '["reza","kamran","javad"]',
    subject: "هماهنگی ارسال", body: "زمان دریافت بار را اعلام کنید.", needed: "18",
  }
  assert.deepEqual(inputErrors(correspondenceForm, values), {})
  const ready = prepareRequest(correspondenceForm, author, values)
  assert.ok(ready.ok)
  assert.deepEqual(ready.letter.additionalFields, [
    { label: "مجتمع گوشتی", value: "رضا مرادی، کامران شریفی" },
    { label: "کشتارگاه", value: "جواد صالحی" },
  ])
  let sent = registerLetter([], ready.letter)
  const code = sent.code
  const recipients = ["reza", "kamran", "javad"]
  assert.ok(recipients.every((recipient) => isActionable(sent, recipient)))
  for (const [index, recipient] of recipients.entries()) {
    const reply = act(sent, recipient, "approve", "هماهنگی انجام شد.", TODAY)
    assert.ok(reply.ok)
    sent = reply.letter
    assert.equal(sent.code, code)
    assert.equal(sent.status, index === recipients.length - 1 ? "done" : "in_progress")
    assert.equal(isActionable(sent, recipient), false)
  }
  for (const invalid of ['["reza"]', '["reza","javad","feed-office"]', '["reza","javad","reza"]', '["javad",']) {
    assert.equal(prepareRequest(correspondenceForm, author, { ...values, recipient: invalid }).ok, false)
  }
})

test("unfinished correspondence belongs only to its author, including across company desks", () => {
  const data = freshDesk()
  const [farm, feed] = data.organization.users
  data.letterDrafts = [{ id: "draft", ownerId: farm.id, desk: feed.companyId, version: 1, values: { subject: "پیش‌نویس خصوصی" } }]
  for (const user of data.organization.users) {
    assert.deepEqual(deskSnapshot(data, user, 1).letterDrafts, user.id === farm.id ? data.letterDrafts : [])
  }
})

test("changing destinations keeps only the relevant signers in the chosen order", () => {
  const directory = makeDirectory(freshDesk().organization)
  const user = directory.userById("reza")!
  const values = changeDestination({
    recipient: '["javad","amirhossein","bahram"]', subject: "پیگیری درخواست",
    body: "زمان دریافت بار را اعلام کنید.", needed: "۱۴۰۵/۱۰/۲۲",
  }, '["feed","slaughter"]', directory)
  const result = prepareDeskRequest(correspondenceForm, user, values, directory, TODAY)
  assert.ok(result.ok)
  assert.deepEqual(result.letter.steps.map((step) => step.assigneeIds), [["javad"], ["bahram"]])
  assert.deepEqual(result.letter.deadline, { y: 1405, m: 10, d: 22 })
})

test("reordering generated answers preserves the handwritten lines in a template", () => {
  let form = blankForm(userById("kamran")!)
  for (const label of ["نام کالا", "تعداد"]) {
    form = addWrittenQuestion(form, { label, type: "text", required: true, options: [] })
  }
  const [intro, first, second] = form.body.split("\n")
  form.body = [intro, first, "با احترام", second].join("\n")
  const moved = moveQuestion(form, 1, -1)
  assert.deepEqual(moved.body.split("\n"), [intro, second, "با احترام", first])
  assert.deepEqual(moved.fields.map((field) => field.label), ["تعداد", "نام کالا"])
})

test("the letter starter places the subject once on the letterhead", () => {
  const form = startFromPreset("letter", userById("kamran")!)
  const result = prepareTemplate(form, "sara", { موضوع: "پیگیری پرونده", متن: "خواهشمندم نتیجه را اعلام فرمایید." }, TODAY)
  assert.ok(result.ok)
  assert.equal(result.letter.title, "پیگیری پرونده")
  assert.doesNotMatch(result.letter.body, /پیگیری پرونده/)
  assert.deepEqual(result.letter.additionalFields, [])
})

test("Persian dates support older requests, leap days, month changes and ordered leave ranges", () => {
  assert.deepEqual(parseDateValue("۱۴"), TODAY)
  assert.equal(weekdayIndex(TODAY), 0)
  assert.equal(parseDateValue("۱۴۰۵/۰۹/۳۱"), null)
  const first = parseDateValue("1403/12/30")!
  const last = parseDateValue("1404/01/02")!
  assert.equal(daysInclusive(first, last), 3)
  assert.deepEqual(shiftDate(first, 2), last)
  const form = startFromPreset("leave", userById("kamran")!)
  const values = { نوع: "استحقاقی", شروع: "۱۴۰۵/۰۹/۳۰", پایان: "۱۴۰۵/۱۰/۰۲" }
  assert.ok(prepareTemplate(form, "sara", values, TODAY).ok)
  assert.equal(prepareTemplate(form, "sara", { ...values, پایان: "۱۴۰۵/۰۸/۳۰" }, TODAY).ok, false)
})

test("a custom route with no eligible signers never falls back to an unrelated manager", () => {
  const directory = makeDirectory(freshDesk().organization)
  const user = directory.userById("reza")!
  const form = startFromPreset("letter", user)
  form.policy = undefined
  form.route = [{ id: "sender", kind: "person", userId: user.id, title: "امضا", when: "always" }]
  assert.deepEqual(stepsForForm(form, user.id, null, directory), [])
  assert.equal(prepareTemplate(form, user.id, exampleValues(form, 0), TODAY, directory).ok, false)
})

test("builder drafts can preview questions before choosing signers but cannot be sent without a route", () => {
  const directory = makeDirectory(freshDesk().organization)
  const author = directory.userById("amirhossein")!
  assert.deepEqual(rulesForForm(blankForm(author)), [])
  for (const { kind } of starters) {
    const form = newPresetDraft(kind, author)
    assert.deepEqual(rulesForForm(form), [])
    const preview = sampleForm(form, directory, TODAY, author.id, {}, 1)
    assert.ok(preview.result?.ok)
    assert.deepEqual(preview.result.letter.steps, [])
    assert.match(validateForm(form, directory)!, /امضاکننده/)
    assert.equal(prepareTemplate(form, author.id, preview.values, TODAY, directory).ok, false)
  }
})

test("editing a legacy expense route makes the chosen order authoritative without altering the original", () => {
  const directory = makeDirectory(freshDesk().organization)
  const author = directory.userById("amirhossein")!
  const original = startFromPreset("purchase", author)
  const form = withApprovalRoute(original, ["javad", "bahram"].map((userId) => ({
    id: userId, title: directory.actorName(userId), userId, kind: "person", when: "always",
  })))
  assert.equal(original.policy, "expense")
  assert.equal(form.policy, undefined)
  assert.deepEqual(form.fields, original.fields)
  for (const amount of [1, 900_000_000]) {
    const values = exampleValues(form, amount, TODAY)
    const preview = sampleForm(form, directory, TODAY, author.id, values, 3)
    const result = prepareTemplate(form, author.id, values, TODAY, directory)
    assert.ok(preview.result?.ok && result.ok)
    assert.deepEqual(result.letter.steps, preview.result.letter.steps)
    assert.deepEqual(result.letter.steps.map((step) => step.assigneeIds), [["javad"], ["bahram"]])
  }
})

test("a conditional template can be published even when the test amount does not reach the signer", () => {
  const data = freshDesk()
  const directory = makeDirectory(data.organization)
  const owner = directory.userById("amirhossein")!
  const form = withApprovalRoute(newPresetDraft("purchase", owner), [
    { id: "plant", kind: "person", userId: "javad", title: "تأیید مدیر", when: "above-group" },
  ])
  const sample = sampleForm(form, directory, TODAY, owner.id, { مبلغ: "1" }, 3)
  assert.equal(sample.result?.ok, false)
  assert.equal(publicationIssue(form, directory), null)
  assert.equal(updateDeskForm(data, owner, { type: "publish-form", form }, directory), undefined)
  const published = data.forms.find((item) => item.id === form.id)!
  assert.deepEqual(published, form)
  assert.equal(prepareTemplate(published, owner.id, sample.values, TODAY, directory).ok, false)
  const allowed = { ...sample.values, مبلغ: String(directory.workflow.groupCeiling + 1) }
  const sent = prepareTemplate(published, owner.id, allowed, TODAY, directory)
  assert.ok(sent.ok)
  assert.deepEqual(sent.letter.steps.map((step) => step.assigneeIds), [["javad"]])
})

test("unusable approval paths cannot replace a published version or destroy a draft", () => {
  const data = freshDesk()
  const directory = makeDirectory(data.organization)
  const published = data.forms[0]
  const owner = directory.userById(published.ownerId)!
  const form = withApprovalRoute(published, [
    { id: "self", kind: "person", userId: owner.id, title: owner.name, when: "always" },
  ])
  const issue = publicationIssue(form, directory)
  assert.equal(issue?.stage, 2)
  assert.equal(updateDeskForm(data, owner, { type: "save-draft", form }, directory), undefined)
  assert.equal(updateDeskForm(data, owner, { type: "publish-form", form }, directory), issue?.message)
  assert.deepEqual(data.forms[0], published)
  assert.deepEqual(data.formDrafts[0], form)
})

test("missing audience and missing amount questions lead to the corresponding edit step", () => {
  const data = freshDesk()
  const directory = makeDirectory(data.organization)
  const form = data.forms[0]
  const empty = makeDirectory({ ...data.organization, users: directory.users.filter((user) => user.companyId !== form.companyId) })
  assert.equal(publicationIssue(form, empty)?.stage, 1)
  const conditional = withApprovalRoute(form, [{ ...form.route[0], when: "above-company" }])
  assert.match(publicationIssue(conditional, directory)?.message ?? "", /مبلغ/)
})
