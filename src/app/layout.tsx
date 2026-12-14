import { Suspense } from "react"
import { DirectionProvider } from "@base-ui/react/direction-provider"
import type { Metadata } from "next"
import "@fontsource-variable/vazirmatn"
import { ThemeProvider } from "next-themes"
import { Shell } from "@/components/shell"
import { Toaster } from "@/components/ui/sonner"
import { StoreProvider } from "@/lib/store"
import "./globals.css"
import "./workspace.css"
import "./requests.css"
import "./form-studio.css"
import "./form-controls.css"
import "./registry.css"
import "./portfolio.css"
import "./office.css"
import "./correspondence.css"

export const metadata: Metadata = {
  title: "نامی طیور · کارتابل",
  description: "دمو اتوماسیون اداری هلدینگ نامی طیور: کارتابل، مرز شرکت‌ها، فرم‌ساز با متغیر، و مسیر مشروط به سقف مبلغ.",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fa" dir="rtl" className="h-full antialiased" suppressHydrationWarning>
      <body className="h-svh overflow-hidden font-sans text-foreground">
        <ThemeProvider forcedTheme="light" enableSystem={false}>
          <DirectionProvider direction="rtl">
            <Suspense fallback={<main className="desk-login" role="status">در حال باز کردن کارتابل…</main>}>
              <StoreProvider>
                <Shell>{children}</Shell>
              </StoreProvider>
            </Suspense>
            <Toaster position="top-center" />
          </DirectionProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
