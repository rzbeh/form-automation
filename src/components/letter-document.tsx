import { Paperclip } from "lucide-react"
import type { ReactNode } from "react"
import { BrandMark } from "@/components/brand-mark"
import { formatJalali, formatToman, toFa } from "@/lib/dates"
import { priorityLabel } from "@/lib/labels"
import { useStore } from "@/lib/store"
import type { Attachment, PreparedLetter } from "@/lib/types"

type Props = {
  letter: PreparedLetter
  code?: string
  attachments?: Attachment[]
  showTitle?: boolean
  children?: ReactNode
}

export function LetterDocument({ letter, code, attachments = [], showTitle, children }: Props) {
  const { actorName, companies } = useStore().directory
  const details = [
    { label: "ثبت‌کننده", value: actorName(letter.requesterId) },
    { label: "تاریخ نامه", value: formatJalali(letter.createdAt) },
    { label: "مهلت", value: formatJalali(letter.deadline) },
  ]
  if (letter.kind === "correspondence") details.splice(1, 0, { label: (letter.steps[0]?.assigneeIds.length ?? 0) > 1 ? "گیرندگان" : "گیرنده", value: letter.summary })
  if (letter.quantity) details.push({ label: "مقدار", value: toFa(letter.quantity) })
  if (letter.amount != null) details.push({ label: "مبلغ", value: formatToman(letter.amount) })
  if (showTitle) details.push({ label: "اولویت", value: priorityLabel[letter.priority] })
  return (
    <article className="surface letter-paper">
      <header className="paper-head">
        <div><BrandMark compact /><strong>{companies[letter.companyId].full}</strong></div>
        {code ? <bdi>{code}</bdi> : <span className="draft-mark">پیش‌نویس</span>}
      </header>
      {showTitle && <h2 className="document-title">{letter.title}</h2>}
      <dl className="mb-5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
        {details.map(({ label, value }) => (
          <div key={label} className="rounded-lg bg-muted px-3 py-2.5">
            <dt className="text-[11px] text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="letter-body">{toFa(letter.body)}</p>
      {Boolean(letter.additionalFields?.length) && (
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
                <a className="quiet-link shrink-0" href={`${process.env.NEXT_PUBLIC_BASE_PATH}/documents/feed-estimate.pdf`} target="_blank" rel="noopener noreferrer">مشاهده پیش‌فاکتور</a> :
                <span className="text-muted-foreground">{toFa(file.meta)} · بدون فایل</span>}
            </li>
          ))}
        </ul>
      )}
      {children}
    </article>
  )
}
