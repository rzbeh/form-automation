import { canReadDeskLetter, deskSnapshot, freshDesk } from "./desk"
import assert from "node:assert/strict"
import test from "node:test"
import { day, TODAY } from "./dates"
import { hasReachedDesk, isActionable, waitingAhead } from "./selectors"
import { initialCeoLetters, initialLetters, operationalLetters, refreshSampleEvidence } from "./seed"
import { prepareRequest, revisionForm } from "./employee-forms"
import { portfoliosFor } from "./portfolios"
import { companies, companyManager, companyOrder, userById, users, makeDirectory } from "./org"
import { canEditForm, canFileForm, initialForms, validateForm } from "./forms"
import { act, buildSteps, createLetter, resubmit } from "./workflow"

function letter(id: string) {
  const found = initialLetters().find((item) => item.id === id)
  if (!found) throw new Error(id)
  return found
}

test("return and revise the CEO sample without losing earlier decisions or its original estimate", () => {
  const original = initialCeoLetters().find((item) => item.id === "feed-large")!
  assert.ok(isActionable(original, "amirhossein"))
  assert.deepEqual(original.steps.find((s) => s.id === "holding")?.decisions.map((d) => [d.userId, d.time]), [
    ["homayoun", "10:15"], ["shahram", "11:20"],
  ])
  const returned = act(original, "amirhossein", "return", "برآورد را اصلاح کنید.", TODAY, "11:50")
  assert.ok(returned.ok)
  assert.equal(resubmit(returned.letter, "kamran", "مبلغ جدید در متن نامه", TODAY).ok, false)
  const requester = userById("kamran")!
  const edit = revisionForm(returned.letter, requester, [])
  assert.ok(edit)
  assert.equal(edit.values.tons, "180")
  assert.equal(edit.values.amount, "860000000")
  for (const [amount, hasHolding, amountLabel] of [
    ["450000000", true, "۴۵۰ میلیون تومان"], ["145000000", false, "۱۴۵ میلیون تومان"],
  ] as const) {
    const preview = prepareRequest(edit.form, requester, { ...edit.values, amount }, original.createdAt)
    assert.ok(preview.ok)
    const result = resubmit(returned.letter, requester.id, preview.letter, TODAY)
    assert.ok(result.ok)
    const updated = result.letter
    assert.equal(updated.code, original.code)
    assert.equal(updated.amount, Number(amount))
    assert.equal(updated.steps.some((s) => s.id === "ceo"), false)
    assert.equal(updated.steps.some((s) => s.id === "holding"), hasHolding)
    assert.equal(updated.steps.flatMap((s) => s.decisions).length, 0)
    assert.ok(isActionable(updated, "elham"))
    assert.ok(hasReachedDesk(updated, "amirhossein"))
    assert.ok(!isActionable(updated, "amirhossein"))
    assert.ok(updated.body.includes(amountLabel) && updated.summary.includes(amountLabel))
    assert.ok(!updated.body.includes("۸۶۰"))
    assert.deepEqual(updated.createdAt, original.createdAt)
    assert.deepEqual(updated.attachments, original.attachments)
    assert.ok(updated.thread.some((event) => event.action === "return" && event.userId === "amirhossein"))
    assert.ok(updated.thread.some((event) => event.action === "approve" && event.userId === "shahram"))
    const change = updated.thread.find((event) => event.action === "resubmit")
    assert.equal(change?.userId, "kamran")
    assert.ok(change?.text.includes("۸۶۰ میلیون تومان") && change.text.includes(amountLabel))
  }
})

test("an existing feed sample gets the estimate and corrected history without resetting its state", () => {
  const original = letter("feed-large")
  const first = act(original, "homayoun", "approve", "بودجه تأمین شد.", TODAY)
  assert.ok(first.ok)
  const saved = first.letter
  saved.attachments = [{ name: "برآورد خرید دان.xlsx", meta: "نمونه" }]
  saved.thread.find((event) => event.id === "th-large-2")!.text += " مهلت ۱۲ آذر گذشته است."
  const migrated = refreshSampleEvidence(saved)
  assert.equal(migrated.attachments[0]?.document, "feed-estimate")
  assert.ok(!migrated.thread.find((event) => event.id === "th-large-2")?.text.includes("مهلت"))
  assert.ok(isActionable(migrated, "shahram"))
  assert.ok(!isActionable(migrated, "homayoun"))
  assert.deepEqual(migrated.thread.at(-1), saved.thread.at(-1))
})

test("leave approval moves from the supervisor to the farm manager", () => {
  const result = act(letter("leave-sara"), "reza", "approve", "پوشش شیفت کافی است.", TODAY)
  assert.equal(result.ok, true)
  if (!result.ok) return
  assert.equal(result.letter.steps[0]?.status, "done")
  assert.equal(result.letter.steps[1]?.status, "active")
  assert.equal(result.letter.steps[1]?.assigneeIds[0], "kamran")
  assert.equal(result.letter.status, "in_progress")
  assert.equal(isActionable(result.letter, "reza"), false)
  assert.equal(isActionable(result.letter, "kamran"), true)
})

