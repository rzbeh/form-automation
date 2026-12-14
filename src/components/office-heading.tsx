import { ArrowRight } from "lucide-react"
import Link from "next/link"
import type { ReactNode, Ref } from "react"

export function OfficeHeading({ title, subtitle, back, backControl, actions, headingRef }: {
  title: string
  subtitle?: string
  back?: { href: string; label: string }
  backControl?: ReactNode
  actions?: ReactNode
  headingRef?: Ref<HTMLHeadingElement>
}) {
  return <header className="office-heading">
    <div>
      {back ? <Link className="desk-back" href={back.href}><ArrowRight size={16}/>{back.label}</Link> : backControl}
      <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </div>
    {actions && <div className="office-actions">{actions}</div>}
  </header>
}
