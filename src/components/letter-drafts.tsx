"use client"

import { FilePenLine, Trash2 } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { toFa } from "@/lib/dates"
import type { LetterDraft } from "@/lib/desk"
import { useStore } from "@/lib/store"

export function LetterDrafts({ desk }: { desk: string }) {
  const { letterDrafts, currentUser, discardLetter } = useStore()
  const [removing, setRemoving] = useState<LetterDraft | null>(null)
  const [busy, setBusy] = useState(false)
  const drafts = letterDrafts.filter((item) => desk === currentUser.companyId || item.desk === desk)
  if (!drafts.length) return null

  async function discard() {
    if (!removing || busy) return
    setBusy(true)
    const problem = await discardLetter({ id: removing.id, version: removing.version })
    if (problem) toast.error(problem)
    setRemoving(null)
    setBusy(false)
  }

  return <details className="surface personal-drafts">
    <summary>پیش‌نویس‌های من <span className="office-count">{toFa(drafts.length)}</span></summary>
    <ul>{drafts.map((item) => <li key={item.id}>
      <Link href={{ pathname: "/letters/new", query: { kind: "correspondence", desk: item.desk, draft: item.id } }}>
        <FilePenLine size={17} />{item.values.subject?.trim() || item.values.body?.slice(0, 65) || "نامهٔ بدون موضوع"}
      </Link>
      <Button variant="ghost" aria-label="حذف پیش‌نویس" onClick={() => setRemoving(item)}><Trash2 /></Button>
    </li>)}</ul>
    {removing && <Dialog open onOpenChange={(open) => { if (!open && !busy) setRemoving(null) }}>
      <DialogContent className="studio-dialog" showCloseButton={false}>
        <DialogHeader><DialogTitle>پیش‌نویس حذف شود؟</DialogTitle>
          <DialogDescription>{removing.values.subject || "نامهٔ بدون موضوع"}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => setRemoving(null)}>انصراف</Button>
          <Button variant="destructive" disabled={busy} onClick={discard}>حذف پیش‌نویس</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>}
  </details>
}
