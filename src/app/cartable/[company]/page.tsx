import { OpenPortfolio } from "@/components/cartable-view"

export default async function Page({ params }: PageProps<"/cartable/[company]">) {
  const { company } = await params
  return <OpenPortfolio key={company} companyId={company} />
}
