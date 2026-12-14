"use client"

import Image from "next/image"
import { Building2, Upload, Trash2 } from "lucide-react"
import { useId, useRef } from "react"
import { Button } from "@/components/ui/button"
import { companyCover } from "@/lib/company-covers"
import type { Company } from "@/lib/org"
import { acceptedPhotoTypes, prepareProfilePhoto } from "@/lib/profile-photo"

type Props = {
  company?: Company
  photo?: string | null
  onChange: (photo: string | null | undefined) => void
  onBusy: (busy: boolean) => void
  onError: (message: string) => void
}

export function UnitPhotoEditor({ company, photo, onChange, onBusy, onError }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const original = company && companyCover({ ...company, photoKey: undefined })
  const saved = company && companyCover(company)
  const src = photo === "default" ? original?.image : photo === undefined ? saved?.image : photo
  return <fieldset className="unit-photo-editor">
    <legend>عکس کارتابل واحد</legend>
    <div className="unit-photo-preview">
      {src ? <Image alt="پیش‌نمایش جلد کارتابل" src={src} fill unoptimized /> : <Building2 size={26}/>}
    </div>
    <div className="unit-photo-actions">
      <input id={id} type="file" ref={input} hidden accept={acceptedPhotoTypes.join(",")} aria-label="فایل عکس واحد"
        onChange={async (event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (!file) return
          onBusy(true)
          onError("")
          try { onChange(await prepareProfilePhoto(file, "cover")) }
          catch (error) { onError(error instanceof Error ? error.message : "تصویر خوانده نشد.") }
          finally { onBusy(false) }
        }}/>
      <Button type="button" variant="outline" onClick={() => input.current?.click()}><Upload size={15}/>{src ? "تغییر عکس" : "انتخاب عکس"}</Button>
      {src && <Button type="button" variant="ghost" onClick={() => onChange(null)}><Trash2 size={15}/>حذف عکس</Button>}
      {original && src !== original.image && <Button type="button" variant="ghost" onClick={() => onChange("default")}>عکس اولیه</Button>}
    </div>
  </fieldset>
}
