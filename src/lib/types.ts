export type CompanyId = string

export type Jalali = { y: number; m: number; d: number }

export type LetterKind = "leave" | "feed" | "vaccine" | "incoming" | "directive" | "correspondence" | "custom"

export type Priority = "normal" | "urgent" | "immediate"

export type LetterStatus = "in_progress" | "returned" | "rejected" | "done"

export type StepMode = "sequential" | "parallel" | "acknowledge" | "cc"

export type StepStatus = "waiting" | "active" | "done"

export type DecisionAction =
  | "approve"
  | "reject"
  | "return"
  | "acknowledge"
  | "note"
  | "resubmit"

export type SignaturePoint = [x: number, y: number]
export type SignatureStrokes = SignaturePoint[][]
export type Signature = { name: string; title: string; mark: string; serial: string; strokes?: SignatureStrokes }

export type Decision = {
  userId: string
  action: DecisionAction
  note: string
  signature?: Signature
  at: Jalali
  time?: string
}

export type Step = {
  id: string
  title: string
  mode: StepMode
  assigneeIds: string[]
  status: StepStatus
  decisions: Decision[]
}

export type ThreadItem = {
  id: string
  userId: string
  text: string
  at: Jalali
  tone: "note" | "system"
  time?: string
  action?: DecisionAction
  signature?: Signature
}

export type Attachment = { name: string; meta: string; document?: "feed-estimate" }

export type Letter = {
  id: string
  code: string
  kind: LetterKind
  title: string
  summary: string
  body: string
  companyId: CompanyId
  requesterId: string
  priority: Priority
  createdAt: Jalali
  deadline: Jalali
  amount?: number
  quantity?: string
  status: LetterStatus
  steps: Step[]
  thread: ThreadItem[]
  attachments: Attachment[]
  counterpart?: string
  formTitle?: string
  requestValues?: Record<string, string>
  templateSnapshot?: FormTemplate
  additionalFields?: { label: string; value: string }[]
}

export type PreparedLetter = Omit<Letter, "id" | "code" | "status" | "thread" | "attachments">

export type FieldType = "text" | "textarea" | "number" | "amount" | "date" | "select" | "multiselect"

export type FormField = {
  id: string
  label: string
  variable: string
  type: FieldType
  required: boolean
  options: string[]
}

export type RouteKind = "supervisor" | "company-manager" | "holding-pair" | "ceo" | "person" | "role"

export type RouteWhen = "always" | "above-company" | "above-group"

export type RouteRule = {
  id: string
  title: string
  kind: RouteKind
  when: RouteWhen
  userId?: string
  roleId?: string
  companyId?: CompanyId
}

export type FormTemplate = {
  id: string
  title: string
  companyId: CompanyId | "all"
  summary: string
  fields: FormField[]
  body: string
  route: RouteRule[]
  policy?: "expense" | "internal"
  starter?: "repair" | "purchase" | "leave" | "general" | "letter"
  ownerId: string
}

export type CreatableKind = "leave" | "feed" | "vaccine"

export type Draft =
  | {
      kind: "leave"
      requesterId: string
      start: Jalali
      end: Jalali
      leaveType: string
      reason: string
      cover: string
    }
  | {
      kind: "feed"
      requesterId: string
      tons: number
      amount: number
      needed: Jalali
      note: string
    }
  | {
      kind: "vaccine"
      requesterId: string
      vaccineName: string
      doses: number
      amount: number
      needed: Jalali
      note: string
    }

export type RangeKey = "today" | "week" | "month"

export type CartableTab = "action" | "cc" | "sent" | "archive" | "all" | "waiting"
