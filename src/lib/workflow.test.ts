import { registry } from "./nami-companies"
import { networkForms } from "./network-forms"
import { demoAccounts, resolveSubmission, canReadDeskLetter, deskSnapshot, freshDesk, upgradeNamiDesk } from "./desk"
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
  assert.equal(data.organization.users.length, Object.keys(registry).length)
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
  const { letters: allLetters, organization } = freshDesk()
  const letters = allLetters.filter((letter) => ["delivery-permit", "stock-check", "delivery-report"].includes(letter.templateSnapshot?.id ?? ""))
  const directory = makeDirectory(organization)
  const [farm, feed, hatch, plant, holding] = directory.users
  const [delivery, receipt, report] = letters
  const desks = portfoliosFor(letters, holding, directory)
  assert.deepEqual(desks.map(({ company }) => company.id), [holding.companyId, plant.companyId, farm.companyId])
  assert.deepEqual(desks.map(({ letters }) => letters), [[report, delivery], [report], [delivery]])
  assert.deepEqual(portfoliosFor(letters, hatch, directory)[0].letters, [receipt])
  assert.deepEqual(portfoliosFor([], hatch, directory), [{ company: directory.companies[hatch.companyId], letters: [], own: true }])
  const sent = portfoliosFor([delivery], farm, directory)
  assert.deepEqual(sent.map(({ company }) => company.id), [farm.companyId, feed.companyId, plant.companyId, holding.companyId])
  assert.ok(sent.every((desk) => desk.letters.length === 1 && desk.letters[0] === delivery))
})

test("folders and letters rank by personal action, priority and registration date and time", () => {
  const { letters, organization } = freshDesk()
  const directory = makeDirectory(organization)
  const [farm, feed, hatch, plant, holding] = directory.users
  const report = letters.find((letter) => letter.templateSnapshot?.id === "delivery-report")!
  const item = (id: string, author: typeof farm, priority: typeof report.priority, date: number, time: string) => ({
    ...report, id, requesterId: author.id, companyId: author.companyId, priority, createdAt: day(date),
    thread: [{ ...report.thread[0], at: day(date), time }],
  })
  const filed = { ...item("filed", hatch, "immediate", 23, "14:00"), status: "done" as const }
  const ordinary = item("ordinary", farm, "normal", 22, "12:00")
  const early = item("early", plant, "urgent", 20, "08:00")
  const late = item("late", feed, "urgent", 20, "15:00")
  const newest = item("newest", plant, "urgent", 21, "09:00")
  const immediate = item("immediate", feed, "immediate", 18, "07:00")
  const input = [filed, ordinary, early, late, newest, immediate]
  const [home, ...partners] = portfoliosFor(input, holding, directory)
  assert.deepEqual(home.letters.map((letter) => letter.id), ["immediate", "newest", "late", "early", "ordinary", "filed"])
  assert.deepEqual(partners.map(({ company }) => company.id), [feed.companyId, plant.companyId, farm.companyId, hatch.companyId])
  assert.deepEqual(partners[0].letters.map((letter) => letter.id), ["immediate", "late"])
  const afterSigning = input.map((letter) => letter === immediate ? { ...letter, status: "done" as const } : letter)
  assert.equal(portfoliosFor(afterSigning, holding, directory)[1].company.id, plant.companyId)
  assert.equal(input[0], filed)
})

test("the five original desks and their scenarios survive directory expansion", () => {
  const data = freshDesk()
  const directory = makeDirectory(data.organization)
  assert.deepEqual(directory.companyOrder.slice(0, 5).map((id) => directory.companies[id].name), [
    "یاشار مرغ صحرا", "خوراک نامی طیور گلستان", "جوجه‌کشی همای استرآباد", "بال درنا سپید نامی", "نامی طیور پارس",
  ])
  const samples = data.letters.filter((letter) => letter.templateSnapshot?.id.startsWith("nami-"))
  assert.equal(samples.length, 6)
  assert.equal(new Set(samples.map((letter) => letter.requesterId)).size, 5)
  for (const letter of samples) {
    const form = letter.templateSnapshot!
    assert.equal(validateForm(form, directory), null)
    assert.ok(!letter.body.includes("{{"))
    assert.ok(letter.steps.every((step) => step.assigneeIds.every((id) => directory.userById(id) && id !== letter.requesterId)))
    assert.equal(data.activity.filter((event) => event.subjectId === letter.id && event.action === "register").length, 1)
  }
  assert.equal(portfoliosFor(data.letters, directory.userById("amirhossein")!, directory).length, Object.keys(registry).length)
})

