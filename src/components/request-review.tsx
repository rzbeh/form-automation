"use client"

import { Pencil, Send, UsersRound } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { LetterDocument } from "@/components/letter-document"
import { RequestSteps } from "@/components/forms-view"
import { RoutePreview } from "@/components/route-preview"
import { formatToman, toFa } from "@/lib/dates"
import { useStore } from "@/lib/store"
import type { Attachment, PreparedLetter } from "@/lib/types"

type Props = {
  letter: PreparedLetter
  originalCode?: string
  attachments?: Attachment[]
  original?: PreparedLetter
  onEdit: () => void
  onSend: () => Promise<string | undefined>
}

export function RequestReview({ letter, originalCode, original, attachments, onEdit, onSend }: Props) {
  const { actorName } = useStore().directory
  const title = useRef<HTMLHeadingElement>(null)
  const sent = useRef(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")
  const first = letter.steps.find((step) => step.mode !== "cc")
  const recipientCount = first?.assigneeIds.length ?? 0
  const bulkLetter = letter.kind === "correspondence" && letter.steps.length > 1
  const amountChanged = original?.amount != null && letter.amount != null && original.amount !== letter.amount
  useEffect(() => { title.current?.focus() }, [])

  async function confirm() {
    if (sent.current) return
    sent.current = true
    setSending(true)
    const problem = await onSend()
    if (problem) {
      sent.current = false
      setError(problem)
      setSending(false)
      return
    }
  }

  return (
    <div className="request-workspace">
      <header className="request-heading">
        <h1 tabIndex={-1} ref={title}>بازبینی و ارسال</h1>

      </header>
      {amountChanged && <p className="surface px-4 py-3 text-sm leading-7">
        برآورد قبلی {formatToman(original.amount!)} بود. <strong>برآورد اصلاح‌شده {formatToman(letter.amount!)} است.</strong>
      </p>}
      {!originalCode && <RequestSteps current={3} />}
      <LetterDocument letter={letter} code={originalCode} attachments={attachments} showTitle />
      <section className="surface review-delivery">
        <div className="review-recipient">
          <UsersRound size={19} aria-hidden="true" />
          <div><small>{recipientCount > 1 ? "گیرندگان پس از ارسال" : "گیرنده پس از ارسال"}</small><strong>{bulkLetter ? `${toFa(letter.steps.length)} امضاکننده به ترتیب` : first?.assigneeIds.map(actorName).join(" و ")}</strong></div>
        </div>
        <details open={amountChanged || undefined}>
          <summary>مشاهده مسیر کامل درخواست</summary>
          <RoutePreview steps={letter.steps} />
        </details>
        {error && <p className="request-error" role="alert">{error}</p>}
        <footer className="request-actions">
          <button type="button" className="quiet-link" onClick={onEdit} disabled={sending}>
            <Pencil size={15} />ویرایش اطلاعات
          </button>
          <button type="button" className="primary-action" onClick={confirm} disabled={sending}>
            <Send size={15} />{sending ? "ارسال شد" : "تأیید و ارسال"}
          </button>
        </footer>
      </section>
    </div>
  )
}
