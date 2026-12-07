import type { StationInfo } from "../contracts/types";

/** Popular stations shown as quick-pick chips when the search box is empty. */
export const POPULAR_STATION_IDS = [
  "CEN",
  "E4",
  "N8",
  "BL14",
  "PP02",
  "PP16",
  "RN10",
  "RN01",
  "PK30",
  "YL23",
  "A1",
] as const;

export function popularStations(stations: StationInfo[]): StationInfo[] {
  const byId = new Map(stations.map((s) => [s.id, s]));
  return POPULAR_STATION_IDS.map((id) => byId.get(id)).filter(
    (s): s is StationInfo => s !== undefined,
  );
}

function norm(v: string): string {
  return v.trim().toLowerCase();
}

export interface LandmarkAlias {
  /** Friendly landmark name shown as a hint ("ใกล้ …"). */
  nameTh: string;
  nameEn: string;
  /** Everything people actually type for this place. */
  keys: string[];
  /** Nearest stations, best first. */
  stationIds: string[];
}

/** Everyday Bangkok landmarks → the stations people really mean. */
export const LANDMARK_ALIASES: readonly LandmarkAlias[] = [
  {
    nameTh: "สยามพารากอน",
    nameEn: "Siam Paragon",
    keys: ["สยามพารากอน", "พารากอน", "paragon", "siam paragon"],
    stationIds: ["CEN", "E1"],
  },
  {
    nameTh: "เซ็นทรัลเวิลด์",
    nameEn: "centralwOrld",
    keys: ["เซ็นทรัลเวิลด์", "เซ็นทรัลเวิร์ล", "centralworld", "central world"],
    stationIds: ["CEN", "E1"],
  },
  {
    nameTh: "เซ็นทรัลลาดพร้าว",
    nameEn: "Central Ladprao",
    keys: ["เซ็นทรัลลาดพร้าว", "central ladprao", "central lat phrao"],
    stationIds: ["N9", "BL14"],
  },
  {
    nameTh: "ไอคอนสยาม",
    nameEn: "ICONSIAM",
    keys: ["ไอคอนสยาม", "iconsiam", "icon siam"],
    stationIds: ["G2"],
  },
  {
    nameTh: "สนามบินดอนเมือง",
    nameEn: "Don Mueang Airport",
    keys: ["สนามบินดอนเมือง", "ดอนเมือง", "don mueang airport", "dmk"],
    stationIds: ["RN08"],
  },
  {
    nameTh: "สนามบินสุวรรณภูมิ",
    nameEn: "Suvarnabhumi Airport",
    keys: ["สนามบินสุวรรณภูมิ", "สุวรรณภูมิ", "suvarnabhumi airport", "bkk airport"],
    stationIds: ["A1"],
  },
  {
    nameTh: "ม.เกษตรศาสตร์",
    nameEn: "Kasetsart University",
    keys: ["ม.เกษตร", "มอเกษตร", "เกษตรศาสตร์", "เกษตร", "kasetsart"],
    stationIds: ["N13"],
  },
  {
    nameTh: "จุฬาฯ",
    nameEn: "Chulalongkorn University",
    keys: ["จุฬา", "จุฬาฯ", "จุฬาลงกรณ์", "สามย่าน", "chula", "chulalongkorn"],
    stationIds: ["BL27", "CEN"],
  },
  {
    nameTh: "สวนจตุจักร / ตลาดนัดจตุจักร",
    nameEn: "Chatuchak Park & Market",
    keys: ["จตุจักร", "สวนจตุจักร", "ตลาดนัดจตุจักร", "เจเจ", "chatuchak", "jj market"],
    stationIds: ["BL13", "N8"],
  },
  {
    nameTh: "อิมแพ็ค เมืองทองธานี",
    nameEn: "IMPACT Muang Thong Thani",
    keys: ["อิมแพ็ค", "อิมแพค", "เมืองทอง", "เมืองทองธานี", "impact", "muang thong"],
    stationIds: ["MT02", "PK10"],
  },
  {
    nameTh: "เทอร์มินอล 21",
    nameEn: "Terminal 21",
    keys: ["เทอร์มินอล 21", "เทอร์มินอล", "terminal 21", "terminal21"],
    stationIds: ["E4", "BL22"],
  },
  {
    nameTh: "เซ็นทรัลเวสต์เกต",
    nameEn: "Central WestGate",
    keys: ["เซ็นทรัลเวสต์เกต", "เวสต์เกต", "เวสเกต", "westgate", "central westgate"],
    stationIds: ["PP02"],
  },
  {
    nameTh: "สถานีกลางบางซื่อ",
    nameEn: "Bang Sue Grand Station",
    keys: ["บางซื่อ", "สถานีกลาง", "สถานีกลางบางซื่อ", "bang sue grand", "krung thep aphiwat"],
    stationIds: ["BL11", "RN01"],
  },
];

