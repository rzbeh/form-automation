"use client"

import { ClipboardList, Files, FolderCog, Folders, LogOut, UserRound } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import type { ReactNode } from "react"
import { BrandMark } from "@/components/brand-mark"
import { DeskLogin } from "@/components/desk-login"
import { Avatar } from "@/components/person"
import { canBuildForms } from "@/lib/forms"
import { useStore } from "@/lib/store"

export function Shell({ children }: { children: ReactNode }) {
  const store = useStore()
  const path = usePathname()
  const router = useRouter()
  if (!store.hydrated) return <main className="desk-login" role="status">در حال باز کردن کارتابل…</main>
  if (!store.signedIn) return <DeskLogin />
  const user = store.currentUser
  const desk = path === "/" || path.startsWith("/cartable") || path.startsWith("/letters/")
  const links = [
    { path: "/", label: "کارتابل‌ها", icon: Folders, active: desk },
    { path: "/forms", label: "فرم‌های درخواست", icon: ClipboardList, active: path === "/forms" },
    ...(canBuildForms(user.id, store.directory) ? [{ path: "/forms/builder", label: "قالب نامه و فرم", icon: Files, active: path.startsWith("/forms/") }] : []),
    ...(store.directory.hasPermission(user, "admin") ? [{ path: "/admin", label: "مدیریت", icon: FolderCog, active: path.startsWith("/admin") }] : []),
  ]
  return <div className="registry-shell">
    <header className="registry-header">
      <Link href="/" aria-label="کارتابل نامی طیور"><BrandMark /></Link>
      <nav className="registry-nav" aria-label="منوی کارتابل">{links.map(({ path, label, icon: Icon, active }) =>
        <Link key={path} href={path} aria-current={active ? "page" : undefined}><Icon size={18} />{label}</Link>)}
      </nav>
      <div className="registry-account">
        <Link href="/profile" aria-label={`پروفایل ${user.name}`} title="پروفایل و امضای من">
          <Avatar userId={user.id} /><span><strong>{user.name}</strong><small>{user.title}</small></span><UserRound size={16}/>
        </Link>
        <button type="button" onClick={async () => { await store.signOut(); router.replace("/") }}><LogOut size={16}/>خروج</button>
      </div>
    </header>
    <main key={path} className={`registry-main${desk ? " writing-desk" : ""}`}>{children}</main>
  </div>
}
