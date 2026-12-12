"use client"

import { ArrowLeft, ArrowRight, Check, FileText, Route, Settings2, Trash2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useId, useRef, useState } from "react"
import { toast } from "sonner"
import { BuilderApprovals } from "@/components/builder-approvals"
import { BuilderField, BuilderQuestions } from "@/components/builder-questions"
import { RequestSteps } from "@/components/forms-view"
import { LetterDocument } from "@/components/letter-document"
import { EmployeeField } from "@/components/new-letter-view"
import { RoutePreview } from "@/components/route-preview"
import { Button, buttonVariants } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ChoiceSelect, SearchChoice } from "@/components/ui/form-choice"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { formatToman, TODAY } from "@/lib/dates"
import { builderSteps, exampleAmounts, exampleValues } from "@/lib/form-builder"
import { prepareTemplate, SYSTEM_VARIABLES, validateForm } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { FormTemplate } from "@/lib/types"

type Stage = 1 | 2 | 3
const headings = ["فرم چه سؤال‌هایی دارد؟", "مسیر امضا را مشخص کنید", "فرم را امتحان کنید"]

export function GuidedForm({ form }: { form: FormTemplate }) {
  const store = useStore()
  const router = useRouter()
  const id = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const settingsButton = useRef<HTMLButtonElement>(null)
  const [stage, setStage] = useState<Stage>(1)
  const [settings, setSettings] = useState(false)
  const [problem, setProblem] = useState("")
  const [sending, setSending] = useState(false)
  const published = store.forms.some((item) => item.id === form.id)
  const drafted = store.formDrafts.some((item) => item.id === form.id)
  const scope = form.companyId === "all" ? "همهٔ واحدها" : store.directory.companies[form.companyId].name
  const canChooseScope = store.currentUser.companyId === "holding" || store.directory.hasPermission(store.currentUser, "admin")

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    heading.current?.closest("main")?.scrollTo({ top: 0 })
  }, [stage])

  function update(next: FormTemplate) {
    setProblem("")
    store.saveDraft(next)
  }

  function go(next: Stage) {
    setProblem("")
    setStage(next)
  }

  function next() {
    if (stage === 1) {
      if (form.title.trim().length < 3) {
        setProblem("نام فرم را وارد کنید.")
        document.getElementById(id + "-name")?.focus()
        return
      }
      if (!form.fields.length) {
        setProblem("دست‌کم یک پرسش به فرم اضافه کنید.")
        return
      }
      go(2)
    } else {
      const issue = validateForm(form, store.directory)
      if (issue) { setProblem(issue); return }
      go(3)
    }
  }

  async function publish() {
    if (sending) return
    setSending(true)
    const issue = await store.publishForm(form)
    if (issue) { setProblem(issue); setSending(false); return }
    toast.success(`«${form.title}» منتشر شد.`)
    router.push("/forms/builder")
  }

  return <div className="form-studio">
    <div className="studio-top">
      <Link href="/forms/builder" className="quiet-link"><ArrowRight size={16} /> فرم‌ساز</Link>
      <span className="studio-saved">{drafted ? <><Check size={15} /> پیش‌نویس ذخیره شد</> : published ? "منتشرشده" : null}</span>
      <Button ref={settingsButton} type="button" className="studio-icon" variant="ghost" aria-label="تنظیمات فرم" title="تنظیمات فرم" onClick={() => setSettings(true)}><Settings2 /></Button>
    </div>
    <RequestSteps current={stage} labels={builderSteps} label="مراحل ساخت فرم" />
    <header className="studio-heading">
      <h1 ref={heading} tabIndex={-1}>{headings[stage - 1]}</h1>
      {stage > 1 && <p>{form.title} · {scope}</p>}
    </header>
    {stage === 1 && <>
      <section className="surface studio-panel studio-info">
        <BuilderField id={id + "-name"} label="نام فرم">
          <Input id={id + "-name"} placeholder="مثلاً درخواست خرید تجهیزات" value={form.title} onChange={(event) => update({ ...form, title: event.target.value })} />
        </BuilderField>
        {canChooseScope && <BuilderField id={id + "-scope"} label="چه کسانی فرم را ببینند؟">
          <ChoiceSelect id={id + "-scope"} value={form.companyId} onChange={(value) => update({ ...form, companyId: value })}
            items={[{ value: "all", label: "همهٔ واحدها" }, ...store.directory.companyOrder.map((key) => ({ value: key, label: store.directory.companies[key].name }))]} />
        </BuilderField>}
      </section>
      <BuilderQuestions form={form} onChange={update} />
    </>}
    {stage === 2 && <BuilderApprovals form={form} onChange={update} />}
    {stage === 3 && <BuilderReview form={form} problem={problem} sending={sending} onPublish={publish} onBack={() => go(2)} />}
    {stage < 3 && <footer className="studio-footer">
      {problem && <p className="studio-error" role="alert">{problem}</p>}
      <div>
        {stage === 2 ? <Button type="button" variant="outline" onClick={() => go(1)}><ArrowRight />پرسش‌ها</Button>
          : <Link href="/forms/builder" className={buttonVariants({ variant: "ghost" })}>خروج</Link>}
        <Button type="button" onClick={next}>{stage === 1 ? "ادامه به امضاها" : "بازبینی فرم"}<ArrowLeft /></Button>
      </div>
    </footer>}
    {settings && <BuilderSettings form={form} published={published} drafted={drafted} onChange={update}
      onClose={() => { setSettings(false); requestAnimationFrame(() => settingsButton.current?.focus()) }} />}
  </div>
}

