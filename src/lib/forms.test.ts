import assert from "node:assert/strict"
import test from "node:test"
import { TODAY } from "./dates"
import { fileTemplate, initialForms, prepareTemplate, renderTemplate, rulesForForm, stepsForForm, validateForm } from "./forms"
import { availableForms, inputErrors, prepareRequest, revisionForm } from "./employee-forms"
import { addSuggestedField, adoptSeedPolicy, copyForm, exampleValues, removeSuggestedField, startFromPreset, starters, suggestedFields } from "./form-builder"
import { userById } from "./org"
import { registerLetter } from "./workflow"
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
  assert.deepEqual(removeSuggestedField(draft, added), copied)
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
