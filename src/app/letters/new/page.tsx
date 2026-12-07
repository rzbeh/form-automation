import { NewLetterView } from "@/components/new-letter-view"
import { Suspense } from "react"

export const instant = false

export default function Page() {
  return <Suspense fallback={<p role="status">در حال آماده‌سازی فرم…</p>}><NewLetterView /></Suspense>
}
