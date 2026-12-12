"use client"

import { Archive, Building2, ClipboardList, FileText, FolderCog, LogOut, MailPlus, UserRound } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import type { ReactNode } from "react"
import { BrandMark } from "@/components/brand-mark"
import { DeskLogin } from "@/components/desk-login"
import { Avatar } from "@/components/person"
import { Button } from "@/components/ui/button"
import { canBuildForms } from "@/lib/forms"
import { useStore } from "@/lib/store"

export function Shell({ children }: { children: ReactNode }) {
  const store = useStore()
  const path = usePathname()
  const router = useRouter()
  if (!store.hydrated) return <main className="desk-login" role="status">در حال باز کردن کارتابل…</main>
  if (!store.signedIn) return <DeskLogin />
  const user = store.currentUser
  const company = store.directory.companies[user.companyId]
  const links = [
    { path: "/", label: "کارتابل", icon: Archive, active: path === "/" || path === "/cartable" || /\/letters\/(?!new)/.test(path) },
    { path: "/letters/new?kind=correspondence", label: "نامهٔ جدید", icon: MailPlus, active: false },
    { path: "/forms", label: "فرم‌های درخواست", icon: ClipboardList, active: path === "/forms" },
    ...(canBuildForms(user.id, store.directory) ? [{ path: "/forms/builder", label: "قالب نامه و فرم", icon: FileText, active: path.startsWith("/forms/") }] : []),
    ...(store.directory.hasPermission(user, "admin") ? [{ path: "/admin", label: "مدیریت", icon: FolderCog, active: path.startsWith("/admin") }] : []),
  ]
  return <div className="registry-shell">
    <header className="registry-header">
      <Link href="/" aria-label="کارتابل نامی طیور"><BrandMark /></Link>
      <div className="registry-account">
        <Link href="/profile"><Avatar userId={user.id} /><span><strong>{user.name}</strong><small>{user.title}</small></span></Link>
        <Button type="button" variant="outline" onClick={async () => { await store.signOut(); router.replace("/") }}><LogOut />خروج</Button>
      </div>
    </header>
    <aside className="registry-nav">
      <div className="registry-company"><Building2 size={18} /><span>{company.name}</span></div>
      <nav aria-label="منوی کارتابل">{links.map(({ path, label, icon: Icon, active }) => <Link key={path} href={path} aria-current={active ? "page" : undefined}><Icon size={18} />{label}</Link>)}
        <Link href="/profile" aria-current={path === "/profile" ? "page" : undefined}><UserRound size={18} />پروفایل</Link>
      </nav>
    </aside>
    <main key={path} className="registry-main">{children}</main>
  </div>
}
