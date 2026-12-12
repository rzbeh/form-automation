import { LetterView } from "@/components/letter-view"
import { Suspense } from "react"
import { LocalRecord } from "@/components/local-record"
import { initialLetters } from "@/lib/seed"

export function generateStaticParams() {
  return [...initialLetters().map(({ id }) => ({ id })), { id: "view" }]
}

export default async function Page({ params }: PageProps<"/letters/[id]">) {
  const { id } = await params
  if (id === "view") return <Suspense fallback={null}><LocalRecord collection="letters" /></Suspense>
  return <Suspense fallback={null}><LetterView id={id} /></Suspense>
}
