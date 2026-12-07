"use client"

import { ArrowUpLeft, Search, X } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { recordHref } from "@/lib/record-href"
import { actorName } from "@/lib/org"
import { hasReachedDesk, matchesQuery, sortByUrgency } from "@/lib/selectors"
import { useStore } from "@/lib/store"

export function DeskSearch() {
  const { letters, currentUser, search, setSearch } = useStore()
  const [focused, setFocused] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const open = focused && Boolean(search.trim())
  const results = open ? sortByUrgency(letters.filter((letter) =>
    hasReachedDesk(letter, currentUser.id) && matchesQuery(letter, search)
  )).slice(0, 6) : []

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.code === "KeyK") {
        event.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener("keydown", shortcut)
    return () => window.removeEventListener("keydown", shortcut)
  }, [])

  return (
    <div className="desk-search" role="search"
      onFocus={() => setFocused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}
      onKeyDown={(event) => { if (event.key === "Escape") { input.current?.focus(); setFocused(false) } }}>
      <Search size={17} aria-hidden="true" />
      <input ref={input} value={search} aria-label="جستجوی نامه‌ها" placeholder="جستجوی نامه، شماره یا نام همکار…"
        autoComplete="off" onChange={(event) => { setSearch(event.target.value); setFocused(true) }} />
      {search ? <button type="button" aria-label="پاک کردن جستجو" onClick={() => { setSearch(""); input.current?.focus() }}><X size={15} /></button>
        : <kbd dir="ltr" aria-hidden="true">Ctrl K</kbd>}
      {open && <div className="search-results">
        {results.length ? results.map((letter) => (
          <Link key={letter.id} href={recordHref("letters", letter.id)} onClick={() => { setFocused(false); setSearch("") }}>
            <span><strong>{letter.title}</strong><small>{actorName(letter.requesterId)} · <bdi>{letter.code}</bdi></small></span>
            <ArrowUpLeft size={15} />
          </Link>
        )) : <p>نامه‌ای با این مشخصات در میز شما پیدا نشد.</p>}
      </div>}
    </div>
  )
}
