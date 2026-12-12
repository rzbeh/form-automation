"use client"

import { ChevronLeft, ClipboardList, Files, FolderCog, Folders, LogOut, Menu, PanelRightClose, PanelRightOpen, SquareUserRound, X } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState, type ReactNode } from "react"
import { BrandMark } from "@/components/brand-mark"
import { DeskLogin } from "@/components/desk-login"
import { Avatar } from "@/components/person"
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { canBuildForms } from "@/lib/forms"
import { useStore } from "@/lib/store"

function isDesk(path: string) {
  return path === "/" || path.startsWith("/cartable") || path.startsWith("/letters/")
}

export function Shell({ children }: { children: ReactNode }) {
  const store = useStore()
  const path = usePathname()
  if (!store.hydrated) return <main className="desk-login" role="status">در حال باز کردن کارتابل…</main>
  if (!store.signedIn) return <DeskLogin />
  return <div className="registry-shell">
    <DesktopSidebar />
    <main key={path} className={`registry-main${isDesk(path) ? " writing-desk" : ""}`}>
      <MobileSidebar />
      {children}
    </main>
  </div>
}

function DesktopSidebar() {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("nami-sidebar") === "collapsed" } catch { return false }
  })
  const label = collapsed ? "باز کردن منوی کناری" : "جمع کردن منوی کناری"
  function toggle() {
    setCollapsed(!collapsed)
    try { localStorage.setItem("nami-sidebar", collapsed ? "expanded" : "collapsed") } catch { /* In-memory preference only. */ }
  }
  return <aside className="registry-sidebar" data-collapsed={collapsed}>
    <SidebarContent toggle={
      <button type="button" className="sidebar-toggle" aria-label={label} title={label} aria-expanded={!collapsed} onClick={toggle}>
        {collapsed ? <PanelRightOpen size={19}/> : <PanelRightClose size={19}/>}
      </button>
    }/>
  </aside>
}

function MobileSidebar() {
  const [open, setOpen] = useState(false)
  return <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger aria-label="باز کردن منوی اصلی" className="sidebar-launch"><Menu size={21}/></SheetTrigger>
    <SheetContent side="right" showCloseButton={false} className="registry-sidebar">
      <SheetTitle className="sr-only">منوی اصلی</SheetTitle>
      <SidebarContent close={() => setOpen(false)} toggle={
        <SheetClose className="sidebar-toggle" aria-label="بستن منو"><X size={20}/></SheetClose>
      }/>
    </SheetContent>
  </Sheet>
}

function SidebarContent({ toggle, close }: { toggle: ReactNode; close?: () => void }) {
  const store = useStore()
  const path = usePathname()
  const router = useRouter()
  const user = store.currentUser
  const links = [
    { path: "/", label: "کارتابل‌ها", icon: Folders, active: isDesk(path) },
    { path: "/forms", label: "فرم‌های درخواست", icon: ClipboardList, active: path === "/forms" },
    ...(canBuildForms(user.id, store.directory) ? [{ path: "/forms/builder", label: "قالب نامه و فرم", icon: Files, active: path.startsWith("/forms/") }] : []),
    ...(store.directory.hasPermission(user, "admin") ? [{ path: "/admin", label: "مدیریت", icon: FolderCog, active: path.startsWith("/admin") }] : []),
  ]
  return <>
    <div className="sidebar-branding">
      <Link href="/" onClick={close} aria-label="کارتابل نامی طیور">
        <BrandMark compact />
        <span className="sidebar-text"><strong>نامی طیور</strong><small>اتوماسیون اداری</small></span>
      </Link>
      {toggle}
    </div>
    <nav className="registry-nav" aria-label="منوی کارتابل">
      {links.map(({ path, label, icon: Icon, active }) =>
        <Link key={path} href={path} aria-label={label} title={label} onClick={close} aria-current={active ? "page" : undefined}>
          <Icon size={20}/><span className="sidebar-text">{label}</span>
        </Link>)}
    </nav>
    <div className="registry-account">
      <Link href="/profile" title="پروفایل و امضای من" aria-label="پروفایل و امضای من" onClick={close} aria-current={path === "/profile" ? "page" : undefined}>
        <SquareUserRound size={20}/><span className="sidebar-text">پروفایل و امضای من</span>
      </Link>
      <button type="button" title="خروج" aria-label="خروج" onClick={async () => { await store.signOut(); router.replace("/") }}>
        <LogOut size={19}/><span className="sidebar-text">خروج</span>
      </button>
      <Link href="/profile" onClick={close} className="sidebar-user" aria-label={`پروفایل ${user.name}`} title={user.name}>
        <Avatar userId={user.id} />
        <span className="sidebar-text"><strong>{user.name}</strong><small>{user.title}</small></span>
        <ChevronLeft size={16} className="sidebar-text" />
      </Link>
    </div>
  </>
}
