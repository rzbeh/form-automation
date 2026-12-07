import { FormEditor } from "@/components/form-editor"
import { Suspense } from "react"
import { LocalRecord } from "@/components/local-record"
import { initialForms } from "@/lib/forms"

export function generateStaticParams() {
  return [...initialForms().map(({ id }) => ({ id })), { id: "view" }]
}

export default async function Page({ params }: PageProps<"/forms/[id]">) {
  const { id } = await params
  if (id === "view") return <Suspense fallback={null}><LocalRecord collection="forms" /></Suspense>
  return <FormEditor id={id} />
}
