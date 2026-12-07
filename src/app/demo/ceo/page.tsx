"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useStore } from "@/lib/store"

export default function CeoDemoPage() {
  const { hydrated, enterCeoDemo } = useStore()
  const router = useRouter()
  useEffect(() => {
    if (!hydrated) return
    enterCeoDemo()
    router.replace("/")
  }, [hydrated, enterCeoDemo, router])
  return <p role="status">در حال باز کردن میز مدیرعامل…</p>
}
