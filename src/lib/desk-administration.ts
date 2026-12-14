import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"
import sharp from "sharp"
import { demoAccounts, type DeskData } from "./desk"
import { changeOrganization, type OrganizationChange, type User } from "./org"

const deriveKey = promisify(scrypt)
type PasswordHash = { salt: string; digest: string }
export type StoredDesk = {
  revision: number
  data: DeskData
  passwords?: Record<string, PasswordHash>
  photos?: Record<string, string>
}

function username(user: User) {
  return user.username ?? demoAccounts.find((account) => account.id === user.id)?.username
}

export async function authenticate(stored: StoredDesk, login: string, password: string) {
  const name = login.trim().toLowerCase()
  if (!name || password.length > 256) return
  const user = stored.data.organization.users.find((person) => username(person) === name)
  if (!user) return
  const saved = stored.passwords?.[user.id]
  if (saved) {
    const key = await deriveKey(password, saved.salt, 64) as Buffer
    return timingSafeEqual(key, Buffer.from(saved.digest, "hex")) ? user : undefined
  }
  const seed = demoAccounts.find((account) => account.id === user.id)
  const hash = (value: string) => createHash("sha256").update(value).digest()
  return seed && timingSafeEqual(hash(seed.password), hash(password)) ? user : undefined
}

// The caller commits directory, credentials and images together under the desk write lock.
export async function saveDirectory(stored: StoredDesk, change: OrganizationChange) {
  const org = stored.data.organization
  if (change.kind !== "workflow") {
    const record = change.kind === "company" ? change.company : change.kind === "user" ? change.user : change.role
    if (!record || typeof record.id !== "string" || !/^[\p{L}\p{N}_-]{1,100}$/u.test(record.id) || record.id in Object.prototype) {
      return "شناسهٔ سازمانی معتبر نیست."
    }
  }
  if (change.kind === "company") {
    const company = { ...change.company, photoKey: org.companies[change.company.id]?.photoKey }
    let bytes: Buffer | undefined
    if (change.photo === null) company.photoKey = null
    else if (change.photo === "default") delete company.photoKey
    else if (change.photo !== undefined) {
      if (typeof change.photo !== "string" || change.photo.length > 234_000 ||
          !/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(change.photo)) return "فایل عکس واحد معتبر نیست."
      try {
        const input = Buffer.from(change.photo.slice(change.photo.indexOf(",") + 1), "base64")
        if (input[0] !== 255 || input[1] !== 216) return "فایل عکس واحد معتبر نیست."
        bytes = await sharp(input, { limitInputPixels: 4_000_000 }).rotate().resize({
          width: 960, height: 960, fit: "inside", withoutEnlargement: true,
        }).webp({ quality: 84 }).toBuffer()
      } catch { return "تصویر خوانده نشد. عکس دیگری انتخاب کنید." }
      company.photoKey = createHash("sha256").update(bytes).digest("hex")
    }
    const updated = changeOrganization(org, { ...change, company })
    if (typeof updated === "string") return updated
    if (bytes && company.photoKey) (stored.photos ??= {})[company.photoKey] = bytes.toString("base64")
    const previous = org.companies[company.id]?.photoKey
    if (previous && stored.photos && !Object.values(updated.companies).some((item) => item.photoKey === previous)) {
      delete stored.photos[previous]
    }
    stored.data.organization = updated
    return
  }
  if (change.kind === "user") {
    const previous = org.users.find((user) => user.id === change.user.id)
    const name = previous ? username(previous) : change.user.username?.trim().toLowerCase()
    if (!name || !/^[a-z0-9][a-z0-9._-]{2,63}$/.test(name)) return "نام کاربری باید ۳ تا ۶۴ حرف لاتین، عدد، نقطه، خط تیره یا زیرخط باشد."
    if (org.users.some((user) => user.id !== change.user.id && username(user) === name)) return "این نام کاربری قبلاً ثبت شده است."
    if (!previous || change.password !== undefined) {
      if (typeof change.password !== "string" || change.password.length < 8 || change.password.length > 256) return "گذرواژه باید بین ۸ تا ۲۵۶ نویسه باشد."
    }
    const { id, name: fullName, title, roleId, companyId } = change.user
    const updated = changeOrganization(org, { kind: "user", user: {
      id, name: fullName, title, roleId, companyId, username: name,
      bg: previous?.bg ?? "#fff0ce", fg: previous?.fg ?? "#73521c",
    } })
    if (typeof updated === "string") return updated
    if (change.password) {
      const salt = randomBytes(16).toString("hex")
      const key = await deriveKey(change.password, salt, 64) as Buffer
      stored.passwords ??= {}
      stored.passwords[change.user.id] = { salt, digest: key.toString("hex") }
    }
    stored.data.organization = updated
    return
  }
  const updated = changeOrganization(org, change)
  if (typeof updated === "string") return updated
  stored.data.organization = updated
}
