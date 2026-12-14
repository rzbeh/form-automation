"use client"

import { useSyncExternalStore } from "react"

const changeEvent = "nami-profile-photo-change"
const storageKey = (userId: string) => `nami-toyur-profile-photo:${userId}`

function subscribe(notify: () => void) {
  window.addEventListener(changeEvent, notify)
  window.addEventListener("storage", notify)
  return () => {
    window.removeEventListener(changeEvent, notify)
    window.removeEventListener("storage", notify)
  }
}

export function useProfilePhoto(userId: string) {
  return useSyncExternalStore(subscribe, () => {
    try {
      return window.localStorage.getItem(storageKey(userId))
    } catch {
      return null
    }
  }, () => null)
}

export function saveProfilePhoto(userId: string, photo: string | null) {
  const key = storageKey(userId)
  if (photo === null) window.localStorage.removeItem(key)
  else window.localStorage.setItem(key, photo)
  window.dispatchEvent(new Event(changeEvent))
}

export const acceptedPhotoTypes = ["image/jpeg", "image/png", "image/webp"]

export async function prepareProfilePhoto(file: File, layout: "portrait" | "cover" = "portrait") {
  if (!acceptedPhotoTypes.includes(file.type)) {
    throw new Error("یک عکس با فرمت JPG، PNG یا WebP انتخاب کنید.")
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("حجم عکس باید حداکثر ۱۰ مگابایت باشد.")
  }

  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const side = Math.min(image.naturalWidth, image.naturalHeight)
    const canvas = document.createElement("canvas")
    const scale = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight))
    canvas.width = layout === "cover" ? Math.max(1, Math.round(image.naturalWidth * scale)) : 256
    canvas.height = layout === "cover" ? Math.max(1, Math.round(image.naturalHeight * scale)) : 256
    const ctx = canvas.getContext("2d")
    if (!ctx || !side) throw new Error()
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    if (layout === "cover") {
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.85, 0.7, 0.5, 0.32]) {
        const photo = canvas.toDataURL("image/jpeg", quality)
        if (photo.length <= 234_000) return photo
      }
      throw new Error()
    }
    ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 256, 256)
    return canvas.toDataURL("image/jpeg", 0.85)
  } catch {
    throw new Error("این عکس باز نشد. لطفاً عکس دیگری انتخاب کنید.")
  } finally {
    URL.revokeObjectURL(url)
  }
}