test("both holding deputies must approve before the chief executive sees the large feed order", () => {
  assert.equal(hasReachedDesk(letter("feed-large"), "amirhossein"), false)
  const first = act(letter("feed-large"), "homayoun", "approve", "بودجه گروه اجازه می‌دهد.", TODAY)
  assert.equal(first.ok, true)
  if (!first.ok) return
  assert.equal(first.letter.steps.find((step) => step.id === "holding")?.status, "active")
  assert.equal(isActionable(first.letter, "amirhossein"), false)
  assert.equal(hasReachedDesk(first.letter, "amirhossein"), false)
  assert.equal(isActionable(first.letter, "shahram"), true)

  const second = act(first.letter, "shahram", "approve", "از کارخانه خود گروه تأمین شود.", TODAY)
  assert.equal(second.ok, true)
  if (!second.ok) return
  assert.equal(second.letter.steps.find((step) => step.id === "ceo")?.status, "active")
  assert.equal(isActionable(second.letter, "amirhossein"), true)
  assert.equal(hasReachedDesk(second.letter, "amirhossein"), true)
})

test("a veterinary rejection closes the vaccine request", () => {
  const result = act(letter("vaccine-nd"), "niloofar", "reject", "تشخیص با نیوکاسل نمی‌خواند.", TODAY)
  assert.equal(result.ok, true)
  if (!result.ok) return
  assert.equal(result.letter.status, "rejected")
  assert.equal(isActionable(result.letter, "parisa"), false)
  assert.equal(isActionable(result.letter, "kianoush"), false)
})

test("return sends the letter back to the requester and resubmit restarts the route", () => {
  const returned = act(letter("leave-sara"), "reza", "return", "تاریخ پوشش شیفت را دقیق بنویس.", TODAY)
  assert.equal(returned.ok, true)
  if (!returned.ok) return
  assert.equal(returned.letter.status, "returned")
  assert.equal(isActionable(returned.letter, "sara"), true)

  const again = resubmit(
    returned.letter,
    "sara",
    "با سلام. مرخصی از ۲۲ تا ۲۴ آذر است و شیفت صبح با همکار سالن پوشش داده می‌شود.",
    TODAY
  )
  assert.equal(again.ok, true)
  if (!again.ok) return
  assert.equal(again.letter.status, "in_progress")
  assert.equal(again.letter.steps[0]?.status, "active")
  assert.equal(isActionable(again.letter, "reza"), true)
})

test("feed ceilings choose the company route, the holding route, or the chief executive", () => {
  const inside = buildSteps("feed", "kamran", 200_000_000).map((step) => step.id)
  const holding = buildSteps("feed", "kamran", 200_000_001).map((step) => step.id)
  const group = buildSteps("feed", "kamran", 500_000_001).map((step) => step.id)
  assert.deepEqual(inside, ["nutrition", "procure", "mill", "finance-cc"])
  assert.deepEqual(holding, ["nutrition", "holding", "mill", "finance-cc"])
  assert.deepEqual(group, ["nutrition", "holding", "ceo", "mill", "finance-cc"])
})

test("the holding chief starts with an empty desk and the large order waiting ahead", () => {
  const letters = initialLetters()
  assert.equal(letters.some((item) => isActionable(item, "amirhossein")), false)
  assert.equal(waitingAhead(letters, "amirhossein").some((item) => item.id === "feed-large"), true)
})

test("directive closes only after all three managers acknowledge it", () => {
  let current = letter("directive-ceiling")
  for (const id of ["kamran", "bahram"] as const) {
    const result = act(current, id, "acknowledge", "", TODAY)
    assert.equal(result.ok, true)
    if (!result.ok) return
    current = result.letter
    assert.equal(current.status, "in_progress")
  }
  const last = act(current, "javad", "acknowledge", "", day(15))
  assert.equal(last.ok, true)
  if (!last.ok) return
  assert.equal(last.letter.status, "done")
})

test("creating a feed request below the ceiling does not involve the holding", () => {
  const result = createLetter(
    initialLetters(),
    {
      kind: "feed",
      requesterId: "kamran",
      tons: 12,
      amount: 80_000_000,
      needed: day(20),
      note: "سیلو سالن ۴ تا شنبه دوام نمی‌آورد و باید قبل از جوجه‌ریزی پر شود.",
    },
    TODAY
  )
  assert.equal(result.ok, true)
  if (!result.ok) return
  assert.equal(result.letter.steps.some((step) => step.id === "ceo"), false)
  assert.equal(result.letter.steps.some((step) => step.id === "holding"), false)
  assert.equal(result.letter.steps[0]?.status, "active")
  assert.equal(result.letter.steps[0]?.assigneeIds[0], "elham")
})

