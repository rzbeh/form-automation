"use client"

import { Camera, ContactRound, Trash2 } from "lucide-react"
import { useRef, useState, type ChangeEvent } from "react"
import { SignaturePad } from "@/components/signature-pad"
import { OfficeHeading } from "@/components/office-heading"
import { Avatar } from "@/components/person"
import { Button } from "@/components/ui/button"

import { acceptedPhotoTypes, prepareProfilePhoto, saveProfilePhoto, useProfilePhoto } from "@/lib/profile-photo"
import { useStore } from "@/lib/store"

export function ProfileView() {
  const { directory: { companies }, currentUser, hydrated } = useStore()
  if (!hydrated) return <p role="status">در حال آماده‌سازی پروفایل…</p>
  const company = companies[currentUser.companyId]
  const details = [
    ["نام و نام خانوادگی", currentUser.name],
    ["سمت", currentUser.title],
    ["شرکت", company.full],
    ["محل خدمت", company.place],
  ]

  return (
    <div className="office-workspace">
      <OfficeHeading title="پروفایل من" subtitle={currentUser.name}
        actions={<a className="office-button" href="#my-signature">امضای من</a>} />
      <div className="profile-layout">
      <section id="my-signature">
        <SignaturePad key={currentUser.id} />
      </section>
      <div className="surface overflow-hidden">
        <ProfilePhotoEditor key={currentUser.id} userId={currentUser.id} />
        <section aria-labelledby="employment-heading">
          <div className="panel-heading">
            <div className="section-title">
              <span className="heading-icon"><ContactRound aria-hidden /></span>
              <h2 id="employment-heading">مشخصات سازمانی</h2>
            </div>
          </div>
          <dl className="grid gap-x-10 gap-y-5 px-5 pb-7 sm:grid-cols-2">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="mb-1 text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      </div>
    </div>
  )
}

function ProfilePhotoEditor({ userId }: { userId: string }) {
  const photo = useProfilePhoto(userId)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState("")
  const [error, setError] = useState("")

  function save(value: string | null) {
    try {
      saveProfilePhoto(userId, value)
      setError("")
      setStatus(value ? "عکس پروفایل ذخیره شد." : "عکس پروفایل حذف شد.")
    } catch {
      setStatus("")
      setError("تغییر عکس ذخیره نشد. فضای ذخیره‌سازی مرورگر را بررسی کنید.")
    }
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ""
    setError("")
    setStatus("در حال آماده‌سازی عکس…")
    setBusy(true)
    try {
      const value = await prepareProfilePhoto(file)
      if (input.current) save(value)
    } catch (err) {
      if (input.current) {
        setStatus("")
        setError(err instanceof Error ? err.message : "عکس بارگذاری نشد.")
      }
    } finally {
      if (input.current) setBusy(false)
    }
  }

  return (
    <section aria-labelledby="photo-heading" className="flex flex-wrap items-center gap-x-6 gap-y-4 border-b border-border bg-muted p-5 sm:p-7">
      <Avatar userId={userId} size="lg" />
      <div>
        <h2 id="photo-heading" className="mb-1 text-lg font-bold">عکس پروفایل</h2>
        <p id="photo-formats" className="text-xs leading-6 text-muted-foreground">
          فرمت JPG، PNG یا WebP، حداکثر ۱۰ مگابایت
        </p>
        <input ref={input} hidden disabled={busy} type="file" accept={acceptedPhotoTypes.join(",")}
          aria-label="انتخاب عکس پروفایل" onChange={upload} />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="lg" disabled={busy} aria-describedby="photo-formats" onClick={() => input.current?.click()}>
            <Camera aria-hidden />{photo ? "تغییر عکس" : "انتخاب عکس"}
          </Button>
          {photo && <Button variant="ghost" size="lg" disabled={busy} onClick={() => save(null)}>
            <Trash2 aria-hidden />حذف عکس
          </Button>}
        </div>
        <p role="status" className="text-xs text-[#41543c] not-empty:mt-2">{status}</p>
        <p role="alert" className="text-xs text-destructive not-empty:mt-2">{error}</p>
      </div>
    </section>
  )
}