test("upgrading a saved demo preserves custom data and never reinstalls deleted forms", () => {
  const data = freshDesk()
  delete data.namiSeedVersion
  const old = data.letters.slice(0, 3)
  data.letters = structuredClone(old)
  data.activity = data.activity.filter((event) => old.some(({ id }) => id === event.subjectId))
  data.forms = data.forms.slice(0, 3)
  data.formDrafts = [{ ...data.forms[0], id: "nami-feed-order", title: "فرم شخصی" }]
  data.organization.companies.feed = { ...companies.feed, place: "انبار شمالی" }
  data.organization.companies.slaughter = { ...companies.slaughter, name: "نام دلخواه" }
  data.accountSignatures = { reza: [[[0, 0], [1, 1]]] }
  assert.equal(upgradeNamiDesk(data), true)
  assert.equal(data.organization.companies.feed.name, "خوراک نامی طیور گلستان")
  assert.equal(data.organization.companies.feed.place, "انبار شمالی")
  assert.equal(data.organization.companies.slaughter.name, "نام دلخواه")
  assert.deepEqual(data.letters.slice(0, 3), old)
  assert.deepEqual(data.accountSignatures, { reza: [[[0, 0], [1, 1]]] })
  assert.equal(data.formDrafts[0].title, "فرم شخصی")
  assert.ok(!data.forms.some((form) => form.id === "nami-feed-order"))
  assert.equal(new Set(data.letters.map(({ code }) => code)).size, data.letters.length)
  assert.ok(data.forms.some((form) => form.id === "nami-planning"))
  data.forms = data.forms.filter((form) => form.id !== "nami-planning")
  const saved = structuredClone(data)
  assert.equal(upgradeNamiDesk(data), false)
  assert.deepEqual(data, saved)
})

test("every registered demo company has a unique login, two own forms and a visible outgoing letter", () => {
  const data = freshDesk()
  const directory = makeDirectory(data.organization)
  const records = Object.values(registry)
  assert.equal(records.length, 24)
  assert.equal(new Set(records.map((item) => item.nationalId)).size, records.length)
  assert.equal(new Set(demoAccounts.map((account) => account.username)).size, records.length)
  assert.equal(new Set(demoAccounts.map((account) => account.sign)).size, records.length)
  assert.deepEqual(new Set(directory.companyOrder), new Set(Object.keys(registry)))
  for (const account of demoAccounts) {
    const user = directory.userById(account.id)!
    assert.equal(user.companyId, account.companyId)
    assert.equal(directory.companyManager[user.companyId], user.id)
    assert.equal(directory.companies[user.companyId].name, registry[account.companyId].name)
    const snapshot = deskSnapshot(data, user, 1)
    assert.ok(snapshot.letters.some((letter) => letter.requesterId === user.id))
    assert.ok(snapshot.letters.every((letter) => canReadDeskLetter(letter, user.id)))
    assert.equal(snapshot.forms.filter((form) => form.companyId === user.companyId &&
      /^(network|nami)-/.test(form.id)).length, 2)
  }
})

test("all added forms can be filed by their desk and are routed to the declared delegates in order", () => {
  const data = freshDesk()
  const directory = makeDirectory(data.organization)
  for (const sample of networkForms(TODAY)) {
    const owner = directory.userById(directory.companyManager[sample.from])!
    const input = { kind: "custom" as const, formId: sample.id, values: sample.values }
    const result = resolveSubmission(data, owner, input, directory)
    assert.ok(result.ok, sample.id)
    assert.ok(!result.letter.body.includes("{{"))
    assert.deepEqual(result.letter.steps.map((step) => step.assigneeIds), sample.to.map((id) => [directory.companyManager[id]]))
    const other = directory.userById(directory.companyManager[sample.to[0]])!
    assert.equal(resolveSubmission(data, other, input, directory).ok, false)
    assert.equal(data.letters.filter((letter) => letter.templateSnapshot?.id === sample.id).length, sample.example ? 1 : 0)
  }
})

