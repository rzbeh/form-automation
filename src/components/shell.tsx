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
  PenLine,
  RotateCcw,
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
import { DeskSearch } from "@/components/desk-search"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { toFa } from "@/lib/dates"
import { companies, managesCompany } from "@/lib/org"
import type { CompanyId } from "@/lib/types"
import { isActionable } from "@/lib/selectors"
import { useStore } from "@/lib/store"

const nav = [
  { href: "/", label: "میز کار", short: "میز", icon: LayoutDashboard, tab: null },
  { href: "/cartable", label: "کارتابل", short: "کارتابل", icon: Inbox, tab: "action" as const },
  { href: "/letters/new", label: "ثبت درخواست", short: "درخواست", icon: PenLine, tab: null },
  { href: "/forms", label: "فرم‌های من", short: "فرم‌ها", icon: Blocks, tab: null },
  { href: "/cartable", label: "بایگانی", short: "بایگانی", icon: Archive, tab: "archive" as const },
  { href: "/activity", label: "گزارش فعالیت‌ها", short: "گزارش", icon: History, tab: null },
]

const tenantGroups: { id: CompanyId; caption: string }[] = [
  { id: "holding", caption: "مستأجر مادر" },
  { id: "farm", caption: "شرکت تابعه · واحد پرورش" },
  { id: "feed", caption: "شرکت تابعه · واحد تولید دان" },
  { id: "slaughter", caption: "شرکت تابعه · واحد کشتار" },
]

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter()
  const store = useStore()
  const [guideOpen, setGuideOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const main = useRef<HTMLElement>(null)
  const waiting = store.letters.filter((letter) => isActionable(letter, store.currentUser.id)).length

  return (
    <>
      <div className="desk-window">
        <header className="desk-header">
            <Link href="/" aria-label="نامی طیور، میز کار" className="w-fit"><BrandMark /></Link>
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
                  <span className="absolute -top-1 -start-1 grid min-w-4 place-items-center rounded-full bg-[#454c39] px-1 text-[10px] text-white">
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
                  {tenantGroups.map((group) => (
                    <DropdownMenuGroup key={group.id}>
                      <DropdownMenuLabel className="font-semibold text-foreground">
                        {companies[group.id].name}
                        <span className="ms-1 font-normal text-muted-foreground">· {group.caption}</span>
                      </DropdownMenuLabel>
                      {store.users
                        .filter((user) => user.companyId === group.id)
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

        <div className="flex min-h-0 flex-1">
          <nav className="desk-rail" aria-label="اصلی">
            <Suspense fallback={null}><DeskLinks main={main} /></Suspense>
          </nav>
          <main ref={main} className="desk-main"><div className="page-content">{children}</div></main>
        </div>
      </div>

      <Sheet open={guideOpen} onOpenChange={setGuideOpen}>
        <SheetContent side="left" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>مسیر جلسه</SheetTitle>
            <SheetDescription>
              برای دنبال کردن یک نامه، از فهرست بالای صفحه نقش فردی را انتخاب کنید که باید اقدام بعدی را انجام دهد.
            </SheetDescription>
          </SheetHeader>
          <ol className="grid gap-4 px-4 pb-6 text-sm leading-7">
            <li>
              <b>تصمیم درباره خرید دان.</b> پیش‌فاکتور ۱۸۰ تن دان و نظر مالی و بازرگانی را ببینید. خرید را تأیید کنید یا برای اصلاح مبلغ به کامران برگردانید.
              <Link className="quiet-link mt-2" href="/demo/ceo" onClick={() => setGuideOpen(false)}>شروع دموی مدیرعامل</Link>
            </li>
            <li>
              <b>ساخت فرم با نقش کامران.</b> در «فرم‌های من» کنار فرم تعمیر سالن «ساخت فرم مشابه» را بزنید. «نام دستگاه» را اضافه کنید و در بازبینی مسیر تأیید را با دو مبلغ مقایسه کنید. پس از انتشار، با نقش سارا درخواست را تکمیل و بازبینی کنید.
            </li>
            <li>
              <b>مرخصی.</b> رضا درخواست سه روزه سارا را تأیید یا برای اصلاح برمی‌گرداند. بعد از تأیید، نامه روی میز کامران می‌نشیند.
            </li>
            <li>
              <b>خرید دان زیر سقف.</b> الهام جعفری چهل تن دان رشد را از نظر جیره می‌بیند. مسیر داخل مجتمع می‌ماند و به کارخانه خوراک می‌رسد.
            </li>
            <li>
              <b>خرید دان بالای سقف.</b> همایون راد و شهرام نیک‌پور هر دو باید خرید ۸۶۰ میلیونی را تأیید کنند. تا هر دو امضا نکنند مدیرعامل چیزی روی میز ندارد. بعد از هر دو، نامه به امیرحسین نامی می‌رسد.
            </li>
            <li>
              <b>واکسن.</b> نیلوفر و پریسا هم‌زمان کسری نیوکاسل را می‌بینند. رد دامپزشک کل درخواست را می‌بندد.
            </li>
            <li>
              <b>نامه وارده.</b> شماره ۱۴۰۵/و/۱۲۴۸ از اداره دامپزشکی روی میز نیلوفر است. کامران فقط رونوشت دارد.
            </li>
            <li>
              <b>ابلاغ ستاد.</b> کامران، بهرام و جواد باید رویت کنند. مدیرعامل آن را در ارسالی‌ها می‌بیند و صف روزانه مزارع جدا می‌ماند.
            </li>
          </ol>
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

function DeskLinks({ main }: { main: RefObject<HTMLElement | null> }) {
  const pathname = usePathname().replace(/\/$/, "") || "/"
  const { cartableTab, setCartableTab, currentUser } = useStore()
  useEffect(() => { main.current?.scrollTo({ top: 0 }) }, [main, pathname])

  return nav.filter((item) => item.href !== "/activity" || managesCompany(currentUser)).map((item) => {
    const Icon = item.icon
    return (
      <Link key={item.label} href={item.href} className="rail-link" aria-label={item.label}
        aria-current={navActive(item, pathname, cartableTab) ? "page" : undefined}
        onClick={() => { if (item.tab) setCartableTab(item.tab) }}>
        <Icon size={18} strokeWidth={1.75} /><span>{item.short}</span>
      </Link>
    )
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
