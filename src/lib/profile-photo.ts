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

export async function prepareProfilePhoto(file: File) {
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
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext("2d")
    if (!ctx || !side) throw new Error()
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, 256, 256)
    ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 256, 256)
    return canvas.toDataURL("image/jpeg", 0.85)
  } catch {
    throw new Error("این عکس باز نشد. لطفاً عکس دیگری انتخاب کنید.")
  } finally {
    URL.revokeObjectURL(url)
  }
}