test("version one upgrade retains deletions, edits, and draft IDs while adding the new desks once", () => {
  const data = freshDesk()
  data.namiSeedVersion = 1
  const org = data.organization
  org.companyOrder = org.companyOrder.slice(0, 5)
  org.users = org.users.slice(0, 5)
  org.companies = Object.fromEntries(org.companyOrder.map((id) => [id, org.companies[id]]))
  org.companyManager = Object.fromEntries(org.users.map((user) => [user.companyId, user.id]))
  data.forms = data.forms.filter((form) => !form.id.startsWith("network-") && form.id !== "nami-planning")
  data.forms[0].title = "ویرایش شخصی"
  data.formDrafts = [{ ...data.forms[0], id: "network-rose-stay" }]
  data.letters = data.letters.filter((letter) => !letter.templateSnapshot?.id.startsWith("network-"))
  data.activity = data.activity.filter((event) => data.letters.some(({ id }) => id === event.subjectId))
  const original = structuredClone(data.letters)
  assert.ok(upgradeNamiDesk(data))
  assert.equal(org.companyOrder.length, 24)
  assert.equal(data.forms[0].title, "ویرایش شخصی")
  assert.equal(data.forms.some((form) => ["nami-planning", "network-rose-stay"].includes(form.id)), false)
  assert.deepEqual(data.letters.slice(0, original.length), original)
  assert.equal(new Set(data.letters.map(({ code }) => code)).size, data.letters.length)
  assert.equal(upgradeNamiDesk(data), false)
})

test("every home cartable has an outgoing and an actionable incoming sample letter", () => {
  const data = freshDesk()
  const directory = makeDirectory(data.organization)
  const letters = data.letters.filter((letter) => letter.kind === "correspondence")
  assert.equal(letters.length, demoAccounts.length)
  for (const user of directory.users) {
    const [home] = portfoliosFor(letters, user, directory)
    assert.equal(home.letters.length, 2)
    assert.ok(home.letters.some((letter) => letter.requesterId === user.id))
    assert.ok(home.letters.some((letter) => letter.requesterId !== user.id && isActionable(letter, user.id)))
  }
})


test("managed accounts authenticate, keep credentials private and retain their identity after a password reset", async () => {
  const { authenticate, saveDirectory } = await import("./desk-administration")
  const stored = { revision: 1, data: freshDesk() }
  const user = { id: "new-clerk", name: "کارشناس جدید", title: "کارشناس دفتر", username: "New.Clerk",
    companyId: "feed", roleId: "employee", bg: "#fff", fg: "#222" }
  assert.equal(await saveDirectory(stored, { kind: "user", user, password: "Initial-Test-1" }), undefined)
  assert.equal((await authenticate(stored, " NEW.CLERK ", "Initial-Test-1"))?.id, user.id)
  assert.equal(typeof await saveDirectory(stored, { kind: "user", user: { ...user, id: "other-clerk" }, password: "Other-Test-2" }), "string")
  assert.equal(await saveDirectory(stored, { kind: "user", user, password: "Changed-Test-2" }), undefined)
  assert.equal(await authenticate(stored, "new.clerk", "Initial-Test-1"), undefined)
  assert.equal((await authenticate(stored, "new.clerk", "Changed-Test-2"))?.id, user.id)
  const snapshot = deskSnapshot(stored.data, user, stored.revision)
  assert.equal("passwords" in snapshot, false)
  assert.equal(JSON.stringify(stored).includes("Changed-Test-2"), false)
})

test("removing a seeded unit cover persists and an explicit restore recovers the source", async () => {
  const { saveDirectory } = await import("./desk-administration")
  const { companyCover } = await import("./company-covers")
  const stored = { revision: 1, data: freshDesk() }
  const org = stored.data.organization
  const change = { kind: "company" as const, company: org.companies.feed, managerId: org.companyManager.feed }
  const original = companyCover(change.company)
  assert.ok(original?.source)
  assert.equal(await saveDirectory(stored, { ...change, photo: null }), undefined)
  assert.equal(await saveDirectory(stored, change), undefined)
  assert.equal(companyCover(stored.data.organization.companies.feed), undefined)
  assert.equal(typeof await saveDirectory(stored, { ...change, photo: "data:image/jpeg;base64,YnJva2Vu" }), "string")
  assert.equal(await saveDirectory(stored, { ...change, photo: "default" }), undefined)
  assert.deepEqual(companyCover(stored.data.organization.companies.feed), original)
})
