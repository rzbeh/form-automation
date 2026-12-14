import { Paperclip } from "lucide-react"
import { SignatureInk } from "@/components/signature-pad"
import { BrandMark } from "@/components/brand-mark"
import { formatJalali, formatToman, toFa } from "@/lib/dates"
import { priorityLabel } from "@/lib/labels"
import { useStore } from "@/lib/store"
import type { Attachment, Letter, PreparedLetter } from "@/lib/types"

type Props = {
  letter: PreparedLetter & Partial<Pick<Letter, "status">>
  code?: string
  attachments?: Attachment[]
  showTitle?: boolean
  sealed?: boolean
}

export function Letterhead({ companyId, date, code, attachmentCount = 0 }: {
  companyId: string
  date: PreparedLetter["createdAt"]
  code?: string
  attachmentCount?: number
}) {
  const { companies } = useStore().directory
  return (
      <header className="paper-head">
        <div><BrandMark compact /><strong>{companies[companyId].full}</strong></div>
        <span>به نام خدا</span>
        <dl className="official-meta">
          <div><dt>شماره</dt><dd>{code ? <bdi>{toFa(code)}</bdi> : "پیش‌نویس"}</dd></div>
          <div><dt>تاریخ</dt><dd>{formatJalali(date)}</dd></div>
          <div><dt>پیوست</dt><dd>{attachmentCount ? toFa(attachmentCount) + " مورد" : "ندارد"}</dd></div>
        </dl>
      </header>
  )
}

export function LetterDocument({ letter, code, attachments = [], showTitle, sealed }: Props) {
  const { actorName, companies, userById } = useStore().directory
  const recipients = [...new Set(letter.steps.filter((step) => step.mode !== "cc").flatMap((step) => step.assigneeIds))]
  const sender = userById(letter.requesterId)
  const Title = sealed ? "h1" : "h2"
  return (
    <article className={`letter-paper ${sealed ? "official-letter" : "draft-letter"}`}>
      <Letterhead companyId={letter.companyId} date={letter.createdAt} code={code} attachmentCount={attachments.length} />
      <div className="paper-address">
        <p><b>از</b>{letter.counterpart ?? actorName(letter.requesterId)}{!letter.counterpart && sender && `، ${sender.title}`}</p>
        {recipients.length > 0 && <p><b>به</b>{recipients.map((id) => {
          const person = userById(id)
          return person ? `${person.name} (${companies[person.companyId].name})` : actorName(id)
        }).join("، ")}</p>}
        {showTitle && <Title className="document-title"><b aria-hidden="true">موضوع</b>{letter.title}</Title>}
      </div>
      <p className="letter-body">{toFa(letter.body)}</p>
      {letter.kind !== "correspondence" && Boolean(letter.additionalFields?.length) && (
        <dl className="additional-fields">
          {letter.additionalFields?.map((item, index) => (
            <div key={index}><dt>{item.label}</dt><dd>{toFa(item.value)}</dd></div>
          ))}
        </dl>
      )}
      {attachments.length > 0 && (
        <ul className="mt-6 grid gap-2">
          {attachments.map((file) => (
            <li key={file.name} className="flex items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2 text-xs">
              <span className="inline-flex flex-wrap items-center gap-2"><Paperclip size={14} />{file.name}
                {file.document && <small className="text-muted-foreground">{file.meta}</small>}
              </span>
              {file.document === "feed-estimate" ?
                <a className="quiet-link shrink-0" href="/documents/feed-estimate.pdf" target="_blank" rel="noopener noreferrer">مشاهده پیش‌فاکتور</a> :
                <span className="text-muted-foreground">{toFa(file.meta)} · بدون فایل</span>}
            </li>
          ))}
        </ul>
      )}
      {sealed && <section className="official-signatures" aria-label="امضاهای نامه">
      <h3>امضاهای نامه</h3>
      <ol>
        {letter.steps.filter((step) => step.mode !== "cc").flatMap((step) => step.assigneeIds.map((id) => {
          const person = userById(id)
          const decision = step.decisions.find((entry) => entry.userId === id && entry.action !== "note")
          const signature = decision?.signature
          const status = decision?.action === "reject" ? "رد شد" : decision?.action === "return" ? "برگشت برای اصلاح" :
            decision?.action === "acknowledge" ? "رؤیت شد" : letter.status === "rejected" ? "گردش بسته شد" : letter.status === "returned" ? "متوقف" : "در انتظار امضا"
          return <li key={step.id + id} data-signed={Boolean(signature)}>
            <span className="sr-only">{step.title}</span>
            <strong>{signature?.name ?? actorName(id)}</strong>
            <small>{signature?.title ?? person?.title}</small>
            {signature && decision ? <>{signature.strokes?.length ? <SignatureInk strokes={signature.strokes} /> : <span className="official-mark">{signature.mark}</span>}<small>
              {formatJalali(decision.at)}{decision.time && ` · ${toFa(decision.time)}`} · <bdi>{signature.serial}</bdi>
            </small></> : <small className="official-signature-status">{status}</small>}
          </li>
        }))}
      </ol>
    </section>}
    <footer className="paper-footer">
      <span>مهلت پاسخ {formatJalali(letter.deadline)}</span>
      {letter.quantity && <span>مقدار {toFa(letter.quantity)}</span>}
      {letter.amount != null && <span>مبلغ {formatToman(letter.amount)}</span>}
      {showTitle && <span>اولویت {priorityLabel[letter.priority]}</span>}
      <strong>نسخهٔ نمایشی · {companies[letter.companyId].name}</strong>
    </footer>
    </article>
  )
}
