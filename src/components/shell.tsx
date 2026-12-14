"use client"

import { Building2, ChevronLeft, ClipboardList, FileText, Files, FolderCog, Folders, History, LayoutGrid, LogOut, Menu, PanelRightClose, PanelRightOpen, PenLine, Signature, X } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useState, type ReactNode } from "react"
import { BrandMark } from "@/components/brand-mark"
import { DeskLogin } from "@/components/desk-login"
import { Avatar } from "@/components/person"
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { canSeeActivity } from "@/lib/activity"
import { FolderTabs, useOpenDesk } from "@/components/desk-folders"
import { portfolioHref, portfoliosFor } from "@/lib/portfolios"
import { toFa } from "@/lib/dates"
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
    <SidebarContent collapsed={collapsed} toggle={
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

function SidebarContent({ toggle, close, collapsed }: { toggle: ReactNode; close?: () => void; collapsed?: boolean }) {
  const { currentUser: user, letters, directory, signOut } = useStore()
  const path = usePathname()
  const router = useRouter()
  const openDesk = useOpenDesk()
  const folders = portfoliosFor(letters, user, directory)
  const current = folders.find(({ company }) => portfolioHref(company.id) === path)
  const params = useSearchParams()
  const deskId = params.get("desk")
  const origin = path.startsWith("/letters/") && folders.find(({ company }) => company.id === deskId)
  const selected = current || origin || folders[0]
  const building = path.startsWith("/forms/")
  const filing = path === "/forms" || (path === "/letters/new" && params.get("kind") !== "correspondence")
  const links = [
    { path: "/", label: "کارتابل‌ها", icon: Folders, active: isDesk(path) && !filing },
    { path: "/forms", label: "فرم‌ها", icon: ClipboardList, active: filing },
    ...(canBuildForms(user.id, directory) ? [{ path: "/forms/builder", label: "فرم‌ساز", icon: Files, active: building }] : []),
    ...(canSeeActivity(user, user.companyId, directory) ? [{ path: "/activity", label: "گزارش‌ها", icon: History, active: path === "/activity" }] : []),
    ...(directory.hasPermission(user, "admin") ? [{ path: "/admin", label: "مدیریت", icon: FolderCog, active: path.startsWith("/admin") }] : []),
  ]
  return <>
    <nav className="registry-nav" aria-label="بخش‌های سامانه">
      <Link href="/" className="rail-brand" onClick={close} aria-label="کارتابل نامی طیور"><BrandMark compact /></Link>
      {collapsed && toggle}
      {links.map(({ path, label, icon: Icon, active }) =>
        <Link key={path} href={path} onClick={close} aria-label={path === "/forms" ? "فرم‌های درخواست" : label} aria-current={active ? "page" : undefined}>
          <Icon size={21}/><span>{label}</span>
        </Link>)}
      <Link className="rail-profile" href="/profile" title="پروفایل و امضای من" onClick={close} aria-current={path === "/profile" ? "page" : undefined}>
        <Signature size={21}/><span>پروفایل</span>
      </Link>
      <button type="button" onClick={async () => { await signOut(); router.replace("/") }}><LogOut size={18}/><span>خروج</span></button>
    </nav>
    {!collapsed && <div className="desk-panel">
      <div className="sidebar-branding">
        <Link href="/" onClick={close}><strong>نامی طیور</strong><small>اتوماسیون اداری</small></Link>
        {toggle}
      </div>
      <div className="desk-panel-scroll">
        <Link className="compose-link" href={{ pathname: "/letters/new", query: { kind: "correspondence", desk: selected.company.id } }} onClick={close}>
          <PenLine size={18}/>نامهٔ جدید
        </Link>
        <Link className="desk-home" href="/" onClick={close} aria-current={path === "/" || path === "/cartable" ? "page" : undefined}>
          <LayoutGrid size={17}/>همهٔ کارتابل‌ها
        </Link>
        {(filing || building) && <section>
          <h2>فرم‌ها</h2>
          <Link href="/forms" aria-current={filing ? "page" : undefined} onClick={close}><ClipboardList size={17}/>فرم‌های قابل ارسال</Link>
          {canBuildForms(user.id, directory) && <Link href="/forms/builder" aria-current={building && path !== "/forms/new" ? "page" : undefined} onClick={close}>
            <Files size={17}/>فرم‌ساز
          </Link>}
          {building && canBuildForms(user.id, directory) && <Link href="/forms/new" aria-current={path === "/forms/new" ? "page" : undefined} onClick={close}>
            <FileText size={17}/>الگوهای آماده
          </Link>}
        </section>}
        {current && <section>
          <h2>پوشه‌های {current.company.name}</h2>
          <FolderTabs letters={current.letters} close={close} />
        </section>}
        <section>
          <h2>کارتابل شرکت‌ها</h2>
          {folders.map(({ company, letters, own }) =>
            <Link key={company.id} href={portfolioHref(company.id)} data-company={company.id} className="desk-shortcut"
              aria-current={current?.company.id === company.id ? "page" : undefined}
              onClick={() => { openDesk(); close?.() }}>
              {own ? <Building2 size={17}/> : <i aria-hidden="true"/>}{company.name}<span>{toFa(letters.length)}</span>
            </Link>)}
        </section>
      </div>
      <Link href="/profile" onClick={close} className="sidebar-user" aria-label={`پروفایل ${user.name}`}>
        <Avatar userId={user.id} />
        <span><strong>{user.name}</strong><small>{user.title}</small></span>
        <ChevronLeft size={16}/>
      </Link>
    </div>}
  </>
}
