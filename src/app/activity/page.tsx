import { Suspense } from "react"
import { ActivityView } from "@/components/activity-view"
import "./activity.css"

export default function Page() {
  return <Suspense fallback={<p role="status">در حال آماده‌سازی گزارش…</p>}><ActivityView /></Suspense>
}
