/**
 * Everyday Thai / plain English copy for rule checks and fare summaries.
 * No operator codes and no jargon: cards are "บัตรแตะจ่าย", refunds go to "เป๋าตัง".
 */

import type {
  CardType,
  OperatorId,
  PassengerType,
  RuleCheckCode,
  RuleCheckItem,
  SchemeId,
} from "../contracts/types";

export const baht = (n: number): string => Math.round(n).toLocaleString("en-US");

export const SCHEME_NAMES: Record<SchemeId, { th: string; en: string }> = {
  normal: { th: "อัตราปกติ (ไม่ใช้สิทธิ)", en: "Normal Fare" },
  cap_17_45: { th: "สิทธิ 17–45 บาท (8 สาย)", en: "17–45 THB Cap (8 Lines)" },
  flat_40_day: { th: "เหมาจ่าย 40 บาท/วัน (ม่วง/แดง)", en: "40 THB/Day (Purple/Red)" },
};

export const OPERATOR_NAMES: Record<
  OperatorId,
  { th: string; en: string; linesTh: string; noteTh: string; noteEn: string }
> = {
  BTSC: {
    th: "BTS สายสีเขียว", en: "BTS Green Line", linesTh: "สายสุขุมวิท และสายสีลม",
    noteTh: "ช่วงในเมืองคิดตามจำนวนสถานี ส่วนต่อขยายคิดเพิ่มสถานีละ 3 บาท นั่งจากชานเมืองเข้าใจกลางเมืองสูงสุด 65 บาท",
    noteEn: "Core stations priced by stops; extensions add 3 THB per stop. Suburb-to-centre rides cap at 65 THB.",
  },
  BTSC_GOLD: {
    th: "สายสีทอง", en: "Gold Line", linesTh: "กรุงธนบุรี – คลองสาน",
    noteTh: "ราคาเดียว 16 บาทต่อเที่ยว ผ่านประตูแยกจาก BTS สายสีเขียว",
    noteEn: "Flat 16 THB per ride, separate gate from the BTS Green Line.",
  },
  BEM: {
    th: "MRT สายสีน้ำเงินและสายสีม่วง", en: "MRT Blue & Purple Lines", linesTh: "สายสีน้ำเงิน และสายสีม่วง",
    noteTh: "ต่อสายสีม่วง–สายสีน้ำเงินที่เตาปูนโดยไม่ต้องออกจากสถานี ค่าแรกเข้าจะไม่ถูกคิดซ้ำ สูงสุด 71 บาท",
    noteEn: "Switching Purple ↔ Blue at Tao Poon inside the gates does not charge the entry fee twice (max 71 THB).",
  },
  EBM: {
    th: "MRT สายสีเหลือง", en: "MRT Yellow Line", linesTh: "ลาดพร้าว – สำโรง",
    noteTh: "เริ่ม 15 บาท เพิ่มสถานีละ 3 บาท สูงสุด 45 บาท",
    noteEn: "Starts at 15 THB, +3 THB per stop, max 45 THB.",
  },
  NBM: {
    th: "MRT สายสีชมพู", en: "MRT Pink Line", linesTh: "แคราย – มีนบุรี และเมืองทองธานี",
    noteTh: "เริ่ม 15 บาท เพิ่มสถานีละ 3 บาท สูงสุด 45 บาท",
    noteEn: "Starts at 15 THB, +3 THB per stop, max 45 THB.",
  },
  SRTET: {
    th: "สายสีแดง", en: "SRT Red Lines", linesTh: "สายสีแดงเข้ม และสายสีแดงอ่อน",
    noteTh: "คิดตามจำนวนสถานี ตั้งแต่ 12 ถึง 42 บาท",
    noteEn: "Priced by stops, 12–42 THB.",
  },
  AERA1: {
    th: "แอร์พอร์ต เรล ลิงก์", en: "Airport Rail Link", linesTh: "พญาไท – สุวรรณภูมิ",
    noteTh: "เริ่ม 15 บาท เพิ่มสถานีละ 5 บาท สูงสุด 45 บาท",
    noteEn: "Starts at 15 THB, +5 THB per stop, max 45 THB.",
  },
};

export const isEmvCard = (c: CardType): boolean =>
  c === "emv_credit_debit" || c === "mangmoom_emv" || c === "mrt_emv";

type Spec = Omit<RuleCheckItem, "code">;
const make = (code: RuleCheckCode, s: Spec): RuleCheckItem => ({ code, ...s });

