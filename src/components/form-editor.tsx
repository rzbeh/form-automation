"use client"

import Link from "next/link"
import { GuidedForm } from "@/components/guided-form"
import { RequestEditor } from "@/components/new-letter-view"
import { templateChoice } from "@/lib/employee-forms"
import { canEditForm, canFileForm, validateForm } from "@/lib/forms"
import { useStore } from "@/lib/store"

export function FormEditor({ id }: { id: string }) {
  const store = useStore()
  const user = store.currentUser
  const published = store.forms.find((item) => item.id === id)
  const draft = store.formDrafts.find((item) => item.id === id && canEditForm(user, item, store.directory))
  if (!store.hydrated) return <p role="status">در حال باز کردن فرم…</p>
  const form = draft ?? published
  if (form && canEditForm(user, form, store.directory)) {
    return <GuidedForm key={`${user.id}/${id}`} form={form} />
  }
  if (form && canFileForm(form, user) && !validateForm(form, store.directory)) {
    return <RequestEditor key={`${user.id}/${id}`} form={templateChoice(form)} />
  }
  return (
    <div className="surface px-6 py-16 text-center">
      <h1 className="text-lg font-semibold">این فرم در دسترس نیست</h1>
      <Link href="/forms" className="mt-4 inline-block text-sm font-medium">بازگشت به فرم‌های من</Link>
    </div>
  )
}
