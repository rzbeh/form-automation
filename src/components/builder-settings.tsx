"use client"

import { Check, Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useId, useRef, useState } from "react"
import { toast } from "sonner"
import { BuilderField } from "@/components/builder-questions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { SYSTEM_VARIABLES, tokensIn } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { FormTemplate } from "@/lib/types"

export function BuilderSettings({ form, published, drafted, onChange, onClose }: {
  form: FormTemplate; published: boolean; drafted: boolean; onChange: (form: FormTemplate) => void; onClose: () => void
}) {
  const store = useStore()
  const router = useRouter()
  const text = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const [confirm, setConfirm] = useState<"draft" | "published" | null>(null)
  const [summary, setSummary] = useState(form.summary)
  const tokens = [
    ...SYSTEM_VARIABLES.map((variable) => ({ variable, label: variable })),
    ...form.fields.map(({ variable, label }) => ({ variable, label })),
  ]
  const markers = tokens.map(({ variable, label }) => {
    const duplicate = tokens.some((item) => item.label === label && item.variable !== variable)
    const name = duplicate || /[{}]/.test(label) ? label + " · " + variable : label
    return { variable, label, marker: "【" + name + "】" }
  })
  const [content, setContent] = useState(() => form.body.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (match, name) =>
    markers.find((item) => item.variable === name.trim())?.marker ?? match))
  const [error, setError] = useState("")

  function insert(marker: string) {
    const field = text.current
    if (!field) return
    const cursor = field.selectionStart
    setContent(content.slice(0, cursor) + marker + content.slice(field.selectionEnd))
    setError("")
    requestAnimationFrame(() => {
      field.focus()
      field.setSelectionRange(cursor + marker.length, cursor + marker.length)
    })
  }

  function apply() {
    let body = content
    for (const { variable, marker } of markers) body = body.replaceAll(marker, "{{" + variable + "}}")
    if (body.trim().length < 8) { setError("متن نامه را کامل‌تر بنویسید."); return }
    if (/[【】]/.test(body) || tokensIn(body).some((key) => !tokens.some(({ variable }) => key === variable))) {
      setError("جای خالی نامعتبر را پاک کنید و از فهرست زیر دوباره اضافه کنید.")
      return
    }
    if (summary !== form.summary || body !== form.body) onChange({ ...form, body, summary })
    onClose()
  }

  return <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
    <DialogContent className="studio-dialog studio-settings" showCloseButton={false}>
      <DialogHeader>
        <DialogTitle>{confirm === "draft" ? "پیش‌نویس حذف شود؟" : confirm === "published" ? "فرم از فهرست برداشته شود؟" : "تنظیمات فرم"}</DialogTitle>
        <DialogDescription className={confirm ? undefined : "sr-only"}>
          {confirm === "published" ? "کارکنان دیگر نمی‌توانند با این فرم درخواست تازه بفرستند." :
            confirm === "draft" ? "تغییرات ذخیره‌شده در پیش‌نویس پاک می‌شوند." : "شرح، متن نامه و وضعیت فرم را مدیریت کنید."}
        </DialogDescription>
      </DialogHeader>
      {confirm ? <div className="studio-dialog-actions">
        <Button type="button" variant="destructive" onClick={async () => {
          const issue = await (confirm === "draft" ? store.discardDraft(form.id) : store.removeForm(form.id))
          if (issue) { toast.error(issue); return }
          onClose()
          router.push("/forms/builder")
        }}>تأیید حذف</Button>
        <Button type="button" variant="outline" onClick={() => setConfirm(null)}>انصراف</Button>
      </div> : <div className="studio-fields">
        <BuilderField id={id + "-summary"} label="شرح کوتاه فرم (اختیاری)">
          <Input id={id + "-summary"} value={summary} onChange={(event) => setSummary(event.target.value)} />
        </BuilderField>
        <BuilderField id={id + "-body"} label="متن نامه">
          <Textarea id={id + "-body"} ref={text} rows={7} value={content} onChange={(event) => { setContent(event.target.value); setError("") }} />
        </BuilderField>
        <fieldset><legend className="mb-2 text-sm">درج در متن نامه</legend>
          <div className="studio-suggestions">{markers.map(({ label, variable, marker }) => <Button key={variable} type="button" variant="outline" onClick={() => insert(marker)}>{label}</Button>)}</div>
        </fieldset>
        {error && <p className="studio-error" role="alert">{error}</p>}
        <DialogFooter>
          {drafted && <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirm("draft")}><Trash2 />حذف پیش‌نویس</Button>}
          {published && <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirm("published")}>برداشتن فرم منتشرشده</Button>}
          <Button type="button" variant="outline" onClick={onClose}>انصراف</Button>
          <Button type="button" onClick={apply}><Check />اعمال تغییرات</Button>
        </DialogFooter>
      </div>}
    </DialogContent>
  </Dialog>
}