export const checks = {
  emvOk: () => make("EMV_REQUIRED", {
    severity: "info",
    titleTh: "ใช้บัตรแตะจ่ายเข้า-ออกสถานี",
    titleEn: "Tap in and out with your contactless card",
    detailTh: "ใช้บัตรเครดิต/เดบิตแบบแตะจ่าย (มีรูปคลื่น) หรือบัตรแมงมุม/MRT แบบแตะจ่าย แตะเข้า-ออกตามปกติทุกเที่ยว",
    detailEn: "Use a contactless credit/debit card (wave symbol), Mangmoom or MRT contactless card, and tap in and out as usual.",
  }),
  cashNotEligible: () => make("EMV_REQUIRED", {
    severity: "blocker",
    titleTh: "เงินสด/เหรียญโดยสาร ยังใช้รับสิทธิไม่ได้",
    titleEn: "Cash or tokens can't get the benefit",
    detailTh: "ต้องเปลี่ยนมาจ่ายด้วยบัตรเครดิต/เดบิตแบบแตะจ่าย (มีรูปคลื่น) หรือบัตรแมงมุม/MRT แตะจ่าย ถึงจะได้รับสิทธิ",
    detailEn: "Switch to a contactless credit/debit card or a Mangmoom/MRT contactless card to receive the benefit.",
  }),
  rabbit: () => make("RABBIT_NOT_ELIGIBLE", {
    severity: "blocker",
    titleTh: "บัตรแรบบิทรุ่นเดิมยังใช้รับสิทธิไม่ได้",
    titleEn: "The older Rabbit card can't get the benefit",
    detailTh: "สิทธิปี 2570 รองรับเฉพาะบัตรแตะจ่าย ลองเปลี่ยนเป็นบัตรเครดิต/เดบิตแบบแตะจ่าย (มีรูปคลื่น) หรือบัตรแมงมุม/MRT แตะจ่าย",
    detailEn: "The 2027 benefit only works with contactless cards. Switch to a contactless credit/debit card or a Mangmoom/MRT contactless card.",
  }),
  cashback: () => make("CASHBACK_T_PLUS_3", {
    severity: "info",
    titleTh: "จ่ายเต็มก่อน แล้วรับเงินส่วนต่างคืน",
    titleEn: "Pay full fare first, get the difference back",
    detailTh: "ระบบจะโอนเงินส่วนต่างคืนเข้าแอปฯ เป๋าตังภายใน 3 วันทำการ — อย่าลืมลงทะเบียนเลือกสิทธิในแอปฯ เป๋าตังก่อนใช้งาน",
    detailEn: "The difference is refunded to your Pao Tang app within 3 business days. Register your choice in the app first.",
  }),
  oneSwitch: () => make("ONE_SWITCH_PER_YEAR", {
    severity: "info",
    titleTh: "1 คน 1 สิทธิ เปลี่ยนได้ปีละ 1 ครั้ง",
    titleEn: "One benefit per person, one switch per year",
    detailTh: "เลือกได้ 1 สิทธิต่อบัตรประชาชน และเปลี่ยนสิทธิได้ 1 ครั้งต่อปี เช่น เมื่อย้ายบ้านหรือเปลี่ยนที่ทำงาน",
    detailEn: "Pick one benefit per ID card; you can switch once a year, for example after moving home or changing jobs.",
  }),
  purpleRedOnly: () => make("PURPLE_RED_ONLY", {
    severity: "info",
    titleTh: "เหมาจ่ายใช้ได้เฉพาะสายสีม่วงและสายสีแดง",
    titleEn: "Daily flat fare covers Purple and Red only",
    detailTh: "ขึ้นสายสีม่วงและสายสีแดงกี่เที่ยวก็ได้ในวันเดียว จ่ายรวมไม่เกินวันละ 40 บาท (นักเรียน/นักศึกษา 30 บาท)",
    detailEn: "Ride Purple and Red as often as you like in a day for at most 40 THB (30 THB for students).",
  }),
  outsideFullPrice: () => make("OUTSIDE_PURPLE_RED_FULL_PRICE", {
    severity: "warn",
    titleTh: "ต่อสายอื่นต้องจ่ายเต็มราคา",
    titleEn: "Other lines are full price",
    detailTh: "ช่วงที่ไปสายอื่นนอกจากสีม่วงและสีแดง (เช่น BTS สายสีเขียว MRT สายสีน้ำเงิน) จ่ายตามราคาปกติ และไม่ได้ลดค่าแรกเข้าซ้ำ",
    detailEn: "Rides on other lines (BTS Green, MRT Blue, …) are charged at normal fare with no transfer discount.",
  }),
  official17: () => make("OFFICIAL_17_INTERCHANGE", {
    severity: "info",
    titleTh: "ต่อสายที่สถานีเชื่อมต่อได้ ไม่เสียค่าแรกเข้าซ้ำ",
    titleEn: "Official interchange: no second entry fee",
    detailTh: "เส้นทางนี้ต่อสายที่สถานีเชื่อมต่อตามที่กำหนด หากต่อสายภายใน 30 นาที ค่าแรกเข้าของสายถัดไปจะไม่ถูกคิดซ้ำ",
    detailEn: "This trip changes lines at an official interchange. Change within 30 minutes and the second entry fee is waived.",
  }),
  nonOfficial: () => make("NON_OFFICIAL_TRANSFER", {
    severity: "warn",
    titleTh: "จุดต่อสายนี้ไม่อยู่ในรายการสถานีเชื่อมต่อ",
    titleEn: "This change isn't an official interchange",
    detailTh: "ต้องออกจากสถานีเพื่อต่อสายนี้ จึงนับเป็นคนละเที่ยว แต่ละเที่ยวคิดเพดาน 45 บาทแยกกัน",
    detailEn: "You must exit to make this change, so each part is a separate trip with its own 45 THB cap.",
  }),
  time30: () => make("TIME_30MIN", {
    severity: "warn",
    titleTh: "พักนานเกิน 30 นาที ถือเป็นคนละเที่ยว",
    titleEn: "Break over 30 minutes counts as a new trip",
    detailTh: "เมื่อต่อสายช้าเกิน 30 นาที ค่าแรกเข้าของสายถัดไปจะถูกคิดใหม่ และเพดาน 45 บาทแยกกันแต่ละเที่ยว",
    detailEn: "If you take longer than 30 minutes to change lines, the next entry fee is charged again and each part has its own 45 THB cap.",
  }),
  time3h: () => make("TIME_3HR", {
    severity: "warn",
    titleTh: "เดินทางนานเกิน 3 ชั่วโมง",
    titleEn: "Trip longer than 3 hours",
    detailTh: "สิทธิ 17–45 บาทใช้ได้กับเที่ยวที่ใช้เวลาไม่เกิน 3 ชั่วโมง เที่ยวนี้จึงคิดตามราคาปกติ",
    detailEn: "The 17–45 THB benefit applies to trips up to 3 hours, so this trip is charged at normal fare.",
  }),
  sameOd: () => make("SAME_ORIGIN_DESTINATION", {
    severity: "info",
    titleTh: "สถานีต้นทางและปลายทางเป็นที่เดียวกัน",
    titleEn: "Origin and destination are the same",
    detailTh: "เลือกสถานีปลายทางที่ต่างจากต้นทาง เพื่อให้คำนวณค่าโดยสารได้",
    detailEn: "Pick a different destination so we can work out the fare.",
  }),
};

