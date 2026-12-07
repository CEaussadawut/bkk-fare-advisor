/**
 * FROZEN CONTRACT — DO NOT EDIT DURING WAVE 1.
 * Policy constants, BTS core boundary IDs, 8-color line metadata, and authentic Thai presets.
 */

import type { ColorGroup, CommuterProfile, PresetProfile } from "./types";

export const POLICY_2570 = {
  registrationOpenDate: "2026-12-15",
  effectiveStartDate: "2027-01-01",
  effectiveEndDate: "2027-12-31",
  registrationOpenLabelTh: "15 ธ.ค. 2569",
  registrationOpenLabelEn: "Dec 15, 2026",
  effectivePeriodLabelTh: "1 ม.ค. – 31 ธ.ค. 2570",
  effectivePeriodLabelEn: "Jan 1 – Dec 31, 2027",
  cap17To45MinThb: 17,
  cap17To45MaxThb: 45,
  flatDayGeneralThb: 40,
  flatDayStudentThb: 30,
  transferWindowMin: 30,
  maxTripDurationMin: 180,
  cashbackBusinessDays: 3,
  switchesPerYear: 1,
  officialInterchangeCount: 17,
  participatingColorGroups: 8,
  weeksPerMonth: 4.33,
  weeksPerYear: 52,
  sourceUrl: "https://www.thairath.co.th/money/experts_pool/columnist/2975050",
  sourceLabelTh: "Thairath Money / กระทรวงคมนาคม",
  sourceLabelEn: "Thairath Money / Ministry of Transport",
} as const;

/**
 * BTS Green Line core concession stations (Saphan Taksin S6 .. National Stadium W1, Siam CEN, Mo Chit N8 .. On Nut E9).
 * Stations outside this set on SUKHUMVIT/SILOM are BMA extension stations (N9..N24, E10..E23, S7..S12).
 */
export const BTS_CORE_STATIONS: ReadonlySet<string> = new Set([
  "N8", "N7", "N6", "N5", "N4", "N3", "N2", "N1",
  "CEN",
  "E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8", "E9",
  "W1",
  "S1", "S2", "S3", "S4", "S5", "S6",
]);

export const COLOR_GROUP_META: Record<
  ColorGroup,
  { nameTh: string; nameEn: string; hex: string; inFlat40Zone: boolean }
> = {
  green: { nameTh: "สายสีเขียว (BTS)", nameEn: "BTS Green", hex: "#00854A", inFlat40Zone: false },
  gold: { nameTh: "สายสีทอง", nameEn: "Gold Line", hex: "#C1A15A", inFlat40Zone: false },
  blue: { nameTh: "สายสีน้ำเงิน (MRT)", nameEn: "MRT Blue", hex: "#1E4E9C", inFlat40Zone: false },
  purple: { nameTh: "สายสีม่วง (MRT)", nameEn: "MRT Purple", hex: "#7B3F99", inFlat40Zone: true },
  yellow: { nameTh: "สายสีเหลือง", nameEn: "MRT Yellow", hex: "#D4A400", inFlat40Zone: false },
  pink: { nameTh: "สายสีชมพู", nameEn: "MRT Pink", hex: "#E6398A", inFlat40Zone: false },
  red: { nameTh: "สายสีแดง (SRT)", nameEn: "SRT Red", hex: "#A3132B", inFlat40Zone: true },
  arl: { nameTh: "แอร์พอร์ต เรล ลิงก์", nameEn: "Airport Rail Link", hex: "#D1232A", inFlat40Zone: false },
};

export const PRESET_PROFILES: PresetProfile[] = [
  {
    id: "nonthaburi-purple",
    nameTh: "ชาวนนท์ — สีม่วงล้วน",
    nameEn: "Nonthaburi — Purple Only",
    subtitleTh: "ตลาดบางใหญ่ ↔ เตาปูน ไป-กลับ 5 วัน/สัปดาห์",
    subtitleEn: "Talad Bang Yai ↔ Tao Poon round trip, 5d/wk",
    expectedBestHint: "flat_40_day",
    profile: {
      passengerType: "general",
      cardType: "emv_credit_debit",
      trips: [
        {
          id: "trip-purple",
          label: "ไปทำงานสายสีม่วง",
          originId: "PP02",
          destinationId: "PP16",
          roundTrip: true,
          daysPerWeek: 5,
        },
      ],
    },
  },
  {
    id: "rangsit-red-only",
    nameTh: "ชาวรังสิต — สายสีแดงล้วน",
    nameEn: "Rangsit — Red Line Only",
    subtitleTh: "รังสิต ↔ กรุงเทพอภิวัฒน์ ไป-กลับ 5 วัน/สัปดาห์",
    subtitleEn: "Rangsit ↔ Krung Thep Aphiwat round trip, 5d/wk",
    expectedBestHint: "flat_40_day",
    profile: {
      passengerType: "general",
      cardType: "emv_credit_debit",
      trips: [
        {
          id: "trip-red",
          label: "เข้าเมืองสายสีแดง",
          originId: "RN10",
          destinationId: "RN01",
          roundTrip: true,
          daysPerWeek: 5,
        },
      ],
    },
  },
  {
    id: "suburb-bts-office",
    nameTh: "ชานเมือง BTS ยิงยาวเข้าอโศก",
    nameEn: "Suburb BTS Long Ride",
    subtitleTh: "คูคต ↔ อโศก ไป-กลับ 5 วัน/สัปดาห์",
    subtitleEn: "Khu Khot ↔ Asok round trip, 5d/wk",
    expectedBestHint: "cap_17_45",
    profile: {
      passengerType: "general",
      cardType: "emv_credit_debit",
      trips: [
        {
          id: "trip-bts",
          label: "BTS คูคต - อโศก",
          originId: "N24",
          destinationId: "E4",
          roundTrip: true,
          daysPerWeek: 5,
        },
      ],
    },
  },
  {
    id: "minburi-multi-line",
    nameTh: "มีนบุรี ข้ามหลายสายเข้าเมือง",
    nameEn: "Min Buri Multi-Line",
    subtitleTh: "มีนบุรี (ชมพู) ↔ อโศก (เขียว/น้ำเงิน) 5 วัน/สัปดาห์",
    subtitleEn: "Min Buri (Pink) ↔ Asok round trip, 5d/wk",
    expectedBestHint: "cap_17_45",
    profile: {
      passengerType: "general",
      cardType: "emv_credit_debit",
      trips: [
        {
          id: "trip-multi",
          label: "มีนบุรี - อโศก",
          originId: "PK30",
          destinationId: "E4",
          roundTrip: true,
          daysPerWeek: 5,
        },
      ],
    },
  },
  {
    id: "mixed-purple-blue",
    nameTh: "บางใหญ่ ต่อสายสีน้ำเงินเข้าสุขุมวิท",
    nameEn: "Bang Yai + Blue Line",
    subtitleTh: "ตลาดบางใหญ่ (ม่วง) ↔ สุขุมวิท (น้ำเงิน) 5 วัน/สัปดาห์",
    subtitleEn: "Talad Bang Yai ↔ Sukhumvit round trip, 5d/wk",
    expectedBestHint: "cap_17_45",
    profile: {
      passengerType: "general",
      cardType: "emv_credit_debit",
      trips: [
        {
          id: "trip-mixed",
          label: "บางใหญ่ - สุขุมวิท",
          originId: "PP02",
          destinationId: "BL22",
          roundTrip: true,
          daysPerWeek: 5,
        },
      ],
    },
  },
];

export const DEFAULT_PROFILE: CommuterProfile = structuredClone(PRESET_PROFILES[4].profile);
