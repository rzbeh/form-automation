import { FormEditor } from "@/components/form-editor"

export const instant = false

export default async function Page({ params }: PageProps<"/forms/[id]">) {
  const { id } = await params
  return <FormEditor id={id} />
}
