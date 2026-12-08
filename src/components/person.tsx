"use client"

import Image from "next/image"
import { personMark } from "@/lib/org"
import { useStore } from "@/lib/store"
import { useProfilePhoto } from "@/lib/profile-photo"

const sizes = { sm: "size-7 text-[11px]", md: "size-9 text-xs", lg: "size-24 text-3xl" }

export function Avatar({ userId, size = "md" }: { userId: string; size?: keyof typeof sizes }) {
  const { userById } = useStore().directory
  const user = userById(userId)
  const photo = useProfilePhoto(userId)
  return (
    <span
      className={`grid ${sizes[size]} shrink-0 place-items-center overflow-hidden rounded-full font-semibold`}
      style={{ background: user?.bg ?? "#eee", color: user?.fg ?? "#222" }}
      aria-hidden
    >
      {photo
        ? <Image src={photo} width={96} height={96} unoptimized alt="" className="size-full object-cover" />
        : personMark(user?.name ?? "؟")}
    </span>
  )
}
