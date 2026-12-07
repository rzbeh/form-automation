import { LetterView } from "@/components/letter-view"

export const instant = false

export default async function Page({ params }: PageProps<"/letters/[id]">) {
  const { id } = await params
  return <LetterView id={id} />
}
