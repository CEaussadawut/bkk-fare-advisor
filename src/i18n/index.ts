/**
 * Bilingual dictionary (Thai is ALWAYS the default). Everyday commuter Thai, zero jargon.
 * `t(locale, th, en)` is kept for ad-hoc strings; `getStrings(locale)` returns the typed dictionary.
 */

import type {
  CardType,
  Locale,
  PassengerType,
  RuleCheckItem,
  SchemeId,
  TripComparisonBreakdown,
} from "../contracts/types";

export const DEFAULT_LOCALE: Locale = "th";

export function t(locale: Locale, th: string, en: string): string {
  return locale === "th" ? th : en;
}

/** Whole-baht number with thousands separators (deterministic across environments). */
export function formatThb(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

const th = {
  // ---- Preset bar
  presetsAria: "ตัวอย่างเส้นทางยอดนิยม",
  presetsTitle: "เลือกแบบที่ใกล้เคียงกับคุณ (แตะเดียวเสร็จ)",
  countdownDays: (d: number) => `เหลืออีก ${d} วัน เปิดลงทะเบียนแอปฯ เป๋าตัง (15 ธ.ค. 2569)`,
  countdownOpen: "เปิดลงทะเบียนผ่านแอปฯ เป๋าตังแล้ว!",
  countdownTip: "ไม่ต้องแย่งกดวันแรก ลงทะเบียนได้ตลอดปี — สำคัญที่เลือกสูตรให้ตรงเส้นทางประจำ",

  // ---- Planner
  plannerAria: "ตั้งค่าการเดินทาง",
  plannerTitle: "เลือกเส้นทางเดินทางประจำของคุณ",
  origin: "สถานีต้นทาง",
  destination: "สถานีปลายทาง",
  swap: "สลับต้นทาง-ปลายทาง",
  pickOnMap: "เลือกจากแผนที่",
  roundTrip: "ไป-กลับ",
  oneWay: "เที่ยวเดียว",
  tripKind: "รูปแบบการเดินทาง",
  daysTitle: "เดินทางกี่วันต่อสัปดาห์",
  days5: "5 วัน (จ.–ศ.)",
  days6: "6 วัน",
  days7: "7 วัน",
  daysCustom: "จำนวนวันอื่น (1–7 วัน)",
  passengerTitle: "ประเภทผู้โดยสาร",
  cardTitle: "บัตรที่ใช้แตะขึ้นรถ",
  cardWarning:
    "บัตร Rabbit รุ่นเดิม / เงินสด ใช้สิทธิคืนเงินเป๋าตังไม่ได้ ต้องใช้บัตรเครดิต/เดบิต หรือบัตรแมงมุม/MRT แบบแตะจ่าย",
  advanced: "ปรับแต่งเพิ่มเติม (ไม่บังคับ)",
  addTrip: "+ เพิ่มเส้นทางอื่น (เช่น วันเสาร์-อาทิตย์)",
  duplicateTrip: "ทำซ้ำเส้นทางนี้",
  removeTrip: "ลบเส้นทางนี้",
  tripsTitle: "เส้นทางของคุณ",
  tripName: (n: number) => `เส้นทางที่ ${n}`,
  breakOver30: "แวะทำธุระระหว่างเปลี่ยนสายเกิน 30 นาที",
  routeChoiceTitle: "เลือกวิธีเดินทาง",
  routeFastest: "เร็วที่สุด",
  routeFewest: "ต่อรถน้อยสุด",
  routeCheapest: "ค่าโดยสารปกติต่ำสุด",
  routeMinutes: (m: number) => `${Math.round(m)} นาที`,
  routeBaht: (b: number) => `${formatThb(b)} บาท`,

  // ---- Verdict
  verdictAria: "สรุปคำแนะนำสิทธิ",
  headlineCap: "แนะนำให้เลือก: สิทธิ 17–45 บาท",
  headlineFlat: "แนะนำให้เลือก: 40 บาทตลอดวัน",
  headlineKeep: "แนะนำ: ใช้สิทธิเดิมคุ้มกว่า",
  headlineNormal: "แนะนำ: จ่ายราคาปกติคุ้มกว่า",
  savings: (m: number, y: number) => `ประหยัดประมาณ ${formatThb(m)} บาท/เดือน (ปีละ ${formatThb(y)} บาท)`,
  noSavings: "เส้นทางนี้ยังไม่มีส่วนต่างที่ประหยัดได้",
  zoneTitle: "ดูบนแผนที่",
  zoneAll: "ทั้ง 8 สาย (17–45฿)",
  zoneFlat: "เฉพาะม่วง–แดง (40฿/วัน)",
  cashTitle: "จ่ายหน้าประตู vs เงินคืนเป๋าตัง",
  cashStep1: (n: number) => `1. แตะบัตรจ่ายเต็มหน้าประตูไปก่อน: เฉลี่ยเดือนละ ${formatThb(n)} บาท`,
  cashStep2: (n: number) => `2. แอปฯ เป๋าตังโอนส่วนต่างคืนให้ใน 3 วันทำการ: เดือนละ ${formatThb(n)} บาท`,
  cashStep3: (n: number) => `3. สรุปจ่ายจริงสุทธิ: เฉลี่ยเดือนละ ${formatThb(n)} บาท`,
  compareTitle: "เทียบราคา 3 แบบ",
  compareCaption: "เปรียบเทียบค่าเดินทางระหว่างราคาปกติ สิทธิ 17–45 บาท และ 40 บาทตลอดวัน",
  colMeasure: "รายการ",
  rowDaily: "เฉลี่ย/วัน",
  rowWeekly: "ต่อสัปดาห์",
  rowMonthly: "ต่อเดือน",
  rowYearly: "ต่อปี",
  rowSaving: "ประหยัด/ปี",
  schemeNormal: "ราคาปกติ",
  schemeCap: "สิทธิ 17–45 บาท",
  schemeFlat: "40 บาท/วัน",
  recommendedTag: "แนะนำ",
  notEligible: "ใช้ไม่ได้กับเส้นทางนี้",
  baht: "บาท",
  tripsSummaryTitle: "เดินทางอย่างไรบ้าง (ทีละช่วง)",
  tripsEmpty: "เลือกสถานีต้นทางและปลายทาง แล้วจะเห็นเส้นทางที่นี่",
  legText: (line: string, stops: number) => `${line} ${stops} สถานี`,
  transferText: (station: string, mins: number) => `เปลี่ยนสายที่ ${station} (เดินประมาณ ${mins} นาที)`,
  official17: "หนึ่งใน 17 จุดเชื่อมต่อที่กำหนด",
  notOfficial: "ไม่ใช่จุดเชื่อมต่อที่กำหนด — อาจต้องจ่ายค่าแรกเข้าซ้ำ",
  walkExit: "ต้องออกจากสถานีแล้วแตะใหม่",
  breakevenTitle: "จุดคุ้มค่า",
  switchNote: "1 บัตรประชาชนเลือกได้ 1 สิทธิ และเปลี่ยนสิทธิได้ 1 ครั้ง/ปี เช่น ย้ายบ้านหรือย้ายที่ทำงาน",
  checksTitle: "ข้อควรรู้สำหรับเส้นทางนี้",

  // ---- Checklist
  checklistAria: "เช็กลิสต์ก่อนลงทะเบียนเป๋าตัง",
  checklistTitle: "เตรียมตัวก่อนกดลงทะเบียน",
  checklistItems: [
    "มีบัตรเครดิต/เดบิต หรือบัตรแมงมุม/MRT แบบแตะจ่าย (มีรูปคลื่น) และผูกในเป๋าตังแล้ว",
    "จุดเปลี่ยนสายอยู่ใน 17 จุดเชื่อมต่อที่กำหนด (ระบบเช็กให้อัตโนมัติ!)",
    "แตะเปลี่ยนสายภายใน 30 นาที และเดินทางรวมไม่เกิน 3 ชั่วโมง",
    "เผื่อเงินในบัตรไว้จ่ายราคาเต็มหน้าประตูก่อน แล้วรอรับส่วนต่างคืนเข้าเป๋าตังภายใน 3 วันทำการ",
  ] as readonly string[],
  checklistCardNotReady: "บัตรที่เลือกไว้ตอนนี้ยังใช้สิทธิคืนเงินไม่ได้ — เปลี่ยนบัตรในช่องด้านบนก่อนนะ",

  // ---- FAQ
  faqAria: "กติกาและคำถามยอดฮิต",
  faqTitle: "กติกา 17–45 บาท vs 40 บาทตลอดวัน",
  faqClose: "ปิด",
  faq: [
    {
      q: "ต้องรีบกดลงทะเบียนวันแรก (15 ธ.ค. 2569) ไหม?",
      a: "ไม่จำเป็น ลงทะเบียนได้ตลอดปี — สำคัญที่เลือกสูตรให้ตรงเส้นทางประจำ",
    },
    {
      q: "บัตร Rabbit เดิมใช้ได้ไหม? ต้องใช้บัตรอะไร?",
      a: "ใช้ไม่ได้ ต้องใช้บัตรเครดิต/เดบิต หรือบัตรแมงมุม/MRT แบบแตะจ่าย (มีรูปคลื่น)",
    },
    {
      q: "ได้เงินคืนตอนไหน เข้าที่ไหน?",
      a: "จ่ายเต็มหน้าประตูก่อน แล้วรัฐโอนส่วนต่างคืนเข้าแอปฯ เป๋าตัง ภายใน 3 วันทำการ",
    },
    {
      q: "เปลี่ยนสายต้องเดินภายในกี่นาที?",
      a: "แตะเข้าระบบถัดไปภายใน 30 นาที ณ 17 จุดเชื่อมต่อที่กำหนด และเดินทางรวมไม่เกิน 3 ชั่วโมง",
    },
    {
      q: "เลือกผิดหรือย้ายบ้าน/ย้ายที่ทำงาน เปลี่ยนสิทธิได้ไหม?",
      a: "เปลี่ยนสลับสิทธิได้ 1 ครั้งในรอบ 1 ปี",
    },
    {
      q: "ผู้สูงอายุ 60+ / เด็ก / ผู้พิการ / นักเรียน ใช้สิทธิยังไง?",
      a: "ผู้สูงอายุลด 50% เด็กอายุไม่เกิน 7 ปีและผู้พิการขึ้นฟรี นักเรียนใช้เรต 30฿/วัน บนสายสีม่วง/แดงได้",
    },
  ] as readonly { q: string; a: string }[],
  fareTableTitle: "ค่าโดยสารปกติของแต่ละสาย",
  fareTableCaption: "ราคาปกติต่ำสุด–สูงสุดต่อเที่ยว แยกตามสาย",
  fareColLine: "สาย",
  fareColRange: "ราคาต่อเที่ยว",
  fareColNote: "หมายเหตุ",
  fareTableEmpty: "ตารางราคาจะแสดงที่นี่เมื่อระบบคำนวณพร้อมใช้งาน",
  sourceLink: "ที่มาของข้อมูล",
} as const;

type Widen<T> = T extends string
  ? string
  : T extends (...a: infer A) => string
    ? (...a: A) => string
    : T extends readonly (infer U)[]
      ? readonly Widen<U>[]
      : T extends object
        ? { [K in keyof T]: Widen<T[K]> }
        : T;

export type Strings = Widen<typeof th>;

const en: Strings = {
  presetsAria: "Popular presets",
  presetsTitle: "Pick the one closest to you (one tap)",
  countdownDays: (d) => `${d} days left until Pao Tang registration opens (Dec 15, 2026)`,
  countdownOpen: "Pao Tang registration is now open!",
  countdownTip:
    "No need to rush on day one — you can register any time this year. What matters is picking the option that fits your daily route.",

  plannerAria: "Trip planner",
  plannerTitle: "Your daily commute",
  origin: "From station",
  destination: "To station",
  swap: "Swap from / to",
  pickOnMap: "Pick on map",
  roundTrip: "Round trip",
  oneWay: "One way",
  tripKind: "Trip type",
  daysTitle: "Days per week",
  days5: "5 days (Mon–Fri)",
  days6: "6 days",
  days7: "7 days",
  daysCustom: "Other number of days (1–7)",
  passengerTitle: "Passenger type",
  cardTitle: "Card you tap to ride",
  cardWarning:
    "Old Rabbit cards and cash cannot get the Pao Tang refund. Use a credit/debit card or a Mangmoom/MRT contactless card.",
  advanced: "More options (optional)",
  addTrip: "+ Add another route (e.g. weekends)",
  duplicateTrip: "Duplicate this route",
  removeTrip: "Remove this route",
  tripsTitle: "Your routes",
  tripName: (n) => `Route ${n}`,
  breakOver30: "I run errands for more than 30 minutes while changing lines",
  routeChoiceTitle: "Choose how to travel",
  routeFastest: "Fastest",
  routeFewest: "Fewest changes",
  routeCheapest: "Lowest regular fare",
  routeMinutes: (m) => `${Math.round(m)} min`,
  routeBaht: (b) => `${formatThb(b)} THB`,

  verdictAria: "Recommendation",
  headlineCap: "We recommend: the 17–45 baht scheme",
  headlineFlat: "We recommend: 40 baht all day",
  headlineKeep: "We recommend: keep your current concession",
  headlineNormal: "We recommend: pay the regular fare",
  savings: (m, y) => `Save about ${formatThb(m)} THB/month (${formatThb(y)} THB/year)`,
  noSavings: "No savings found for this route yet",
  zoneTitle: "Show on map",
  zoneAll: "All 8 lines (17–45฿)",
  zoneFlat: "Purple & Red only (40฿/day)",
  cashTitle: "Pay at the gate vs. Pao Tang refund",
  cashStep1: (n) => `1. Tap and pay the full fare at the gate first: about ${formatThb(n)} THB/month`,
  cashStep2: (n) =>
    `2. The Pao Tang app sends the difference back within 3 business days: ${formatThb(n)} THB/month`,
  cashStep3: (n) => `3. Your real net cost: about ${formatThb(n)} THB/month`,
  compareTitle: "Compare the 3 options",
  compareCaption: "Travel cost: regular fare vs 17–45 baht scheme vs 40 baht per day",
  colMeasure: "Item",
  rowDaily: "Avg. per day",
  rowWeekly: "Per week",
  rowMonthly: "Per month",
  rowYearly: "Per year",
  rowSaving: "Saved per year",
  schemeNormal: "Regular fare",
  schemeCap: "17–45 baht scheme",
  schemeFlat: "40 baht/day",
  recommendedTag: "Best",
  notEligible: "Not usable for this route",
  baht: "THB",
  tripsSummaryTitle: "Your journey, step by step",
  tripsEmpty: "Pick your start and end stations to see the route here",
  legText: (line, stops) => `${line} · ${stops} stops`,
  transferText: (station, mins) => `Change lines at ${station} (about ${mins} min walk)`,
  official17: "One of the 17 official interchanges",
  notOfficial: "Not an official interchange — you may pay the entry fee again",
  walkExit: "You must exit the station and tap in again",
  breakevenTitle: "Break-even",
  switchNote:
    "One National ID gets one scheme, and you can switch once per year, e.g. if you move home or change jobs.",
  checksTitle: "Good to know for this route",

  checklistAria: "Pao Tang readiness checklist",
  checklistTitle: "Get ready before you register",
  checklistItems: [
    "I have a credit/debit card or a Mangmoom/MRT contactless card (with the wave symbol) linked in Pao Tang",
    "My transfer stations are among the 17 official interchanges (we check this for you!)",
    "I tap in for the next line within 30 minutes and the whole trip is under 3 hours",
    "I keep enough balance to pay the full fare at the gate, then wait for the refund in Pao Tang within 3 business days",
  ],
  checklistCardNotReady:
    "The card you picked can't get the refund yet — change it in the planner above first.",

  faqAria: "Rules and common questions",
  faqTitle: "Rules: 17–45 baht vs 40 baht per day",
  faqClose: "Close",
  faq: [
    {
      q: "Do I need to register on day one (Dec 15, 2026)?",
      a: "No. You can register any time this year — what matters is choosing the option that fits your daily route.",
    },
    {
      q: "Does my old Rabbit card work? Which card do I need?",
      a: "No. Use a credit/debit card or a Mangmoom/MRT contactless card (with the wave symbol).",
    },
    {
      q: "When and where do I get my money back?",
      a: "Pay the full fare at the gate first, then the government sends the difference to the Pao Tang app within 3 business days.",
    },
    {
      q: "How fast must I change lines?",
      a: "Tap into the next system within 30 minutes at one of the 17 official interchanges, and keep the whole trip under 3 hours.",
    },
    {
      q: "Can I switch if I chose wrong or moved home/work?",
      a: "Yes, you can switch once within one year.",
    },
    {
      q: "How do seniors 60+, children, disabled riders and students use it?",
      a: "Seniors get 50% off, children up to 7 and disabled riders ride free, and students get the 30 baht/day rate on Purple/Red.",
    },
  ],
  fareTableTitle: "Regular fares by line",
  fareTableCaption: "Lowest to highest regular fare per trip, by line",
  fareColLine: "Line",
  fareColRange: "Fare per trip",
  fareColNote: "Note",
  fareTableEmpty: "The fare table will appear here once the calculator is ready.",
  sourceLink: "Source of information",
};

const DICTS: Record<Locale, Strings> = { th, en };

export function getStrings(locale: Locale): Strings {
  return DICTS[locale];
}

// ---------------------------------------------------------------------------
// Label helpers (never expose codes / operator acronyms)
// ---------------------------------------------------------------------------

export const PASSENGER_TYPES: readonly PassengerType[] = [
  "general",
  "student",
  "senior",
  "child_under_7",
  "disabled",
];

export const CARD_TYPES: readonly CardType[] = [
  "emv_credit_debit",
  "mangmoom_emv",
  "mrt_emv",
  "rabbit_legacy",
  "cash_token",
];

const PASSENGER_LABEL: Record<PassengerType, [string, string]> = {
  general: ["คนทั่วไป", "General"],
  student: ["นักเรียน / นักศึกษา", "Student"],
  senior: ["ผู้สูงอายุ 60 ปี+ / ทหารผ่านศึก", "Senior 60+ / Veteran"],
  child_under_7: ["เด็กอายุไม่เกิน 7 ปี", "Child up to 7"],
  disabled: ["ผู้พิการ", "Disabled"],
};

const PASSENGER_PILL: Record<PassengerType, [string, string]> = {
  general: ["คนทั่วไป", "General"],
  student: ["นักเรียน/นักศึกษา", "Student"],
  senior: ["ผู้สูงอายุ 60+", "Senior 60+"],
  child_under_7: ["เด็ก ≤7 ปี", "Child ≤7"],
  disabled: ["ผู้พิการ", "Disabled"],
};

const PASSENGER_BADGE: Record<PassengerType, [string, string]> = {
  general: ["", ""],
  student: ["30฿/วัน", "30฿/day"],
  senior: ["ลด 50%", "50% off"],
  child_under_7: ["ฟรี", "Free"],
  disabled: ["ฟรี", "Free"],
};

const CARD_LABEL: Record<CardType, [string, string]> = {
  emv_credit_debit: [
    "บัตรเครดิต/เดบิต แบบแตะจ่าย (มีรูปคลื่น)",
    "Credit/debit card, contactless (wave symbol)",
  ],
  mangmoom_emv: ["บัตรแมงมุม EMV (แตะจ่าย)", "Mangmoom EMV card (contactless)"],
  mrt_emv: ["บัตร MRT แตะจ่าย (EMV)", "MRT contactless card (EMV)"],
  rabbit_legacy: ["บัตร Rabbit รุ่นเดิม (ยังใช้ไม่ได้)", "Old Rabbit card (not eligible)"],
  cash_token: ["เงินสด / เหรียญโดยสาร (ใช้ไม่ได้)", "Cash / token (not eligible)"],
};

const SCHEME_LABEL: Record<SchemeId, [string, string]> = {
  normal: ["ราคาปกติ (ไม่ใช้สิทธิ)", "Regular fare (no scheme)"],
  cap_17_45: ["สิทธิ 17–45 บาท (ใช้ได้ 8 สาย)", "17–45 baht scheme (8 lines)"],
  flat_40_day: ["เหมาจ่าย 40 บาทตลอดวัน (ม่วง/แดง)", "40 baht all day (Purple/Red)"],
};

const pick = (pair: [string, string], locale: Locale) => (locale === "th" ? pair[0] : pair[1]);

export const passengerLabel = (p: PassengerType, l: Locale) => pick(PASSENGER_LABEL[p], l);
export const passengerPill = (p: PassengerType, l: Locale) => pick(PASSENGER_PILL[p], l);
export const passengerBadge = (p: PassengerType, l: Locale) => pick(PASSENGER_BADGE[p], l);
export const cardLabel = (c: CardType, l: Locale) => pick(CARD_LABEL[c], l);
export const schemeLabel = (s: SchemeId, l: Locale) => pick(SCHEME_LABEL[s], l);

export function isCardEligible(card: CardType): boolean {
  return card !== "rabbit_legacy" && card !== "cash_token";
}

export function routeStrategyLabel(
  strategy: "fastest" | "fewest_transfers" | "lowest_normal_fare",
  locale: Locale,
): string {
  const s = getStrings(locale);
  return strategy === "fastest"
    ? s.routeFastest
    : strategy === "fewest_transfers"
      ? s.routeFewest
      : s.routeCheapest;
}

export function ruleCheckTitle(item: RuleCheckItem, locale: Locale): string {
  return locale === "th" ? item.titleTh : item.titleEn;
}

export function tripDisplayName(b: Pick<TripComparisonBreakdown, "label">, index: number, locale: Locale) {
  return b.label || getStrings(locale).tripName(index + 1);
}
