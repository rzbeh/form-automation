"use client"

import { Archive, Clock3, Inbox, PenLine, Send } from "lucide-react"
import { toFa } from "@/lib/dates"
import { tabLetters } from "@/lib/selectors"
import { useStore } from "@/lib/store"
import type { CartableTab, Letter } from "@/lib/types"

export const folderTabs = [
  { id: "all", label: "همهٔ نامه‌ها", icon: Inbox },
  { id: "action", label: "نوبت امضای من", icon: PenLine },
  { id: "waiting", label: "در انتظار امضای قبلی", icon: Clock3 },
  { id: "sent", label: "ارسالی‌های من", icon: Send },
  { id: "archive", label: "بایگانی", icon: Archive },
] as const

export function FolderTabs({ letters, close }: { letters: Letter[]; close?: () => void }) {
  const { currentUser, cartableTab, setCartableTab } = useStore()
  return <div className="index-tabs" role="group" aria-label="پوشه نامه‌ها">
    {folderTabs.map(({ id, label, icon: Icon }) =>
      <button key={id} type="button" aria-pressed={id === cartableTab}
        onClick={() => { setCartableTab(id); close?.() }}>
        <Icon size={17}/>{label}<span>{toFa(tabLetters(letters, currentUser.id, id).length)}</span>
      </button>)}
  </div>
}

export function useOpenDesk() {
  const { setSearch, setCartableTab } = useStore()
  return (tab: CartableTab = "all") => {
    setSearch("")
    setCartableTab(tab)
  }
}
