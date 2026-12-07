export function recordHref(collection: "forms" | "letters", id: string) {
  const encoded = encodeURIComponent(id)
  // Pages serves a single static detail page for records created in the browser.
  return process.env.NEXT_PUBLIC_PAGES_EXPORT === "1"
    ? `/${collection}/view/?id=${encoded}`
    : `/${collection}/${encoded}`
}
