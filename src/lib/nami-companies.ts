import type { Company } from "./org"

const gazette = "https://iran-gazette.com/"
const star = "c/2w5dfp9fpbbw/ستاره-گیتی-هیرکانیا"
const pars = "c/cghy5a3z88kh/نامی-طیور-پارس"

// These links document registry connections, not a parent/subsidiary tree.
// "place" describes the function assigned to each desk in the simulation.
const starRecords = new Set([star, "n/swjffvrry945", "n/v5vtuvrer34w", "n/n69gsuejjxyz"])

function record(name: string, nationalId: string, place: string, path: string, evidence: string, type = "سهامی خاص") {
  const relation = starRecords.has(evidence) ? "سوابق ستاره گیتی" : "مدیران مشترک"
  return { name, nationalId, place, type, source: gazette + path, evidence: gazette + evidence, relation }
}

export const registry = {
  holding: record("نامی طیور پارس", "14004160767", "دفتر هماهنگی", "n/6puyhn4dg6ih", pars),
  setareh: record("ستاره گیتی هیرکانیا", "14007585710", "مدیریت زنجیرهٔ تأمین", "n/u77faujfa26s", star),
  feed: record("خوراک نامی طیور گلستان", "10700187740", "تولید خوراک دام و طیور", "n/yx43cnmnpzae", "n/swjffvrry945", "تعاونی"),
  farm: record("یاشار مرغ صحرا", "10700179329", "پرورش مرغ گوشتی", "n/gfz6chaig3ai", "n/v5vtuvrer34w"),
  slaughter: record("بال درنا سپید نامی", "14007340028", "کشتار و بسته‌بندی مرغ", "n/p7ggxvfqwq3t", "n/swjffvrry945"),
  mina: record("مرغ مینا صحرا گلستان", "14008027454", "پرورش مرغ گوشتی", "n/nft5tyq3f4w2", "n/v5vtuvrer34w"),
  arad: record("آراد طیور گلستان", "10700153990", "هماهنگی سالن‌های پرورش", "c/3c4vv4a34yd7/آراد-طیور-گلستان", "n/swjffvrry945"),
  mahsan: record("مهسان طیور گلستان", "10700187944", "تدارکات تعاونی", "en/c/eb2wz5ue936v/مهسان-طیور-گلستان", "n/v5vtuvrer34w", "تعاونی"),
  persian: record("پرشین مرغ گلستان", "10700159524", "پرورش مرغ گوشتی", "n/rfdyyr9deb6x", "n/n69gsuejjxyz"),
  breeder: record("مرغ مادر امید گلستان", "14008017221", "پرورش مرغ مادر", "n/z4mj9y7hym63", "c/kw62sr5vjyax/مرغ-مادر-امید-گلستان"),
  hatchery: record("جوجه‌کشی همای استرآباد", "14007345932", "جوجه‌کشی", "en/n/q9vyh67aawfr", "en/c/gqp5fdu55se7/جوجه-کشی-همای-استرآباد"),
  khazar: record("توس خزر نامی استرآباد", "14007354119", "کشاورزی و پرورش مرغ", "n/94xqigtdi4xk", "c/6gitiizrm8q7/توس-خزر-نامی-استرآباد"),
  peygard: record("پیگرد مرغ کردکوی", "10700053064", "هماهنگی حمل مرغ", "n/n5s7fms8f88f", "c/j8q978zeg9hb/پیگرد-مرغ-کردکوی"),
  chagh: record("مرغداری چاق و چله گلستان", "10700145239", "عملیات مرغداری", "n/azyprcnubqb8", "c/cfxeysvxu3t8/مرغداری-چاق-و-چله-گلستان"),
  sarma: record("سرما گستر گرگان و دشت", "14009105892", "سردخانه و انجماد", "n/bynmm468x2iz", "c/s3diux8zsjum/سرما-گستر-گرگان-و-دشت"),
  daneh: record("بین‌المللی خدمات بازرگانی نامی دانه هیرکان", "14008251080", "سیلو و نگهداری غلات", "n/npy36hzpev4b", "c/vnmumrtrp8jp/بین-المللی-خدمات-بازرگانی-نامی-دانه-هیرکان"),
  touska: record("بین‌المللی بازرگانی توسکا توس هیرکان", "14008959730", "انبار و بازرگانی غلات", "n/8m2wxwi9vu8d", "c/wydu62enygz5/بین-المللی-بازرگانی-توسکا-توس-هیرکان"),
  silo: record("سیلو البرز گستر گلستان", "14007702941", "انبارداری غلات", "n/cnhm7frmy7qa", "c/a3664xvhbw9v/سیلو-البرز-گستر-گلستان"),
  afra: record("کشاورزی افرا پارسیان طبرستان", "10700177690", "تولید محصولات کشاورزی", "n/6s8kkvqv9upv", "c/dn7ikbbg5jy8/کشاورزی-افرا-پارسیان-طبرستان"),
  ahoora: record("بازرگانی اهورا سپید گلستان", "14007702903", "خرید و بازرگانی", "n/cegkmnfp56nu", "c/pu8ihraabcmx/بازرگانی-اهورا-سپید-گلستان"),
  rahnavard: record("بازرگانی البرز رهنورد گلستان", "10700178634", "واردات و ترخیص", "n/xw3suj4sxxz8", "c/i7u7j3h86nee/بازرگانی-البرز-رهنورد-گلستان"),
  doostan: record("بازرگانی دوستان کار صفای گلستان", "10700181174", "بازرگانی و صادرات", "n/7uqwa55gn6k9", "c/id68c4gyfrk6/بازرگانی-دوستان-کار-صفای-گلستان"),
  recycling: record("خدمات ضایعاتی اهورا دژ گلستان", "14011656055", "بازیافت ضایعات", "n/nx3gy9y6ge2b", "c/dxsg97se77m7/خدمات-ضایعاتی-اهورا-دژ-گلستان"),
  rose: record("اقامتی پذیرایی باغ رز نامی خرم", "10700194279", "اقامت و پذیرایی", "n/gqwf58ag5rtb", "c/bycctiecnikx/اقامتی-پذیرایی-باغ-رز-نامی-خرم"),
}

export type DeskCompany = keyof typeof registry

export function namiCompany(id: DeskCompany): Company {
  const { name, type, place } = registry[id]
  const full = type === "تعاونی" ? `شرکت تعاونی ${name}` : `شرکت ${name} (سهامی خاص)`
  return { id, name, full, place }
}