function BuilderReview({ form, problem, sending, onPublish, onBack }: {
  form: FormTemplate; problem: string; sending: boolean; onPublish: () => void; onBack: () => void
}) {
  const { directory, users } = useStore()
  const id = useId()
  const [selected, setSelected] = useState("")
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const eligible = users.filter((user) => form.companyId === "all" || user.companyId === form.companyId)
  const defaults = exampleValues(form, exampleAmounts[0])
  const requester = eligible.find((user) => user.id === selected) ??
    eligible.find((user) => prepareTemplate(form, user.id, defaults, TODAY, directory).ok) ?? eligible[0]
  const sample = { ...defaults, ...answers }
  const preview = requester ? prepareTemplate(form, requester.id, sample, TODAY, directory) : null
  const amountFields = form.fields.filter((field) => field.type === "amount")

  return <>
    <section className="surface studio-panel">
      <div className="studio-section-head"><h2><FileText size={18} />نمای کارمند</h2>
        <Button type="button" variant="ghost" onClick={() => setAnswers({})}>بازنشانی پاسخ نمونه</Button></div>
      <div className="request-fields">
        {form.fields.map((field) => <EmployeeField key={field.id} field={field} value={sample[field.variable] ?? ""}
          onChange={(value) => setAnswers((previous) => ({ ...previous, [field.variable]: value }))} />)}
      </div>
    </section>
    <section className="surface studio-panel">
      <div className="studio-section-head"><h2><Route size={18} />مسیر نمونهٔ امضا</h2></div>
      {requester && <div className="studio-info">
        <BuilderField id={id + "-sample"} label="ثبت‌کنندهٔ نمونه">
          <SearchChoice id={id + "-sample"} value={requester.id} onChange={setSelected}
            items={eligible.map((user) => ({ value: user.id, label: user.name + " · " + directory.companies[user.companyId].name }))} />
        </BuilderField>
        {amountFields.length > 0 && <fieldset className="studio-amount">
          <legend>مبلغ نمونه</legend>
          <div className="builder-amounts">{exampleAmounts.map((value) => <button type="button" key={value}
            aria-pressed={preview?.ok && preview.letter.amount === value}
            onClick={() => setAnswers((previous) => ({ ...previous, ...Object.fromEntries(amountFields.map((field) => [field.variable, String(value)])) }))}>
            {formatToman(value)}
          </button>)}</div>
        </fieldset>}
      </div>}
      {preview?.ok && <>
        <RoutePreview steps={preview.letter.steps} />
        <details className="studio-details"><summary>دیدن متن نامه</summary><LetterDocument letter={preview.letter} showTitle /></details>
      </>}
      {!preview?.ok && <p className="studio-error" role="alert">{preview?.error ?? "برای واحد انتخاب‌شده کاربری تعریف نشده است."}</p>}
    </section>
    <footer className="studio-footer">
      {problem && <p className="studio-error" role="alert">{problem}</p>}
      <div>
        <Button type="button" variant="outline" onClick={onBack}><ArrowRight />امضاها</Button>
        <Button type="button" disabled={sending || !preview?.ok} onClick={onPublish}><Check />انتشار فرم</Button>
      </div>
    </footer>
  </>
}

function BuilderSettings({ form, published, drafted, onChange, onClose }: {
  form: FormTemplate; published: boolean; drafted: boolean; onChange: (form: FormTemplate) => void; onClose: () => void
}) {
  const store = useStore()
  const router = useRouter()
  const text = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const [confirm, setConfirm] = useState<"draft" | "published" | null>(null)
  const tokens = [
    ...SYSTEM_VARIABLES.map((variable) => ({ variable, label: variable })),
    ...form.fields.map(({ variable, label }) => ({ variable, label })),
  ]

  function insert(variable: string) {
    const field = text.current
    if (!field) return
    const token = "{{" + variable + "}}"
    const cursor = field.selectionStart
    onChange({ ...form, body: form.body.slice(0, cursor) + token + form.body.slice(field.selectionEnd) })
    requestAnimationFrame(() => { field.focus(); field.setSelectionRange(cursor + token.length, cursor + token.length) })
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
          <Input id={id + "-summary"} value={form.summary} onChange={(event) => onChange({ ...form, summary: event.target.value })} />
        </BuilderField>
        <BuilderField id={id + "-body"} label="متن نامه">
          <Textarea id={id + "-body"} ref={text} rows={7} value={form.body} onChange={(event) => onChange({ ...form, body: event.target.value })} />
        </BuilderField>
        <fieldset><legend className="mb-2 text-sm">درج در متن نامه</legend>
          <div className="studio-suggestions">{tokens.map(({ label, variable }) => <Button key={variable} type="button" variant="outline" onClick={() => insert(variable)}>{label}</Button>)}</div>
        </fieldset>
        <DialogFooter>
          {drafted && <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirm("draft")}><Trash2 />حذف پیش‌نویس</Button>}
          {published && <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirm("published")}>برداشتن فرم منتشرشده</Button>}
          <Button type="button" onClick={onClose}><Check />انجام شد</Button>
        </DialogFooter>
      </div>}
    </DialogContent>
  </Dialog>
}
