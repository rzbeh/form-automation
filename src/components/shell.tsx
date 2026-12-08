"use client"

import {
  Archive,
  Bell,
  Blocks,
  BookOpen,
  Check,
  ChevronDown,
  History,
  Inbox,
  LayoutDashboard,
  PanelRightClose,
  PanelRightOpen,
  PenLine,
  RotateCcw,
  Settings2,
  UserRound,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Suspense, useEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import { BrandMark } from "@/components/brand-mark"
import { Avatar } from "@/components/person"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { recordHref } from "@/lib/record-href"
import { DeskSearch } from "@/components/desk-search"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { canSeeActivity } from "@/lib/activity"
import { canBuildForms } from "@/lib/forms"
import { toggleSidebar, useSidebarMode } from "@/lib/sidebar"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { toFa } from "@/lib/dates"
import { isActionable } from "@/lib/selectors"
import { useStore } from "@/lib/store"

const nav = [
  { href: "/", label: "میز کار", short: "میز", icon: LayoutDashboard, tab: null },
  { href: "/cartable", label: "کارتابل", short: "کارتابل", icon: Inbox, tab: "action" as const },
  { href: "/letters/new", label: "نامه و فرم جدید", short: "ثبت جدید", icon: PenLine, tab: null },
  { href: "/forms", label: "فرم‌های من", short: "فرم‌ها", icon: Blocks, tab: null },
  { href: "/cartable", label: "بایگانی", short: "بایگانی", icon: Archive, tab: "archive" as const },
  { href: "/admin", label: "بک‌آفیس", short: "مدیریت", icon: Settings2, tab: null },
  { href: "/activity", label: "گزارش فعالیت‌ها", short: "گزارش", icon: History, tab: null },
]

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter()
  const store = useStore()
  const { companies, companyOrder } = store.directory
  const sidebar = useSidebarMode()
  const compact = sidebar === "compact"
  const toggleLabel = compact ? "باز کردن منوی کناری" : "جمع کردن منوی کناری"
  const [guideOpen, setGuideOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const main = useRef<HTMLElement>(null)
  const waiting = store.letters.filter((letter) => isActionable(letter, store.currentUser.id)).length

  return (
    <>
      <div className="desk-window" data-sidebar={sidebar}>
        <aside className="workspace-sidebar">
          <Link href="/" aria-label="نامی طیور، میز کار" className="sidebar-brand"><BrandMark /></Link>
          <nav id="workspace-navigation" className="desk-rail" aria-label="اصلی">
            <TooltipProvider delay={200}><Suspense fallback={null}><DeskLinks main={main} compact={compact} /></Suspense></TooltipProvider>
          </nav>
        </aside>
        <header className="desk-header">
            <Link href="/" aria-label="نامی طیور، میز کار" className="mobile-brand"><BrandMark compact /></Link>
            <Button variant="ghost" size="icon" className="header-icon sidebar-toggle" onClick={toggleSidebar}
              aria-controls="workspace-navigation" aria-expanded={!compact} aria-label={toggleLabel} title={toggleLabel}>
              {compact ? <PanelRightOpen /> : <PanelRightClose />}
            </Button>
            <DeskSearch />
            <div className="desk-account">
              <Button
                variant="ghost"
                size="icon"
                className="header-icon relative"
                aria-label="کارتابل منتظر اقدام"
                onClick={() => {
                  store.setCartableTab("action")
                  router.push("/cartable")
                }}
              >
                <Bell />
                {waiting > 0 ? (
                  <span className="absolute -top-1 -start-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] text-white">
                    {toFa(waiting)}
                  </span>
                ) : null}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="header-icon"
                aria-label="مسیر جلسه"
                onClick={() => setGuideOpen(true)}
              >
                <BookOpen />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger aria-label={`حساب کاربری و تغییر نقش، ${store.currentUser.name}`} className="profile-switch">
                  <Avatar userId={store.currentUser.id} />
                  <span className="hidden text-right sm:block">
                    <span className="block text-xs font-semibold leading-4">
                      {store.currentUser.name}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {store.currentUser.title}
                    </span>
                  </span>
                  <ChevronDown className="size-3.5 text-muted-foreground" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="max-h-[70vh] w-80 overflow-y-auto">
                  <div className="px-2 py-2">
                    <p className="text-[10px] text-muted-foreground">هلدینگ نامی طیور</p>
                    <p className="text-sm font-semibold">{companies[store.currentUser.companyId].name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {store.currentUser.name} · {store.currentUser.title}
                    </p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem render={<Link href="/profile" />}>
                    <UserRound />
                    پروفایل من
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {companyOrder.map((companyId) => (
                    <DropdownMenuGroup key={companyId}>
                      <DropdownMenuLabel className="font-semibold text-foreground">
                        {companies[companyId].name}
                        <span className="ms-1 font-normal text-muted-foreground">· {companies[companyId].place}</span>
                      </DropdownMenuLabel>
                      {store.users
                        .filter((user) => user.companyId === companyId)
                        .map((user) => (
                          <DropdownMenuItem key={user.id} onClick={() => store.setUser(user.id)}>
                            <Avatar userId={user.id} size="sm" />
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm">{user.name}</span>
                              <span className="block text-[11px] text-muted-foreground">{user.title}</span>
                            </span>
                            {user.id === store.currentUser.id ? <Check className="size-4" /> : null}
                          </DropdownMenuItem>
                        ))}
                    </DropdownMenuGroup>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setResetOpen(true)}>
                    <RotateCcw />
                    بازنشانی داده نمونه
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
        </header>

        <main ref={main} className="desk-main"><div className="page-content">{children}</div></main>
      </div>

      <Sheet open={guideOpen} onOpenChange={setGuideOpen}>
        <SheetContent side="left" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>مسیر جلسه</SheetTitle>
            <SheetDescription className="sr-only">انتخاب سناریو و نقش نمونه</SheetDescription>
          </SheetHeader>
          <div className="grid gap-2 px-4 pb-6">
            <Link className="compose-entry" href="/demo/ceo" onClick={() => setGuideOpen(false)}>دموی مدیرعامل<ChevronDown /></Link>
            {[
              ["ساخت فرم", "kamran", "/forms/builder"],
              ["پذیرش حواله مرغ مادر", "hatch-intake", recordHref("letters", "case-egg-receipt")],
              ["تحویل سردخانه به پخش", "dispatch", recordHref("letters", "case-cold-dispatch")],
              ["اصلاح مغایرت دان", "farm-store", recordHref("letters", "case-feed-discrepancy")],
              ["مرخصی سالن", "reza", recordHref("letters", "leave-sara")],
              ["خرید دان داخل شرکت", "elham", recordHref("letters", "feed-small")],
              ["خرید دان ستاد", "homayoun", recordHref("letters", "feed-large")],
              ["کسری واکسن", "niloofar", recordHref("letters", "vaccine-nd")],
              ["نامه وارده", "niloofar", recordHref("letters", "incoming-vet")],
              ["ابلاغ ستاد", "kamran", recordHref("letters", "directive-ceiling")],
            ].map(([label, role, href]) => (
              <Link key={href + role} className="managed-row" href={href} onClick={() => {
                store.setUser(role)
                setGuideOpen(false)
              }}>
                <Avatar userId={role} size="sm" />
                <div><strong>{label}</strong><small>{store.users.find(person => person.id === role)?.name}</small></div>
              </Link>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>داده‌های نمونه از نو چیده شوند؟</DialogTitle>
            <DialogDescription>
              {store.ceoDemo ? "داده‌ها و گزارش فعالیت‌های این دمو از ابتدا روی میز مدیرعامل باز می‌شوند." : "درخواست‌ها، تغییرات فرم و گزارش فعالیت‌های این فضای نمونه بازنشانی می‌شوند و میز رضا دوباره نمایش داده می‌شود."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              انصراف
            </Button>
            <Button
              onClick={() => {
                store.reset()
                setResetOpen(false)
                router.push("/")
              }}
            >
              بازنشانی
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function DeskLinks({ main, compact }: { main: RefObject<HTMLElement | null>; compact: boolean }) {
  const pathname = usePathname().replace(/\/$/, "") || "/"
  const { cartableTab, setCartableTab, currentUser, directory } = useStore()
  useEffect(() => { main.current?.scrollTo({ top: 0 }) }, [main, pathname])

  return nav.filter((item) => {
    if (item.href === "/admin") return directory.hasPermission(currentUser, "admin")
    if (item.href === "/activity") return canSeeActivity(currentUser, currentUser.companyId, directory)
    return true
  }).map((item) => {
    const Icon = item.icon
    const builder = item.href === "/forms" && canBuildForms(currentUser.id, directory)
    const label = builder ? "فرم‌ساز" : item.label
    const link = (
      <Link key={item.href + label} href={builder ? "/forms/builder" : item.href} className="rail-link" aria-label={label}
        aria-current={navActive(item, pathname, cartableTab) ? "page" : undefined}
        onClick={() => { if (item.tab) setCartableTab(item.tab) }}>
        <Icon size={18} strokeWidth={1.75} /><span className="nav-short">{builder ? label : item.short}</span><span className="nav-full">{label}</span>
      </Link>
    )
    if (!compact) return link
    return <Tooltip key={label}>
      <TooltipTrigger render={link} />
      <TooltipContent side="left" className="max-md:hidden">{label}</TooltipContent>
    </Tooltip>
  })
}

function navActive(
  item: (typeof nav)[number],
  pathname: string,
  tab: string
): boolean {
  if (item.tab === "archive") return pathname === "/cartable" && tab === "archive"
  if (item.href === "/cartable") return (pathname === "/cartable" && tab !== "archive") || (pathname.startsWith("/letters/") && pathname !== "/letters/new")
  if (item.href === "/forms") return pathname === "/forms" || pathname.startsWith("/forms/")
  if (item.href === "/letters/new") return pathname === "/letters/new"
  return pathname === item.href
}
