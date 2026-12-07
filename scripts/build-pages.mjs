import { spawnSync } from "node:child_process"
import { copyFileSync, readdirSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join, relative, sep } from "node:path"

const require = createRequire(import.meta.url)
const build = spawnSync(process.execPath, [require.resolve("next/dist/bin/next"), "build"], {
  env: { ...process.env, BUILD_GITHUB_PAGES: "1" },
  stdio: "inherit",
})
if (build.error) throw build.error
if (build.status !== 0) process.exit(build.status ?? 1)
// Next 16.5 on Windows writes nested segment files. The client requests dot-separated names.
if (process.platform === "win32") {
  for (const file of readdirSync("out", { recursive: true, withFileTypes: true })) {
    if (!file.isFile() || !file.name.endsWith(".txt")) continue
    const source = join(file.parentPath, file.name)
    const parts = relative("out", source).split(sep)
    const first = parts.findIndex((part) => part.startsWith("__next."))
    if (first < 0 || first === parts.length - 1) continue
    copyFileSync(source, join("out", ...parts.slice(0, first), parts.slice(first).join(".")))
  }
}
writeFileSync("out/.nojekyll", "")
