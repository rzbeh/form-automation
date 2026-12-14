import { dateValue, shiftDate, type Jalali } from "./dates"
import { registry, type DeskCompany } from "./nami-companies"
import type { FormField } from "./types"

type Scenario = {
  id: string
  title: string
  from: DeskCompany
  to: DeskCompany[]
  fields: FormField[]
  text: string
  values: Record<string, string>
}

function question(variable: string, label: string, type: FormField["type"], options: string[] = []): FormField {
  return { id: variable, variable, label, type, required: true, options }
}

// Dates, quantities, business relationships and approval paths are illustrative.
export function namiScenarios(today: Jalali): Scenario[] {
  const date = (days: number) => dateValue(shiftDate(today, days))
  const halls = ["سالن ۱", "سالن ۲", "سالن ۳", "سالن ۴"]
  const farms = [registry.farm.name, registry.mina.name, registry.setareh.name]
  return [
    {
      id: "nami-feed-order", title: "درخواست تحویل دان", from: "farm", to: ["feed", "holding"],
      fields: [
        question("سالن", "سالن تحویل", "select", halls),
        question("دان", "نوع دان", "select", ["آغازین", "رشد", "پایانی"]),
        question("وزن", "وزن (کیلوگرم)", "number"),
        question("تاریخ", "تاریخ تحویل", "date"),
      ],
      text: "خواهشمند است برای تأمین دان {{سالن}}، تحویل {{وزن}} کیلوگرم دان {{دان}} را برای تاریخ {{تاریخ}} هماهنگ و زمان بارگیری را اعلام فرمایید.",
      values: { سالن: "سالن ۲", دان: "رشد", وزن: "۶۰۰۰", تاریخ: date(2) },
    },
    {
      id: "nami-mill-dispatch", title: "هماهنگی خروج بار از کارخانه", from: "feed", to: ["farm", "holding"],
      fields: [
        question("مقصد", "مرکز تحویل", "select", farms),
        question("بسته", "شیوهٔ تحویل", "select", ["فله", "کیسه‌ای"]),
        question("نوبت", "نوبت تخلیه", "select", ["صبح", "عصر"]),
        question("تاریخ", "تاریخ ارسال", "date"),
      ],
      text: "محمولهٔ دان به صورت {{بسته}} برای تحویل به {{مقصد}} آماده است. خواهشمند است امکان تخلیه در نوبت {{نوبت}} روز {{تاریخ}} را پیش از خروج خودرو تأیید فرمایید.",
      values: { مقصد: registry.farm.name, بسته: "فله", نوبت: "صبح", تاریخ: date(2) },
    },
    {
      id: "nami-chick-delivery", title: "برنامهٔ تحویل جوجه یک‌روزه", from: "hatchery", to: ["farm", "holding"],
      fields: [
        question("مبدا", "منشأ تخم‌مرغ نطفه‌دار", "select", [registry.breeder.name, "سایر مراکز"]),
        question("سالن", "سالن مقصد", "select", halls),
        question("تعداد", "تعداد جوجه", "number"),
        question("تاریخ", "تاریخ تحویل", "date"),
      ],
      text: "برای تحویل {{تعداد}} قطعه جوجه یک‌روزه از محمولهٔ تخم‌مرغ نطفه‌دار {{مبدا}} در تاریخ {{تاریخ}}، لطفاً آمادگی {{سالن}} و ساعت پذیرش را اعلام فرمایید.",
      values: { مبدا: registry.breeder.name, سالن: "سالن ۳", تعداد: "۸۰۰۰", تاریخ: date(4) },
    },
    {
      id: "nami-plant-slot", title: "رزرو نوبت پذیرش مرغ زنده", from: "farm", to: ["slaughter", "holding"],
      fields: [
        question("سالن", "سالن مبدأ", "select", halls),
        question("تعداد", "تعداد قطعه", "number"),
        question("نوبت", "نوبت پذیرش", "select", ["صبح", "عصر", "شب"]),
        question("تاریخ", "تاریخ پذیرش", "date"),
      ],
      text: "خواهشمند است ظرفیت پذیرش {{تعداد}} قطعه مرغ زنده از {{سالن}} را در نوبت {{نوبت}} مورخ {{تاریخ}} بررسی و ساعت ورود به کشتارگاه را اعلام فرمایید.",
      values: { سالن: "سالن ۱", تعداد: "۴۲۰۰", نوبت: "شب", تاریخ: date(3) },
    },
    {
      id: "nami-cold-store", title: "گزارش ورود محصول به سردخانه", from: "slaughter", to: ["holding"],
      fields: [
        question("محصول", "نوع محصول", "select", ["مرغ کامل منجمد", "قطعات بسته‌بندی‌شده"]),
        question("وزن", "وزن خالص (کیلوگرم)", "number"),
        question("رسید", "شماره رسید انبار", "text"),
        question("تاریخ", "مهلت تأیید رسید", "date"),
      ],
      text: "ورود {{وزن}} کیلوگرم {{محصول}} به سردخانه با رسید شمارهٔ {{رسید}} ثبت شد. خواهشمند است گزارش را تا {{تاریخ}} بررسی و نتیجه را اعلام فرمایید.",
      values: { محصول: "مرغ کامل منجمد", وزن: "۳۵۰۰", رسید: "۹۲۱۷", تاریخ: date(1) },
    },
    {
      id: "nami-planning", title: "برآورد ظرفیت تأمین دان و جوجه", from: "holding", to: ["feed", "hatchery"],
      fields: [
        question("مراکز", "شرکت‌های مورد بررسی", "multiselect", [...farms, registry.arad.name, registry.mahsan.name, registry.breeder.name]),
        question("دوره", "دورهٔ برنامه‌ریزی", "select", ["هفتهٔ آینده", "ماه آینده"]),
        question("تاریخ", "مهلت پاسخ", "date"),
      ],
      text: "برای برنامه‌ریزی {{دوره}}، خواهشمند است ظرفیت تأمین دان و جوجه را برای شرکت‌های {{مراکز}} بررسی و برآورد هر شرکت را تا {{تاریخ}} به دفتر هماهنگی ارسال فرمایید.",
      values: { مراکز: JSON.stringify(farms), دوره: "هفتهٔ آینده", تاریخ: date(3) },
    },
  ]
}
