"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react"
import { TODAY } from "@/lib/dates"
import { appendActivity, existingLetterActivity, eventStamp, formActivity, letterActivity, type Activity } from "@/lib/activity"
import { canEditForm, initialForms, validateForm } from "@/lib/forms"
import { operationalForm, operationalScenarios } from "@/lib/operational-scenarios"
import { adoptSeedPolicy } from "@/lib/form-builder"
import { companies, companyOrder, userById, users, type User } from "@/lib/org"
import { initialCeoLetters, initialLetters, operationalLetters, refreshSampleEvidence } from "@/lib/seed"
import type { CartableTab, DecisionAction, FormTemplate, Letter, PreparedLetter, RangeKey } from "@/lib/types"
import { act as runAct, registerLetter, resubmit as runResubmit } from "@/lib/workflow"

const STORAGE_KEY = "nami-toyur-demo-v2"
const CEO_STORAGE_KEY = "nami-toyur-ceo-demo-v1"

type State = {
  activity: Activity[]
  hydrated: boolean
  ceoDemo: boolean
  currentUserId: string
  letters: Letter[]
  forms: FormTemplate[]
  formDrafts: FormTemplate[]
  search: string
  range: RangeKey
  cartableTab: CartableTab
}

type Persisted = {
  activity?: Activity[]
  version: 2
  seedRevision?: number
  currentUserId: string
  letters: Letter[]
  forms: FormTemplate[]
  formDrafts?: FormTemplate[]
}

function freshPersisted(ceo = false): Persisted {
  return { version: 2, seedRevision: 1, currentUserId: ceo ? "amirhossein" : "reza", letters: ceo ? initialCeoLetters() : initialLetters(), forms: initialForms() }
}

const seed = freshPersisted()

const initialState: State = {
  activity: existingLetterActivity(seed.letters),
  hydrated: false,
  ceoDemo: false,
  currentUserId: seed.currentUserId,
  letters: seed.letters,
  forms: seed.forms,
  formDrafts: [],
  search: "",
  range: "month",
  cartableTab: "action",
}

type Action =
  | { type: "hydrate"; payload: Persisted; ceo: boolean }
  | { type: "set-user"; id: string }
  | { type: "set-search"; value: string }
  | { type: "set-range"; value: RangeKey }
  | { type: "set-tab"; value: CartableTab }
  | { type: "replace-letter"; letter: Letter }
  | { type: "add-letter"; letter: Letter }
  | { type: "save-draft" | "publish-form"; form: FormTemplate }
  | { type: "remove-form" | "discard-draft"; id: string }
  | { type: "profile-photo" }

type RecordedAction = Action & { entry?: Activity }

function upsertForm(forms: FormTemplate[], form: FormTemplate) {
  return forms.some((f) => f.id === form.id)
    ? forms.map((f) => f.id === form.id ? form : f)
    : [form, ...forms]
}

function reducer(state: State, action: RecordedAction): State {
  const activity = appendActivity(state.activity, action.entry)
  switch (action.type) {
    case "hydrate":
      return {
        ...initialState,
        hydrated: true,
        ceoDemo: action.ceo,
        currentUserId: action.payload.currentUserId,
        letters: action.payload.letters,
        activity: action.payload.activity ?? existingLetterActivity(action.payload.letters),
        forms: action.payload.forms,
        formDrafts: action.payload.formDrafts ?? [],
      }
    case "set-user":
      return { ...state, currentUserId: action.id, cartableTab: "action" }
    case "set-search":
      return { ...state, search: action.value }
    case "set-range":
      return { ...state, range: action.value }
    case "set-tab":
      return { ...state, cartableTab: action.value }
    case "replace-letter":
      return {
        ...state, activity,
        letters: state.letters.map((letter) => (letter.id === action.letter.id ? action.letter : letter)),
      }
    case "add-letter":
      return { ...state, activity, letters: [action.letter, ...state.letters] }
    case "save-draft":
      return { ...state, activity, formDrafts: upsertForm(state.formDrafts, action.form) }
    case "publish-form":
      return { ...state, activity, forms: upsertForm(state.forms, action.form), formDrafts: state.formDrafts.filter((f) => f.id !== action.form.id) }
    case "discard-draft":
      return { ...state, activity, formDrafts: state.formDrafts.filter((form) => form.id !== action.id) }
    case "remove-form":
      return { ...state, activity, forms: state.forms.filter((form) => form.id !== action.id), formDrafts: state.formDrafts.filter((form) => form.id !== action.id) }
    case "profile-photo":
      return { ...state, activity }
    default:
      return state
  }
}

