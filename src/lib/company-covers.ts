import type { Company } from "./org"

type CompanyCover = {
  image: string
  caption: string
  credit: string
  location?: string
  source?: string
}

const covers: Partial<Record<string, CompanyCover>> = {
  slaughter: {
    image: "/company-covers/bal-dorna.webp",
    caption: "بازدید دامپزشکی کردکوی از سالن بسته‌بندی بال درنا سپید نامی",
    credit: "دامپزشکی گلستان",
    source: "https://golestan.ivo.ir/اخبار-اسلایدر/در-راستای-نظارت-بهداشتی-بر-کشتارگاه-های-استان",
  },
  feed: {
    image: "/company-covers/feed-heydarabad.webp",
    caption: "نمای ماهواره‌ای محل کارخانه در شهرک صنعتی حیدرآباد",
    credit: "Esri World Imagery",
    location: "https://neshan.org/maps/places/9dba7de4e871a3d548b115dc8b0aaee1",
    source: "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9",
  },
}

export function companyCover(company: Pick<Company, "id" | "name" | "photoKey">): CompanyCover | undefined {
  if (company.photoKey === null) return undefined
  if (company.photoKey) return {
    image: `/api/desk?cover=${company.photoKey}`,
    caption: `تصویر واحد ${company.name}`,
    credit: "",
  }
  return Object.hasOwn(covers, company.id) ? covers[company.id] : undefined
}
