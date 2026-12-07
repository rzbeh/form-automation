import { personMark, userById } from "@/lib/org"

export function Avatar({ userId, size = "md" }: { userId: string; size?: "sm" | "md" }) {
  const user = userById(userId)
  const dimension = size === "sm" ? "size-7 text-[11px]" : "size-9 text-xs"
  return (
    <span
      className={`grid ${dimension} shrink-0 place-items-center rounded-full font-semibold`}
      style={{ background: user?.bg ?? "#eee", color: user?.fg ?? "#222" }}
      aria-hidden
    >
      {personMark(user?.name ?? "؟")}
    </span>
  )
}
