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
import { adoptDeliveryChoices, operationalForm, operationalScenarios } from "@/lib/operational-scenarios"
import { adoptSeedPolicy } from "@/lib/form-builder"
import { changeOrganization, companies, companyOrder, initialOrganization, makeDirectory, type Directory, type Organization, type OrganizationChange, type User } from "@/lib/org"
import { initialCeoLetters, initialLetters, operationalLetters, refreshSampleEvidence } from "@/lib/seed"
import type { CartableTab, DecisionAction, FormTemplate, Letter, PreparedLetter, RangeKey } from "@/lib/types"
import { act as runAct, registerLetter, resubmit as runResubmit } from "@/lib/workflow"

const SEED_REVISION = 2
const STORAGE_KEY = "nami-toyur-demo-v2"
const CEO_STORAGE_KEY = "nami-toyur-ceo-demo-v1"

type State = {
  organization: Organization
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
  organization?: Organization
  activity?: Activity[]
  version: 2
  seedRevision?: number
  currentUserId: string
  letters: Letter[]
  forms: FormTemplate[]
  formDrafts?: FormTemplate[]
}

function freshPersisted(ceo = false): Persisted {
  return { version: 2, seedRevision: SEED_REVISION, currentUserId: ceo ? "amirhossein" : "reza", letters: ceo ? initialCeoLetters() : initialLetters(), forms: initialForms() }
}

const seed = freshPersisted()

const initialState: State = {
  organization: initialOrganization(),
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
  | { type: "update-organization"; change: OrganizationChange }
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
    case "update-organization": {
      const directory = makeDirectory(state.organization)
      const actor = directory.userById(state.currentUserId)
      if (!actor || !directory.hasPermission(actor, "admin")) return state
      const organization = changeOrganization(state.organization, action.change)
      return typeof organization === "string" ? state : { ...state, organization }
    }
    case "hydrate":
      return {
        ...initialState,
        organization: action.payload.organization ?? initialOrganization(),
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
  directory: Directory
  saveOrganization: (change: OrganizationChange) => string | undefined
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
    }
    if ((parsed.seedRevision ?? 0) < SEED_REVISION) {
      parsed.forms = parsed.forms.map(adoptDeliveryChoices)
      parsed.formDrafts = parsed.formDrafts.map(adoptDeliveryChoices)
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
      organization: state.organization,
      seedRevision: SEED_REVISION,
      activity: state.activity,
      currentUserId: state.currentUserId,
      letters: state.letters,
      forms: state.forms,
      formDrafts: state.formDrafts,
    }
    if (state.ceoDemo) window.sessionStorage.setItem(CEO_STORAGE_KEY, JSON.stringify(payload))
    else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  }, [state.organization, state.hydrated, state.ceoDemo, state.currentUserId, state.letters, state.forms, state.formDrafts, state.activity])

  const api = useMemo<Store>(() => {
    const directory = makeDirectory(state.organization)
    const currentUser = directory.userById(state.currentUserId) ?? directory.users[1]!
    return {
      currentUser,
      directory,
      saveOrganization: (change) => {
        if (!directory.hasPermission(currentUser, "admin")) return "دسترسی مدیریت سامانه لازم است."
        const result = changeOrganization(state.organization, change)
        if (typeof result === "string") return result
        dispatch({ type: "update-organization", change })
      },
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
      users: directory.users,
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
        if (!canEditForm(currentUser, form, directory)) return
        const draft = state.formDrafts.find((item) => item.id === form.id)
        const previous = draft ?? state.forms.find((item) => item.id === form.id)
        if (draft && JSON.stringify(draft) === JSON.stringify(form)) return
        dispatch({ type: "save-draft", form, entry: formActivity(previous ? "edit" : "draft", currentUser, form, previous, directory) })
      },
      publishForm: (form) => {
        if (!canEditForm(currentUser, form, directory)) return "اجازه انتشار این فرم را ندارید."
        const issue = validateForm(form, directory)
        if (issue) return issue
        const published = state.forms.find((item) => item.id === form.id)
        dispatch({ type: "publish-form", form, entry: formActivity(published ? "republish" : "publish", currentUser, form, published, directory) })
      },
      discardDraft: (id) => {
        const draft = state.formDrafts.find((item) => item.id === id)
        if (draft && canEditForm(currentUser, draft, directory)) dispatch({ type: "discard-draft", id, entry: formActivity("discard", currentUser, draft, undefined, directory) })
      },
      removeForm: (id) => {
        const form = state.formDrafts.find((item) => item.id === id) ?? state.forms.find((item) => item.id === id)
        const published = state.forms.some((item) => item.id === id)
        if (form && canEditForm(currentUser, form, directory)) dispatch({ type: "remove-form", id, entry: formActivity(published ? "remove" : "discard", currentUser, form, undefined, directory) })
      },
      act: (letterId, action, note) => {
        const letter = state.letters.find((item) => item.id === letterId)
        if (!letter) return { error: "نامه پیدا نشد." }
        const result = runAct(letter, state.currentUserId, action, note, TODAY, undefined, directory)
        if (!result.ok) return { error: result.error }
        dispatch({ type: "replace-letter", letter: result.letter, entry: letterActivity(result.letter, currentUser.id, action, letter, directory) })
        return { message: result.message }
      },
      resubmit: (letterId, body) => {
        const letter = state.letters.find((item) => item.id === letterId)
        if (!letter) return { error: "نامه پیدا نشد." }
        const result = runResubmit(letter, state.currentUserId, body, TODAY, directory)
        if (!result.ok) return { error: result.error }
        dispatch({ type: "replace-letter", letter: result.letter, entry: letterActivity(result.letter, currentUser.id, "resubmit", undefined, directory) })
        return { message: result.message }
      },
      sendReviewed: (prepared) => {
        if (prepared.requesterId !== currentUser.id) return { error: "فرم را با نقش ثبت‌کننده باز کنید." }
        const letter = registerLetter(state.letters, prepared)
        dispatch({ type: "add-letter", letter, entry: letterActivity(letter, currentUser.id, "register", undefined, directory) })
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
