"use client"

import { useSearchParams } from "next/navigation"
import { FormEditor } from "@/components/form-editor"
import { LetterView } from "@/components/letter-view"
import { useStore } from "@/lib/store"

export function LocalRecord({ collection }: { collection: "letters" | "forms" }) {
  const id = useSearchParams().get("id") ?? ""
  const { hydrated } = useStore()
  if (!hydrated) return <p role="status">در حال باز کردن پرونده…</p>
  return collection === "letters" ? <LetterView key={id} id={id} /> : <FormEditor key={id} id={id} />
}
