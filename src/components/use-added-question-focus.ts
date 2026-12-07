"use client"

import { useCallback, useRef } from "react"

export function useAddedQuestionFocus() {
  const pendingId = useRef<string | null>(null)

  function focusAfterAdd(id: string) {
    pendingId.current = id
  }

  const questionRef = useCallback((row: HTMLDivElement | null) => {
    if (!row || row.dataset.questionId !== pendingId.current) return
    pendingId.current = null
    const control = row.querySelector<HTMLElement>("input, textarea, select")
    if (!control) return
    control.focus({ preventScroll: true })
    if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) control.select()
    control.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" })
  }, [])

  return { focusAfterAdd, questionRef }
}
