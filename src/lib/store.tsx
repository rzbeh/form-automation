"use client"

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react"
import { TODAY } from "@/lib/dates"
import { blankForm, fileTemplate, initialForms } from "@/lib/forms"
import { userById, users, type User } from "@/lib/org"
import { initialLetters } from "@/lib/seed"
import type { CartableTab, DecisionAction, Draft, DraftInput, FormTemplate, Letter, RangeKey } from "@/lib/types"
import { act as runAct, createLetter, resubmit as runResubmit } from "@/lib/workflow"

const STORAGE_KEY = "nami-toyur-demo-v2"

type State = {
  currentUserId: string
  letters: Letter[]
  forms: FormTemplate[]
  search: string
  range: RangeKey
  cartableTab: CartableTab
}

type Persisted = {
  version: 2
  currentUserId: string
  letters: Letter[]
  forms: FormTemplate[]
}

function freshPersisted(): Persisted {
  return { version: 2, currentUserId: "reza", letters: initialLetters(), forms: initialForms() }
}

const seed = freshPersisted()

const initialState: State = {
  currentUserId: seed.currentUserId,
  letters: seed.letters,
  forms: seed.forms,
  search: "",
  range: "month",
  cartableTab: "action",
}

type Action =
  | { type: "hydrate"; payload: Persisted }
  | { type: "set-user"; id: string }
  | { type: "set-search"; value: string }
  | { type: "set-range"; value: RangeKey }
  | { type: "set-tab"; value: CartableTab }
  | { type: "replace-letter"; letter: Letter }
  | { type: "add-letter"; letter: Letter }
  | { type: "save-form"; form: FormTemplate }
  | { type: "remove-form"; id: string }
  | { type: "reset" }

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "hydrate":
      return {
        ...state,
        currentUserId: action.payload.currentUserId,
        letters: action.payload.letters,
        forms: action.payload.forms,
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
        ...state,
        letters: state.letters.map((letter) => (letter.id === action.letter.id ? action.letter : letter)),
      }
    case "add-letter":
      return { ...state, letters: [action.letter, ...state.letters] }
    case "save-form": {
      const exists = state.forms.some((form) => form.id === action.form.id)
      return {
        ...state,
        forms: exists
          ? state.forms.map((form) => (form.id === action.form.id ? action.form : form))
          : [action.form, ...state.forms],
      }
    }
    case "remove-form":
      return { ...state, forms: state.forms.filter((form) => form.id !== action.id) }
    case "reset":
      return {
        ...freshPersisted(),
        search: "",
        range: "month",
        cartableTab: "action",
      }
    default:
      return state
  }
}

type Store = {
  currentUser: User
  users: User[]
  letters: Letter[]
  forms: FormTemplate[]
  search: string
  range: RangeKey
  cartableTab: CartableTab
  setUser: (id: string) => void
  setSearch: (value: string) => void
  setRange: (value: RangeKey) => void
  setCartableTab: (value: CartableTab) => void
  reset: () => void
  saveForm: (form: FormTemplate) => void
  removeForm: (id: string) => void
  startForm: () => FormTemplate
  act: (
    letterId: string,
    action: Exclude<DecisionAction, "resubmit">,
    note: string
  ) => { error: string } | { message: string }
  resubmit: (letterId: string, body: string) => { error: string } | { message: string }
  create: (draft: DraftInput) => { error: string } | { id: string; message: string }
  fileForm: (
    formId: string,
    values: Record<string, string>
  ) => { error: string } | { id: string; message: string }
}

const StoreContext = createContext<Store | null>(null)

function readPersisted(): Persisted | null {
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Persisted
    if (parsed.version !== 2 || !Array.isArray(parsed.letters) || !parsed.currentUserId) return null
    if (!Array.isArray(parsed.forms) || parsed.forms.length === 0) parsed.forms = initialForms()
    return parsed
  } catch {
    window.localStorage.removeItem(STORAGE_KEY)
    return null
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const skipWrite = useRef(true)

  useEffect(() => {
    const payload = readPersisted()
    if (payload) dispatch({ type: "hydrate", payload })
  }, [])

  useEffect(() => {
    if (skipWrite.current) {
      skipWrite.current = false
      return
    }
    const payload: Persisted = {
      version: 2,
      currentUserId: state.currentUserId,
      letters: state.letters,
      forms: state.forms,
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  }, [state.currentUserId, state.letters, state.forms])

  const api = useMemo<Store>(() => {
    const currentUser = userById(state.currentUserId) ?? users[1]!
    return {
      currentUser,
      users,
      letters: state.letters,
      forms: state.forms,
      search: state.search,
      range: state.range,
      cartableTab: state.cartableTab,
      setUser: (id) => dispatch({ type: "set-user", id }),
      setSearch: (value) => dispatch({ type: "set-search", value }),
      setRange: (value) => dispatch({ type: "set-range", value }),
      setCartableTab: (value) => dispatch({ type: "set-tab", value }),
      reset: () => dispatch({ type: "reset" }),
      saveForm: (form) => dispatch({ type: "save-form", form }),
      removeForm: (id) => dispatch({ type: "remove-form", id }),
      startForm: () => {
        const form = blankForm(currentUser)
        dispatch({ type: "save-form", form })
        return form
      },
      act: (letterId, action, note) => {
        const letter = state.letters.find((item) => item.id === letterId)
        if (!letter) return { error: "نامه پیدا نشد." }
        const result = runAct(letter, state.currentUserId, action, note, TODAY)
        if (!result.ok) return { error: result.error }
        dispatch({ type: "replace-letter", letter: result.letter })
        return { message: result.message }
      },
      resubmit: (letterId, body) => {
        const letter = state.letters.find((item) => item.id === letterId)
        if (!letter) return { error: "نامه پیدا نشد." }
        const result = runResubmit(letter, state.currentUserId, body, TODAY)
        if (!result.ok) return { error: result.error }
        dispatch({ type: "replace-letter", letter: result.letter })
        return { message: result.message }
      },
      create: (draft) => {
        const result = createLetter(state.letters, { ...draft, requesterId: state.currentUserId } as Draft, TODAY)
        if (!result.ok) return { error: result.error }
        dispatch({ type: "add-letter", letter: result.letter })
        return { id: result.letter.id, message: result.message }
      },
      fileForm: (formId, values) => {
        const form = state.forms.find((item) => item.id === formId)
        if (!form) return { error: "این فرم دیگر در فهرست نیست." }
        const result = fileTemplate(state.letters, form, state.currentUserId, values, TODAY)
        if (!result.ok) return { error: result.error }
        dispatch({ type: "add-letter", letter: result.letter })
        return { id: result.letter.id, message: result.message }
      },
    }
  }, [state])

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error("useStore خارج از StoreProvider صدا زده شد.")
  return store
}
