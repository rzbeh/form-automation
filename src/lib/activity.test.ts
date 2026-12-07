import assert from "node:assert/strict"
import test from "node:test"
import { actionText, activityMatches, appendActivity, canSeeActivity, existingLetterActivity, formActivity, letterActivity } from "./activity"
import { compareJalali, tehranDate, TODAY } from "./dates"
import { initialForms } from "./forms"
import { userById } from "./org"
import { initialCeoLetters, initialLetters } from "./seed"
import { act } from "./workflow"

test("old letters produce an ordered trace with one registration and one entry per signature", () => {
  const events = existingLetterActivity(initialCeoLetters())
  const purchase = events.filter((e) => e.subjectId === "feed-large")
  assert.deepEqual(purchase.filter((e) => e.action === "approve").map((e) => e.actorId), ["elham", "homayoun", "shahram"])
  assert.equal(purchase[0]?.action, "register")
  assert.ok(!purchase[0]?.time)
  assert.equal(events.filter((e) => e.subjectId === "leave-sara").length, 1)
  assert.equal(events.filter((e) => e.subjectId === "leave-done" && e.actorId === "kamran").length, 1)
  assert.ok(events.every((e, i) => !i || compareJalali(events[i - 1]!.at, e.at) <= 0))
  assert.equal(new Set(events.map((e) => e.id)).size, events.length)
  assert.ok(activityMatches(purchase[0]!, "DN-۱۴۰۵-۰۳۹"))
})

test("a decision records its reason and the next person at the time of the decision", () => {
  const start = initialLetters().find((l) => l.id === "feed-large")!
  const finance = act(start, "homayoun", "approve", "بودجه تأمین شد.", TODAY)
  assert.ok(finance.ok)
  const first = letterActivity(finance.letter, "homayoun", "approve", start)
  assert.match(first.outcome!, /شهرام نیک‌پور/)
  assert.equal(first.detail, "بودجه تأمین شد.")
  assert.equal(first.stage, "تأیید مالی و بازرگانی ستاد")
  const commercial = act(finance.letter, "shahram", "return", "پیش‌فاکتور اصلاح شود.", TODAY)
  assert.ok(commercial.ok)
  const second = letterActivity(commercial.letter, "shahram", "return", finance.letter)
  assert.match(second.outcome!, /کامران شریفی/)
  assert.match(first.outcome!, /شهرام نیک‌پور/)
  assert.equal(second.detail, "پیش‌فاکتور اصلاح شود.")
  assert.equal(second.code, first.code)
})

test("automatic saves coalesce typing but preserve distinct actions, changed fields and deletion", () => {
  const manager = userById("kamran")!
  const form = initialForms()[0]!
  const first = { ...form, title: "تعمیر" }
  const next = { ...form, title: "تعمیر سالن یک" }
  let entries = appendActivity([], formActivity("edit", manager, first, form))
  const id = entries[0]!.id
  entries = appendActivity(entries, formActivity("edit", manager, next, first))
  assert.equal(entries.length, 1)
  assert.equal(entries[0]?.id, id)
  assert.equal(entries[0]?.title, next.title)
  const republished = formActivity("republish", manager, { ...next, fields: next.fields.slice(1) }, form)
  assert.ok(republished.detail?.includes("نام فرم از"))
  assert.ok(republished.detail?.includes("حذف شد"))
  entries = appendActivity(entries, republished)
  entries = appendActivity(entries, formActivity("remove", manager, next))
  assert.deepEqual(entries.map((e) => e.action), ["edit", "republish", "remove"])
  assert.ok(entries.every((e) => e.subjectId === form.id && actionText[e.action]))
})

test("reports are scoped to the company manager or the group CEO", () => {
  assert.ok(canSeeActivity(userById("kamran")!, "farm"))
  assert.ok(!canSeeActivity(userById("kamran")!, "slaughter"))
  assert.ok(canSeeActivity(userById("amirhossein")!, "slaughter"))
  assert.ok(!canSeeActivity(userById("reza")!, "farm"))
  assert.deepEqual(tehranDate(new Date("2026-12-05T22:00:00Z")), { y: 1405, m: 9, d: 15 })
})
