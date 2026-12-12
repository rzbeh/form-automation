"use client"

import { PenLine } from "lucide-react"
import { useEffect, useRef, useState, type PointerEvent } from "react"
import { Button } from "@/components/ui/button"
import { useStore } from "@/lib/store"
import type { SignaturePoint, SignatureStrokes } from "@/lib/types"

function draw(canvas: HTMLCanvasElement, strokes: SignatureStrokes) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return
  const { width, height } = canvas
  ctx.clearRect(0, 0, width, height)
  ctx.lineWidth = 4
  ctx.lineJoin = "round"
  ctx.lineCap = "round"
  ctx.strokeStyle = "#164d67"
  for (const stroke of strokes) {
    if (stroke.length < 2) continue
    ctx.beginPath()
    ctx.moveTo(stroke[0][0] * width, stroke[0][1] * height)
    for (const [x, y] of stroke.slice(1)) ctx.lineTo(x * width, y * height)
    ctx.stroke()
  }
}

export function SignatureInk({ strokes }: { strokes: SignatureStrokes }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (ref.current) draw(ref.current, strokes) }, [strokes])
  return <canvas ref={ref} className="official-ink" width={440} height={138} role="img" aria-label="طرح امضای ثبت‌شده" />
}

export function SignaturePad() {
  const { mySignature, saveSignature } = useStore()
  const [strokes, setStrokes] = useState(mySignature)
  const [feedback, setFeedback] = useState("")
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const ink = useRef<SignatureStrokes>(mySignature)
  const pointer = useRef<number | null>(null)
  useEffect(() => { if (canvas.current) draw(canvas.current, ink.current) }, [])

  function point(event: PointerEvent<HTMLCanvasElement>): SignaturePoint {
    const box = event.currentTarget.getBoundingClientRect()
    const clamp = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 1000) / 1000
    return [clamp((event.clientX - box.left) / box.width), clamp((event.clientY - box.top) / box.height)]
  }

  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current !== event.pointerId) return
    pointer.current = null
    if (ink.current.at(-1)?.length === 1) ink.current = ink.current.slice(0, -1)
    setStrokes([...ink.current])
  }

  return <section className="surface signature-settings">
    <h2><PenLine size={19} />امضای من</h2>
    <p>با ماوس یا انگشت امضا کنید.</p>
    <canvas ref={canvas} width={440} height={138} aria-label="محل کشیدن امضا"
      onPointerDown={(event) => {
        if (busy || pointer.current !== null || event.button !== 0 || ink.current.length >= 30) return
        pointer.current = event.pointerId
        event.currentTarget.setPointerCapture(event.pointerId)
        ink.current = [...ink.current, [point(event)]]
        setFeedback("")
      }}
      onPointerMove={(event) => {
        const line = ink.current.at(-1)
        if (pointer.current !== event.pointerId || !line || line.length >= 500) return
        const next = point(event)
        if (next[0] === line.at(-1)?.[0] && next[1] === line.at(-1)?.[1]) return
        line.push(next)
        draw(event.currentTarget, ink.current)
      }}
      onPointerUp={finish} onPointerCancel={finish} />
    <div>
      <Button type="button" variant="outline" disabled={busy || !strokes.length} onClick={() => {
        ink.current = []
        setStrokes([])
        setFeedback("")
        if (canvas.current) draw(canvas.current, [])
      }}>پاک کردن طرح</Button>
      <Button type="button" disabled={busy || (!strokes.length && !mySignature.length)} onClick={async () => {
        setBusy(true)
        const error = await saveSignature(strokes)
        setFailed(!!error)
        setFeedback(error ?? "امضای حساب ذخیره شد.")
        setBusy(false)
      }}>ذخیرهٔ امضا</Button>
    </div>
    {feedback && <p role={failed ? "alert" : "status"}>{feedback}</p>}
  </section>
}
