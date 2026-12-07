import assert from "node:assert/strict"
import test from "node:test"
import { TODAY } from "./dates"
import { fileTemplate, initialForms, renderTemplate, stepsForForm } from "./forms"
import { letterIdentity } from "./identity"
import { initialLetters } from "./seed"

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