export function concessionCheck(p: PassengerType): RuleCheckItem | null {
  switch (p) {
    case "child_under_7":
    case "disabled":
      return make("SPECIAL_CONCESSION", {
        severity: "info",
        titleTh: "นั่งฟรี ไม่ต้องจ่ายค่าโดยสาร",
        titleEn: "Rides are free",
        detailTh: p === "child_under_7"
          ? "เด็กอายุไม่เกิน 7 ปีโดยสารฟรีทุกสาย จึงไม่ต้องเลือกสิทธิเพิ่ม"
          : "ผู้พิการโดยสารฟรีตามสิทธิของผู้ให้บริการ จึงไม่ต้องเลือกสิทธิเพิ่ม",
        detailEn: "Free on every line, so there is no need to pick a benefit.",
      });
    case "senior":
      return make("SPECIAL_CONCESSION", {
        severity: "info",
        titleTh: "ผู้สูงอายุ 60 ปีขึ้นไป ลดครึ่งราคา",
        titleEn: "Seniors 60+ get half price",
        detailTh: "ส่วนลดครึ่งราคาของผู้สูงอายุมักถูกกว่าหรือเท่ากับสิทธิ 17–45 บาทและเหมาจ่าย 40 บาทอยู่แล้ว ยกเว้นเดินทางข้ามหลายสายไกลๆ",
        detailEn: "The 50% senior discount is often as cheap as or cheaper than the 17–45 THB and 40 THB/day benefits unless you cross many lines.",
      });
    case "student":
      return make("SPECIAL_CONCESSION", {
        severity: "info",
        titleTh: "นักเรียน/นักศึกษา ใช้ส่วนลดของแต่ละสายได้",
        titleEn: "Student discounts still apply",
        detailTh: "ส่วนลด BTS สายสีเขียว ประมาณ 30% และ MRT สายสีน้ำเงิน ประมาณ 10% ยังได้ตามเดิม และเหมาจ่ายสายสีม่วง/สายสีแดงเหลือวันละ 30 บาท",
        detailEn: "Student discounts (about 30% BTS Green, 10% MRT Blue) still apply, and the Purple/Red daily fare is 30 THB.",
      });
    default:
      return null;
  }
}

export function cardChecks(card: CardType): RuleCheckItem[] {
  if (card === "rabbit_legacy") return [checks.rabbit()];
  if (card === "cash_token") return [checks.cashNotEligible()];
  return [checks.emvOk(), checks.cashback()];
}
