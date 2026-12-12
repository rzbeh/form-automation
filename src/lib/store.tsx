"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { deskOrganization, submissionOf, type DeskCommand, type DeskSnapshot } from "@/lib/desk"
import { makeDirectory, type OrganizationChange, type User } from "@/lib/org"
import type { CartableTab, DecisionAction, FormTemplate, PreparedLetter, SignatureStrokes } from "@/lib/types"

type Reply = { error?: string; message?: string; id?: string; snapshot?: DeskSnapshot }
type DecisionResult = { error: string } | { message: string }
const fallback = deskOrganization()

type Store = {
  directory: ReturnType<typeof makeDirectory>
  currentUser: User
  users: User[]
  hydrated: boolean
  signedIn: boolean
  signIn: (username: string, password: string) => Promise<string | undefined>
  signOut: () => Promise<void>
  letters: DeskSnapshot["letters"]
  forms: FormTemplate[]
  formDrafts: FormTemplate[]
  activity: DeskSnapshot["activity"]
  search: string
  cartableTab: CartableTab
  setSearch: (value: string) => void
  setCartableTab: (value: CartableTab) => void
  mySignature: SignatureStrokes
  saveSignature: (strokes: SignatureStrokes) => Promise<string | undefined>
  saveOrganization: (change: OrganizationChange) => Promise<string | undefined>
  saveDraft: (form: FormTemplate) => Promise<string | undefined>
  discardDraft: (id: string) => Promise<string | undefined>
  publishForm: (form: FormTemplate) => Promise<string | undefined>
  removeForm: (id: string) => Promise<string | undefined>
  act: (id: string, action: Exclude<DecisionAction, "resubmit">, note: string) => Promise<DecisionResult>
  resubmit: (id: string, body: string | PreparedLetter) => Promise<DecisionResult>
  sendReviewed: (letter: PreparedLetter) => Promise<{ error: string } | { id: string }>
}

const StoreContext = createContext<Store | null>(null)

async function request(payload?: DeskCommand | { type: "login"; username: string; password: string } | { type: "logout" }): Promise<Reply> {
  try {
    const response = await fetch("/api/desk", payload ? {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    } : { cache: "no-store" })
    return await response.json() as Reply
  } catch {
    return { error: "ارتباط با سرور برقرار نشد." }
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<DeskSnapshot | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [search, setSearch] = useState("")
  const [cartableTab, setCartableTab] = useState<CartableTab>("all")
  const [drafts, setDrafts] = useState<Record<string, FormTemplate>>({})
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const epoch = useRef(0)

  const refresh = useCallback(async () => {
    const generation = epoch.current
    const reply = await request()
    if (generation !== epoch.current) return
    if (reply.snapshot) setSnapshot((current) => current && current.revision > reply.snapshot!.revision ? current : reply.snapshot!)
    else if (reply.error === "برای ادامه وارد حساب خود شوید.") setSnapshot(null)
    setHydrated(true)
  }, [])

  useEffect(() => {
    const firstLoad = window.setTimeout(() => void refresh(), 0)
    return () => window.clearTimeout(firstLoad)
  }, [refresh])
  const userId = snapshot?.userId
  useEffect(() => {
    if (!userId) return
    const check = () => { if (document.visibilityState === "visible") void refresh() }
    const poll = window.setInterval(check, 3000)
    window.addEventListener("focus", check)
    return () => { window.clearInterval(poll); window.removeEventListener("focus", check) }
  }, [userId, refresh])

  const run = useCallback((command: DeskCommand) => {
    const generation = epoch.current
    const operation = queue.current.then(async () => {
      if (generation !== epoch.current) return { error: "نشست تغییر کرده است." } as Reply
      const reply = await request(command)
      if (generation === epoch.current && reply.snapshot) {
        const next = reply.snapshot
        setSnapshot((current) => current && current.revision > next.revision ? current : next)
      }
      return reply
    })
    queue.current = operation.catch(() => {})
    return operation
  }, [])

  const api = useMemo<Store>(() => {
    const directory = makeDirectory(snapshot?.organization ?? fallback)
    const currentUser = directory.userById(snapshot?.userId ?? "") ?? directory.users[0]
    const letters = snapshot?.letters ?? []
    const decision = async (command: DeskCommand): Promise<DecisionResult> => {
      const reply = await run(command)
      return reply.error ? { error: reply.error } : { message: reply.message ?? "ذخیره شد." }
    }
    return {
      directory, currentUser, users: directory.users, letters, search, cartableTab, setSearch, setCartableTab,
      hydrated, signedIn: !!snapshot, activity: snapshot?.activity ?? [], forms: snapshot?.forms ?? [],
      formDrafts: [...Object.values(drafts), ...(snapshot?.formDrafts ?? []).filter((item) => !drafts[item.id])],
      signIn: async (username, password) => {
        const generation = ++epoch.current
        const reply = await request({ type: "login", username, password })
        if (generation !== epoch.current) return "نشست تغییر کرده است."
        if (!reply.snapshot) return reply.error ?? "ورود انجام نشد."
        setSearch("")
        setCartableTab("all")
        setDrafts({})
        setSnapshot(reply.snapshot)
      },
      signOut: async () => {
        ++epoch.current
        await queue.current
        const reply = await request({ type: "logout" })
        if (reply.error) { toast.error(reply.error); return }
        setSnapshot(null)
        setDrafts({})
      },
      mySignature: snapshot?.mySignature ?? [],
      saveSignature: async (strokes) => (await run({ type: "signature", strokes })).error,
      saveOrganization: async (change) => (await run({ type: "organization", change })).error,
      saveDraft: async (form) => {
        setDrafts((current) => ({ ...current, [form.id]: form }))
        const reply = await run({ type: "save-draft", form })
        setDrafts((current) => {
          if (current[form.id] !== form) return current
          const next = { ...current }
          delete next[form.id]
          return next
        })
        if (reply.error) toast.error(reply.error)
        return reply.error
      },
      publishForm: async (form) => (await run({ type: "publish-form", form })).error,
      discardDraft: async (id) => (await run({ type: "discard-draft", id })).error,
      removeForm: async (id) => (await run({ type: "remove-form", id })).error,
      act: (id, action, note) => decision({ type: "act", id, action, note, stepId: letters.find((letter) => letter.id === id)?.steps.find((step) => step.status === "active")?.id }),
      resubmit: (id, body) => decision({ type: "revise", id, submission: typeof body === "string" ? body : submissionOf(body) }),
      sendReviewed: async (letter) => {
        const reply = await run({ type: "send", submission: submissionOf(letter) })
        return reply.id ? { id: reply.id } : { error: reply.error ?? "نامه ثبت نشد." }
      },
    }
  }, [snapshot, hydrated, search, cartableTab, drafts, run])

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>
}

export function useStore() {
  const store = useContext(StoreContext)
  if (!store) throw new Error("useStore خارج از StoreProvider صدا زده شد.")
  return store
}
