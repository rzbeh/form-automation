"use client"

import { useSyncExternalStore } from "react"

const preferenceKey = "nami-sidebar-mode"
const narrowScreen = "(max-width: 1199px)"

function subscribe(notify: () => void) {
  const media = window.matchMedia(narrowScreen)
  media.addEventListener("change", notify)
  window.addEventListener("storage", notify)
  window.addEventListener(preferenceKey, notify)
  return () => {
    media.removeEventListener("change", notify)
    window.removeEventListener("storage", notify)
    window.removeEventListener(preferenceKey, notify)
  }
}

function sidebarMode() {
  const saved = window.localStorage.getItem(preferenceKey)
  if (saved === "compact" || saved === "expanded") return saved
  return window.matchMedia(narrowScreen).matches ? "compact" : "expanded"
}

export function useSidebarMode() {
  return useSyncExternalStore(subscribe, sidebarMode, () => "expanded" as const)
}

export function toggleSidebar() {
  window.localStorage.setItem(preferenceKey, sidebarMode() === "compact" ? "expanded" : "compact")
  window.dispatchEvent(new Event(preferenceKey))
}
