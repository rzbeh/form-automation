export function recordHref(collection: "forms" | "letters", id: string) {
  return `/${collection}/${encodeURIComponent(id)}`
}
