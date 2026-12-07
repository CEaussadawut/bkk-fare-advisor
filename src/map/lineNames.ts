import type { LineId, LineInfo, Locale } from "../contracts/types";

/** Everyday names riders see on station walls — never operator codes. */
const NAMES: Record<LineId, { th: string; en: string }> = {
  SUKHUMVIT: { th: "BTS สายสีเขียว", en: "BTS Green Line" },
  SILOM: { th: "BTS สายสีเขียว (สีลม)", en: "BTS Green Line (Silom)" },
  GOLD: { th: "สายสีทอง", en: "Gold Line" },
  BLUE: { th: "MRT สายสีน้ำเงิน", en: "MRT Blue Line" },
  PURPLE: { th: "สายสีม่วง", en: "Purple Line" },
  YELLOW: { th: "สายสีเหลือง", en: "Yellow Line" },
  PINK: { th: "สายสีชมพู", en: "Pink Line" },
  PINK_MT: { th: "สายสีชมพู", en: "Pink Line" },
  DARKRED: { th: "สายสีแดง", en: "Red Line" },
  LIGHTRED: { th: "สายสีแดง", en: "Red Line" },
  ARL: { th: "แอร์พอร์ต เรล ลิงก์", en: "Airport Rail Link" },
};

export function friendlyLineName(id: LineId, locale: Locale): string {
  return NAMES[id][locale === "th" ? "th" : "en"];
}

/** Unique friendly names for a list of lines (e.g. Pink + Pink extension → one). */
export function friendlyLineNames(ids: LineId[], locale: Locale): string[] {
  return [...new Set(ids.map((id) => friendlyLineName(id, locale)))];
}

export function lineColor(lines: LineInfo[], id: LineId): string {
  return lines.find((l) => l.id === id)?.colorHex ?? "#64748b";
}