type Store = {
  activity: Activity[]
  recordPhotoChange: (removed: boolean) => void
  hydrated: boolean
  ceoDemo: boolean
  enterCeoDemo: () => void
  exitCeoDemo: () => void
  currentUser: User
  users: User[]
  letters: Letter[]
  forms: FormTemplate[]
  formDrafts: FormTemplate[]
  search: string
  range: RangeKey
  cartableTab: CartableTab
  setUser: (id: string) => void
  setSearch: (value: string) => void
  setRange: (value: RangeKey) => void
  setCartableTab: (value: CartableTab) => void
  reset: () => void
  saveDraft: (form: FormTemplate) => void
  discardDraft: (id: string) => void
  publishForm: (form: FormTemplate) => string | undefined
  removeForm: (id: string) => void
  act: (
    letterId: string,
    action: Exclude<DecisionAction, "resubmit">,
    note: string
  ) => { error: string } | { message: string }
  resubmit: (letterId: string, revision: string | PreparedLetter) => { error: string } | { message: string }
  sendReviewed: (letter: PreparedLetter) => { error: string } | { id: string }
}

const StoreContext = createContext<Store | null>(null)

function readPersisted(storage: Storage, key: string): Persisted | null {
  try {
    const raw = storage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Persisted
    if (parsed.version !== 2 || !Array.isArray(parsed.letters) || !parsed.currentUserId) return null
    parsed.forms = Array.isArray(parsed.forms) ? parsed.forms.map(adoptSeedPolicy) : initialForms()
    parsed.letters = parsed.letters.map(refreshSampleEvidence)
    if (!Array.isArray(parsed.activity)) delete parsed.activity
    if (!Array.isArray(parsed.formDrafts)) parsed.formDrafts = []
    if (!parsed.seedRevision) {
      // Only add this release's records. An older sample may have been intentionally deleted.
      const mission = parsed.forms.find((form) => form.id === "mission")
      const destination = mission?.fields.find((field) => field.id === "mission-dest" && field.type === "select")
      const oldDestinations = ["مجتمع گوشتی", "کارخانه خوراک", "کشتارگاه", "ستاد هلدینگ"]
      if (destination && JSON.stringify(destination.options) === JSON.stringify(oldDestinations)) {
        destination.options = companyOrder.map((id) => companies[id].name)
      }
      const existingForms = new Set([...parsed.forms, ...(parsed.formDrafts ?? [])].map((form) => form.id))
      parsed.forms.push(...operationalScenarios.filter((sample) => !existingForms.has(sample.id)).map(operationalForm))
      const existingLetters = new Set(parsed.letters.map((letter) => letter.id))
      const added = operationalLetters().filter((letter) => !existingLetters.has(letter.id))
      parsed.letters.push(...added)
      parsed.activity?.push(...existingLetterActivity(added))
      parsed.seedRevision = 1
    }
    return parsed
  } catch {
    return null
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const enterCeoDemo = useCallback(() => {
    dispatch({ type: "hydrate", payload: freshPersisted(true), ceo: true })
  }, [])

  useEffect(() => {
    const ceo = readPersisted(window.sessionStorage, CEO_STORAGE_KEY)
    dispatch({ type: "hydrate", payload: ceo ?? readPersisted(window.localStorage, STORAGE_KEY) ?? freshPersisted(), ceo: Boolean(ceo) })
  }, [])

  useEffect(() => {
    if (!state.hydrated) return
    const payload: Persisted = {
      version: 2,
      seedRevision: 1,
      activity: state.activity,
      currentUserId: state.currentUserId,
      letters: state.letters,
      forms: state.forms,
      formDrafts: state.formDrafts,
    }
    if (state.ceoDemo) window.sessionStorage.setItem(CEO_STORAGE_KEY, JSON.stringify(payload))
    else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  }, [state.hydrated, state.ceoDemo, state.currentUserId, state.letters, state.forms, state.formDrafts, state.activity])

  const api = useMemo<Store>(() => {
    const currentUser = userById(state.currentUserId) ?? users[1]!
    return {
      currentUser,
      activity: state.activity,
      recordPhotoChange: (removed) => dispatch({ type: "profile-photo", entry: {
        ...eventStamp(), actorId: currentUser.id, subject: "profile", subjectId: currentUser.id,
        title: `پروفایل ${currentUser.name}`, companyId: currentUser.companyId, action: removed ? "removePhoto" : "photo",
      } }),
      hydrated: state.hydrated,
      ceoDemo: state.ceoDemo,
      enterCeoDemo,
      exitCeoDemo: () => {
        window.sessionStorage.removeItem(CEO_STORAGE_KEY)
        dispatch({ type: "hydrate", payload: readPersisted(window.localStorage, STORAGE_KEY) ?? freshPersisted(), ceo: false })
      },
      users,
      letters: state.letters,
      forms: state.forms,
      formDrafts: state.formDrafts,
      search: state.search,
      range: state.range,
      cartableTab: state.cartableTab,
      setUser: (id) => dispatch({ type: "set-user", id }),
      setSearch: (value) => dispatch({ type: "set-search", value }),
      setRange: (value) => dispatch({ type: "set-range", value }),
      setCartableTab: (value) => dispatch({ type: "set-tab", value }),
      reset: () => dispatch({ type: "hydrate", payload: freshPersisted(state.ceoDemo), ceo: state.ceoDemo }),
      saveDraft: (form) => {
        if (!canEditForm(currentUser, form)) return
        const draft = state.formDrafts.find((item) => item.id === form.id)
        const previous = draft ?? state.forms.find((item) => item.id === form.id)
        if (draft && JSON.stringify(draft) === JSON.stringify(form)) return
        dispatch({ type: "save-draft", form, entry: formActivity(previous ? "edit" : "draft", currentUser, form, previous) })
      },
      publishForm: (form) => {
        if (!canEditForm(currentUser, form)) return "اجازه انتشار این فرم را ندارید."
        const issue = validateForm(form)
        if (issue) return issue
        const published = state.forms.find((item) => item.id === form.id)
        dispatch({ type: "publish-form", form, entry: formActivity(published ? "republish" : "publish", currentUser, form, published) })
      },
      discardDraft: (id) => {
        const draft = state.formDrafts.find((item) => item.id === id)
        if (draft && canEditForm(currentUser, draft)) dispatch({ type: "discard-draft", id, entry: formActivity("discard", currentUser, draft) })
      },
      removeForm: (id) => {
        const form = state.formDrafts.find((item) => item.id === id) ?? state.forms.find((item) => item.id === id)
        const published = state.forms.some((item) => item.id === id)
        if (form && canEditForm(currentUser, form)) dispatch({ type: "remove-form", id, entry: formActivity(published ? "remove" : "discard", currentUser, form) })
      },
      act: (letterId, action, note) => {
        const letter = state.letters.find((item) => item.id === letterId)
        if (!letter) return { error: "نامه پیدا نشد." }
        const result = runAct(letter, state.currentUserId, action, note, TODAY)
        if (!result.ok) return { error: result.error }
        dispatch({ type: "replace-letter", letter: result.letter, entry: letterActivity(result.letter, currentUser.id, action, letter) })
        return { message: result.message }
      },
      resubmit: (letterId, body) => {
        const letter = state.letters.find((item) => item.id === letterId)
        if (!letter) return { error: "نامه پیدا نشد." }
        const result = runResubmit(letter, state.currentUserId, body, TODAY)
        if (!result.ok) return { error: result.error }
        dispatch({ type: "replace-letter", letter: result.letter, entry: letterActivity(result.letter, currentUser.id, "resubmit") })
        return { message: result.message }
      },
      sendReviewed: (prepared) => {
        if (prepared.requesterId !== currentUser.id) return { error: "فرم را با نقش ثبت‌کننده باز کنید." }
        const letter = registerLetter(state.letters, prepared)
        dispatch({ type: "add-letter", letter, entry: letterActivity(letter, currentUser.id, "register") })
        return { id: letter.id }
      },
    }
  }, [state, enterCeoDemo])

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error("useStore خارج از StoreProvider صدا زده شد.")
  return store
}