test("the farm manager's leave goes to headquarters with HR copied", () => {
  const result = createLetter([], {
    kind: "leave", requesterId: "kamran", start: day(17), end: day(18),
    leaveType: "استحقاقی", cover: "", reason: "درخواست مرخصی برای امور شخصی",
  }, TODAY)
  assert.ok(result.ok)
  assert.ok(isActionable(result.letter, "amirhossein"))
  assert.ok(!isActionable(result.letter, "kamran"))
  assert.ok(result.letter.steps.some(step => step.mode === "cc" && step.assigneeIds.includes("mina")))
})

test("operational seed has stable identities, valid form routes and desks on both sides of each transfer", () => {
  const cases = operationalLetters()
  const all = initialLetters()
  const forms = initialForms()
  assert.deepEqual(cases, operationalLetters())
  assert.equal(new Set(users.map((u) => u.id)).size, users.length)
  assert.equal(new Set(forms.map((f) => f.id)).size, forms.length)
  assert.equal(new Set(all.map((l) => l.id)).size, all.length)
  assert.equal(new Set(all.map((l) => l.code)).size, all.length)
  assert.deepEqual(new Set(companyOrder), new Set(Object.keys(companies)))
  assert.deepEqual(new Set(cases.map((l) => l.companyId)), new Set(companyOrder))
  for (const id of companyOrder) {
    assert.equal(userById(companyManager[id])?.companyId, id)
  }
  for (const letter of cases) {
    const requester = userById(letter.requesterId)!
    assert.equal(requester.companyId, letter.companyId)
    const signers = letter.steps.flatMap((step) => step.assigneeIds)
    assert.ok(signers.every((id) => userById(id)))
    assert.ok(signers.some((id) => userById(id)!.companyId !== requester.companyId))
    if (letter.templateSnapshot) {
      const current = forms.find((form) => form.id === letter.templateSnapshot!.id)!
      assert.equal(validateForm(current), null)
      assert.ok(canEditForm(userById(current.ownerId)!, current))
      assert.ok(canFileForm(current, requester))
      assert.deepEqual(letter.templateSnapshot, current)
      assert.ok(!letter.body.includes("{{"))
    }
    const active = letter.steps.filter((step) => step.status === "active")
    assert.equal(active.length, letter.status === "in_progress" ? 1 : 0)
    if (active.length) assert.ok(isActionable(letter, active[0].assigneeIds[0]))
  }
})

test("a returned feed discrepancy reopens with its answers and reaches the factory again", () => {
  const original = letter("case-feed-discrepancy")
  const author = userById("farm-store")!
  assert.ok(isActionable(original, author.id))
  const edit = revisionForm(original, author, [])!
  const prepared = prepareRequest(edit.form, author, { ...edit.values, شرح: "قبض باسکول شماره ۳۷۲ به بارنامه مربوط است." }, original.createdAt)
  assert.ok(prepared.ok)
  const sent = resubmit(original, author.id, prepared.letter, TODAY)
  assert.ok(sent.ok)
  assert.equal(sent.letter.code, original.code)
  assert.ok(isActionable(sent.letter, "feed-warehouse"))
  assert.ok(!isActionable(sent.letter, "parisa"))
})

test("the authenticated desk grants future signers visibility without granting their turn", () => {
  const data = freshDesk()
  assert.equal(data.organization.users.length, 5)
  const letter = data.letters.find((item) => item.templateSnapshot?.id === "delivery-permit")!
  const owner = data.organization.users.find((person) => person.id === "amirhossein")!
  const outsider = data.organization.users.find((person) => person.id === "hatch-manager")!
  assert.ok(canReadDeskLetter(letter, owner.id))
  assert.ok(!isActionable(letter, owner.id))
  assert.ok(!canReadDeskLetter(letter, outsider.id))
  assert.ok(deskSnapshot(data, owner, 1).letters.some((item) => item.id === letter.id))
  assert.ok(!deskSnapshot(data, outsider, 1).letters.some((item) => item.id === letter.id))
  assert.ok(isActionable(letter, "bahram"))
})

test("company portfolios reference only personal exchanges and keep the home file even when empty", () => {
  const { letters, organization } = freshDesk()
  const directory = makeDirectory(organization)
  const [farm, feed, hatch, plant, holding] = directory.users
  const [delivery, receipt, report] = letters
  const desks = portfoliosFor(letters, holding, directory)
  assert.deepEqual(desks.map(({ company }) => company.id), [holding.companyId, farm.companyId, plant.companyId])
  assert.deepEqual(desks.map(({ letters }) => letters), [[delivery, report], [delivery], [report]])
  assert.deepEqual(portfoliosFor(letters, hatch, directory)[0].letters, [receipt])
  assert.deepEqual(portfoliosFor([], hatch, directory), [{ company: directory.companies[hatch.companyId], letters: [], own: true }])
  const sent = portfoliosFor([delivery], farm, directory)
  assert.deepEqual(sent.map(({ company }) => company.id), [farm.companyId, feed.companyId, plant.companyId, holding.companyId])
  assert.ok(sent.every((desk) => desk.letters.length === 1 && desk.letters[0] === delivery))
})
