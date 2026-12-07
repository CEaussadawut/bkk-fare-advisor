import type { Locale, NetworkData, SchemeId, StationInfo } from "../contracts/types";

export function findStation(network: NetworkData, id: string): StationInfo | undefined {
  return network.stations.find((s) => s.id === id);
}

export function stationName(network: NetworkData, id: string, locale: Locale): string {
  const s = findStation(network, id);
  if (!s) return id;
  return locale === "th" ? s.nameTh : s.nameEn;
}

export function schemeName(scheme: SchemeId, locale: Locale): string {
  if (locale === "th") {
    return scheme === "cap_17_45"
      ? "17–45 บาท 8 สาย"
      : scheme === "flat_40_day"
        ? "40 บาทตลอดวัน ม่วง/แดง"
        : "อัตราปกติ";
  }
  return scheme === "cap_17_45"
    ? "17–45 THB (8 lines)"
    : scheme === "flat_40_day"
      ? "40 THB/day (Purple/Red)"
      : "Normal fare";
}

export function formatThb(n: number, locale: Locale): string {
  const v = Math.round(n).toLocaleString(locale === "th" ? "th-TH" : "en-US");
  return locale === "th" ? v + " บาท" : v + " THB";
}

/** Distinct line colours used by a station's lines (for dots on the card). */
export function stationLineColors(network: NetworkData, id: string): string[] {
  const s = findStation(network, id);
  if (!s) return [];
  const colors = network.lines.filter((l) => s.lines.includes(l.id)).map((l) => l.colorHex);
  return [...new Set(colors)];
}

export function passengerLabel(type: string, locale: Locale): string {
  const th: Record<string, string> = {
    general: "บุคคลทั่วไป",
    student: "นักเรียน/นักศึกษา",
    senior: "ผู้สูงอายุ 60+",
    child_under_7: "เด็กไม่เกิน 7 ปี",
    disabled: "ผู้พิการ",
  };
  const en: Record<string, string> = {
    general: "General",
    student: "Student",
    senior: "Senior 60+",
    child_under_7: "Child under 7",
    disabled: "Person with disability",
  };
  return (locale === "th" ? th : en)[type] ?? type;
}
