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
  const scored: { s: StationInfo; sc: number }[] = [];
  for (const s of pool) {
    const sc = score(s, q);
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