/** Alias matching ignores spaces, dots and dashes ("ม. เกษตร" = "มเกษตร"). */
function squash(v: string): string {
  return v.toLowerCase().replace(/[\s.\-–_]+/g, "");
}

const ALIAS_KEYS = new Map(LANDMARK_ALIASES.map((a) => [a, a.keys.map(squash)]));

/** Matching landmarks for a query: stationId → { score, landmark } (best per station). */
function aliasMatches(query: string): Map<string, { score: number; alias: LandmarkAlias }> {
  const q = squash(query);
  const out = new Map<string, { score: number; alias: LandmarkAlias }>();
  if (q.length < 2) return out;
  for (const alias of LANDMARK_ALIASES) {
    const hit = scoreOne(alias, q);
    if (hit === Infinity) continue;
    alias.stationIds.forEach((id, i) => {
      const sc = hit + i * 0.01;
      const prev = out.get(id);
      if (!prev || sc < prev.score) out.set(id, { score: sc, alias });
    });
  }
  return out;
}

function scoreOne(alias: LandmarkAlias, q: string): number {
  let sc = Infinity;
  for (const k of ALIAS_KEYS.get(alias) ?? []) {
    if (k === q) sc = Math.min(sc, 0.5);
    else if (k.startsWith(q)) sc = Math.min(sc, 2.5);
    else if (q.length >= 3 && k.includes(q)) sc = Math.min(sc, 3.5);
  }
  return sc;
}

/**
 * The landmark (if any) that made `stationId` show up for `query`, so the
 * picker can say "ใกล้ ไอคอนสยาม". Returns null when the station matched by
 * its own name or not at all.
 */
export function landmarkHint(
  stationId: string,
  query: string,
  locale: "th" | "en" = "th",
): string | null {
  const m = aliasMatches(query).get(stationId);
  if (!m) return null;
  return locale === "th" ? m.alias.nameTh : m.alias.nameEn;
}

/** Lower is better; Infinity = no match. */
function score(s: StationInfo, q: string): number {
  const id = s.id.toLowerCase();
  const th = s.nameTh.toLowerCase();
  const en = s.nameEn.toLowerCase();
  if (id === q) return 0;
  if (id.startsWith(q)) return 1;
  if (th.startsWith(q) || en.startsWith(q)) return 2;
  if (th.includes(q) || en.includes(q)) return 3;
  if (id.includes(q)) return 4;
  return Infinity;
}

export function searchStations(
  stations: StationInfo[],
  query: string,
  excludeId?: string,
  limit = 50,
): StationInfo[] {
  const q = norm(query);
  const pool = stations.filter((s) => s.id !== excludeId);
  if (!q) return pool.slice(0, limit);
  const aliases = aliasMatches(query);
  const scored: { s: StationInfo; sc: number }[] = [];
  for (const s of pool) {
    const sc = Math.min(score(s, q), aliases.get(s.id)?.score ?? Infinity);
    if (sc !== Infinity) scored.push({ s, sc });
  }
  scored.sort(
    (a, b) =>
      a.sc - b.sc ||
      Number(b.s.interchange) - Number(a.s.interchange) ||
      a.s.id.localeCompare(b.s.id, "en", { numeric: true }),
  );
  return scored.slice(0, limit).map((x) => x.s);
}
