"use client"

import { ArrowLeft, ArrowRight, Check, Eye, Settings2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useId, useRef, useState } from "react"
import { toast } from "sonner"
import { BuilderApprovals } from "@/components/builder-approvals"
import { BuilderField, BuilderQuestions } from "@/components/builder-questions"
import { RequestSteps } from "@/components/forms-view"
import { BuilderPreview } from "@/components/builder-preview"
import { PublicationReview } from "@/components/publication-review"
import { OfficeHeading } from "@/components/office-heading"
import { Button, buttonVariants } from "@/components/ui/button"
import { BuilderSettings } from "@/components/builder-settings"
import { ChoiceSelect } from "@/components/ui/form-choice"
import { Input } from "@/components/ui/input"
import { tehranDate } from "@/lib/dates"
import { builderSteps, sampleForm } from "@/lib/form-builder"
import { publicationIssue, validateContent, validateForm } from "@/lib/forms"
import { useStore } from "@/lib/store"
import type { FormTemplate } from "@/lib/types"

type Stage = 1 | 2 | 3

export function GuidedForm({ form: stored }: { form: FormTemplate }) {
  const store = useStore()
  const router = useRouter()
  const id = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const settingsButton = useRef<HTMLButtonElement>(null)
  const [date] = useState(() => tehranDate(new Date()))
  const [stage, setStage] = useState<Stage>(1)
  const [settings, setSettings] = useState(false)
  const [problem, setProblem] = useState("")
  const [sending, setSending] = useState(false)
  const [failedDraft, setFailedDraft] = useState<FormTemplate | null>(null)
  const [saveState, setSaveState] = useState<"saving" | "saved" | "failed" | null>(null)
  const form = failedDraft ?? stored
  const issue = stage === 3 ? publicationIssue(form, store.directory) : null
  const saveVersion = useRef(0)
  const published = store.forms.some((item) => item.id === form.id)
  const drafted = store.formDrafts.some((item) => item.id === form.id)
  const title = stage === 1 ? (published ? "ویرایش فرم" : "ساخت فرم") : stage === 2 ? "ترتیب امضا" : "بازبینی و انتشار"
  const scope = form.companyId === "all" ? "همهٔ واحدها" : store.directory.companies[form.companyId].name
  const canChooseScope = store.currentUser.companyId === "holding" || store.directory.hasPermission(store.currentUser, "admin")

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    heading.current?.closest("main")?.scrollTo({ top: 0 })
  }, [stage])

  async function update(next: FormTemplate) {
    setProblem("")
    setFailedDraft(null)
    const version = ++saveVersion.current
    setSaveState("saving")
    const issue = await store.saveDraft(next)
    if (version !== saveVersion.current) return
    if (issue) setFailedDraft(next)
    setSaveState(issue ? "failed" : "saved")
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
      const content = validateContent(form)
      if (content) { setProblem(content); return }
      go(2)
    } else {
      const issue = validateForm(form, store.directory)
      if (issue) { setProblem(issue); return }
      go(3)
    }
  }

  async function publish() {
    if (pending || stage !== 3 || issue) return
    setSending(true)
    const error = await store.publishForm(form)
    if (error) { setProblem(error); setSending(false); return }
    toast.success(`«${form.title}» منتشر شد.`)
    router.replace("/forms/builder?tab=published")
  }

  const pending = sending || saveState === "saving" || saveState === "failed"
  return <div className="form-studio editor-studio">
    <OfficeHeading title={title} subtitle={stage === 2 ? form.title + " · " + scope : undefined}
      headingRef={heading} back={{ href: "/forms/builder", label: "فرم‌ساز" }}
      actions={<>
        <span className="studio-saved" role="status" data-state={saveState ?? undefined}>
          {saveState === "saving" ? "در حال ذخیره…" : saveState === "failed" ? "آخرین تغییر ذخیره نشد" :
            drafted ? <><Check size={15} /> پیش‌نویس ذخیره شد</> : published ? "منتشرشده" : null}
        </span>
        {saveState === "failed" && <Button variant="outline" type="button" onClick={() => update(form)}>تلاش دوباره برای ذخیره</Button>}
        {stage === 1 && <Button ref={settingsButton} disabled={sending} type="button" className="office-button" variant="outline" onClick={() => setSettings(true)}>
          <Settings2 />متن نامه و تنظیمات
        </Button>}
      </>} />
    <RequestSteps current={stage} labels={builderSteps} label="مراحل ساخت فرم" />
    {stage === 1 && <div className="studio-workbench">
      <div className="builder-tools">
        <a className="sample-jump office-button" href="#sample-letter"><Eye size={16}/>پیش‌نمایش نامه</a>
        <section className="surface studio-panel studio-info">
          <BuilderField id={id + "-name"} label="نام فرم">
            <Input id={id + "-name"} placeholder="مثلاً درخواست خرید تجهیزات" value={form.title} onChange={(event) => update({ ...form, title: event.target.value })} />
          </BuilderField>
          {canChooseScope && <BuilderField id={id + "-scope"} label="واحد استفاده‌کننده">
            <ChoiceSelect id={id + "-scope"} value={form.companyId} onChange={(value) => update({ ...form, companyId: value })}
              items={[{ value: "all", label: "همهٔ واحدها" }, ...store.directory.companyOrder.map((key) => ({ value: key, label: store.directory.companies[key].name }))]} />
          </BuilderField>}
        </section>
        <BuilderQuestions form={form} onChange={update} />
      </div>
      <BuilderPreview form={form} sample={sampleForm(form, store.directory, date, "", {}, 1)} date={date}/>
    </div>}
    {stage === 2 && <BuilderApprovals form={form} onChange={update} />}
    {stage === 3 && <PublicationReview form={form} scope={scope} issue={issue} disabled={sending} onEdit={go} />}
    <footer className="studio-footer">
      {problem && <p className="studio-error" role="alert">{problem}</p>}
      <div>
        {stage === 1 ? <Link href="/forms/builder" className={buttonVariants({ variant: "outline" })}>بازگشت به فرم‌ساز</Link>
          : <Button type="button" variant="outline" disabled={sending} onClick={() => go(stage === 3 ? 2 : 1)}>
            <ArrowRight />{stage === 3 ? "امضاها" : "پرسش‌ها"}
          </Button>}
        {stage === 3 ? <Button type="button" disabled={pending || !!issue} onClick={publish}>
          <Check />{sending ? "در حال انتشار…" : published ? "انتشار تغییرات" : "انتشار فرم"}
        </Button> : <Button type="button" disabled={pending} onClick={next}>
          {stage === 1 ? "ادامه به امضاها" : "بازبینی فرم"}<ArrowLeft />
        </Button>}
      </div>
    </footer>
    {settings && <BuilderSettings form={form} published={published} drafted={drafted} onChange={update}
      onClose={() => { setSettings(false); requestAnimationFrame(() => settingsButton.current?.focus()) }} />}
  </div>
}
