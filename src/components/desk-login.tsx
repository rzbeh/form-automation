"use client"

import { LockKeyhole } from "lucide-react"
import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { MailArt } from "@/components/desk-art"
import { BrandMark } from "@/components/brand-mark"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { demoAccounts } from "@/lib/desk"
import { useStore } from "@/lib/store"

export function DeskLogin() {
  const { signIn } = useStore()
  const router = useRouter()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    const problem = await signIn(username, password)
    setBusy(false)
    if (problem) { setError(problem); return }
    router.replace("/")
  }

  return <main className="desk-login">
    <div className="login-panel">
      <section className="desk-login-card">
        <BrandMark />
        <h1>ورود به کارتابل</h1>
        <form className="studio-fields" onSubmit={submit}>
          <div className="studio-field"><label htmlFor="login-user">نام کاربری</label>
            <Input id="login-user" required dir="ltr" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} /></div>
          <div className="studio-field"><label htmlFor="login-password">گذرواژه</label>
            <Input id="login-password" required dir="ltr" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></div>
          {error && <p className="studio-error" role="alert">{error}</p>}
          <Button type="submit" className="h-11" disabled={busy}><LockKeyhole />{busy ? "در حال ورود…" : "ورود"}</Button>
        </form>
        <details className="studio-details">
          <summary>۵ حساب نمونه</summary>
          <ul>{demoAccounts.map((account) => <li key={account.id}>
            <button type="button" onClick={() => { setUsername(account.username); setPassword(account.password); setError("") }}>
              <strong>{account.name}</strong><small>{account.company}</small>
            </button>
          </li>)}</ul>
        </details>
      </section>
      <div className="login-illustration" aria-hidden="true"><MailArt/></div>
    </div>
  </main>
}
