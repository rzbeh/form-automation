import assert from "node:assert/strict"
import test from "node:test"
import { day, TODAY } from "./dates"
import { hasReachedDesk, isActionable, waitingAhead } from "./selectors"
import { initialLetters } from "./seed"
import { act, buildSteps, createLetter, resubmit } from "./workflow"

function letter(id: string) {
  const found = initialLetters().find((item) => item.id === id)
  if (!found) throw new Error(id)
  return found
}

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
