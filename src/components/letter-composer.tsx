"use client"

import { ArrowLeft, Route, UsersRound } from "lucide-react"
import type { FormEvent } from "react"
import { BuilderMoves } from "@/components/builder-questions"
import { EmployeeField } from "@/components/employee-field"
import { Letterhead } from "@/components/letter-document"
import { Button } from "@/components/ui/button"
import { tehranDate, toFa } from "@/lib/dates"
import { correspondenceFields, encodeSelection, type correspondenceAddress } from "@/lib/employee-forms"
import { moveBuilderItem } from "@/lib/form-builder"
import { useStore } from "@/lib/store"
import type { Letter } from "@/lib/types"

type ComposerProps = {
  address: ReturnType<typeof correspondenceAddress>
  values: Record<string, string>
  errors: Record<string, string>
  problem: string
  revision?: Letter
  saving: boolean
  onChange: (variable: string, value: string) => void
  onPreview: (event: FormEvent<HTMLFormElement>) => void
}

export function LetterComposer({ address, values, errors, problem, revision, saving, onChange, onPreview }: ComposerProps) {
  const { currentUser, directory } = useStore()
  const { companies, recipients, destinations, available } = address
  const order = recipients.map((person) => person.id)

  const managers = destinations.flatMap((id) => {
    const manager = available.find((person) => person.id === directory.companyManager[id])
    return manager && !order.includes(manager.id) ? [manager] : []
  })

  function field(key: keyof typeof correspondenceFields) {
    return {
      field: correspondenceFields[key],
      value: values[key] ?? "",
      error: errors[key],
      onChange: (value: string) => onChange(key, value),
    }
  }

  return <form className="compose-layout" noValidate onSubmit={onPreview}>
    <article className="letter-paper compose-sheet">
      <Letterhead companyId={revision?.companyId ?? currentUser.companyId} date={tehranDate(new Date())}
        code={revision?.code} attachmentCount={revision?.attachments.length} />
      <p className="compose-author"><b>از</b>{currentUser.name}، {currentUser.title}</p>
      <fieldset disabled={saving} className="compose-fields">
        <EmployeeField {...field("company")} choices={companies.map((id) => ({ value: id, label: directory.companies[id].name }))} />
        <EmployeeField {...field("recipient")} disabled={!destinations.length}
          choices={available.map((person) => ({ value: person.id, label: [person.name, person.title, directory.companies[person.companyId].name].join(" · ") }))} />
        <EmployeeField {...field("subject")} placeholder="موضوع نامه را بنویسید" />
        <EmployeeField {...field("body")} placeholder="با سلام و احترام،" />
      </fieldset>
    </article>
    <aside className="compose-delivery">
      <section className="surface compose-route">
        <h2><Route size={18}/>ترتیب امضا<span className="office-count">{toFa(order.length)}</span></h2>
        {managers.length > 0 && <div className="flex flex-wrap gap-2">
          {managers.map((manager) => <Button key={manager.id} type="button" size="sm" variant="outline" disabled={saving}
            onClick={() => onChange("recipient", encodeSelection([...order, manager.id]))}>
            افزودن مدیر {directory.companies[manager.companyId].name}
          </Button>)}
        </div>}
        {recipients.length ? <ol aria-label="ترتیب امضای نامه">
          {recipients.map((person, index) => <li key={person.id}>
            <span className="route-number">{toFa(index + 1)}</span>
            <div><strong>{person.name}</strong><small>{directory.companies[person.companyId].name}</small></div>
            {order.length > 1 && <BuilderMoves index={index} length={order.length} label={person.name}
              onMove={(offset) => onChange("recipient", encodeSelection(moveBuilderItem(order, index, offset)))} />}
          </li>)}
        </ol> : <p><UsersRound size={20}/>هنوز گیرنده‌ای انتخاب نشده است.</p>}
      </section>
      <section className="surface compose-submit">
        <EmployeeField {...field("needed")} disabled={saving} />
        {problem && <p role="alert" className="request-error">{problem}</p>}
        <Button type="submit" disabled={saving} className="primary-action">بازبینی نامه<ArrowLeft /></Button>
      </section>
    </aside>
  </form>
}
