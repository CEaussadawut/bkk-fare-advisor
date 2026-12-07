import type { StationInfo } from "../contracts/types";
import type { Point } from "./layouts";

/**
 * Zoom level from which every station (not just interchanges) becomes a label
 * candidate. Candidates are still collision-checked, so crowded stretches
 * keep thinning out until the user zooms in far enough for them to fit.
 */
export const SHOW_ALL_LABELS_ZOOM = 1.6;

/** Base label font size (map units) at zoom 1; shrinks with 1/√zoom. */
export const BASE_LABEL_FONT = 15;

export function labelFontSize(zoom: number): number {
  return BASE_LABEL_FONT / Math.sqrt(Math.max(zoom, 0.01));
}

export type LabelSide =
  | "right"
  | "left"
  | "above"
  | "below"
  | "above-right"
  | "above-left"
  | "below-right"
  | "below-left";

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface PlacedLabel {
  side: LabelSide;
  /** Text anchor point, relative to the station centre. */
  dx: number;
  /** Baseline, relative to the station centre. */
  dy: number;
  anchor: "start" | "middle" | "end";
  /** Absolute bounding box in map units (includes the white halo). */
  box: Box;
}

export interface LabelOptions {
  stations: StationInfo[];
  positions: Map<string, Point>;
  zoom: number;
  /**
   * Always-on labels, in priority order: origin, destination, then active
   * route transfer stations. These are never hidden.
   */
  forcedIds?: Iterable<string>;
  /** Text that will be drawn for a station (defaults to the Thai name). */
  labelText?: (s: StationInfo) => string;
  /** Override the font size (defaults to labelFontSize(zoom)). */
  fontSize?: number;
}

/**
 * Hand-tuned first choices for paired hubs whose names sit almost on top of
 * each other. The collision pass still verifies (and may override) them.
 */
export const LABEL_SIDE_OVERRIDES: Readonly<Record<string, LabelSide>> = {
  // อโศก / สุขุมวิท
  E4: "above-left",
  BL22: "below-right",
  // ห้าแยกลาดพร้าว / ลาดพร้าว / พหลโยธิน
  N9: "above-left",
  BL15: "above-right",
  BL14: "right",
  YL01: "below-right",
  // หมอชิต / สวนจตุจักร
  N8: "left",
  BL13: "right",
  // บางซื่อ / กลางกรุงเทพอภิวัฒน์
  BL11: "below",
  RN01: "above-right",
  // เตาปูน (สีม่วง + สีน้ำเงิน)
  PP16: "left",
  BL10: "above-right",
  // บางซ่อน (สีม่วง + สีแดงอ่อน)
  PP15: "above-left",
  RW02: "below-left",
  // เพชรบุรี / มักกะสัน
  BL21: "right",
  A6: "above-left",
  // พญาไท
  N2: "left",
  A8: "right",
};

/** Radius of the drawn station marker (map units). */
function markerRadius(s: StationInfo): number {
  return s.interchange ? 11 : 5.5;
}

const GAP = 4;
const CLUSTER_DIST = 30;
const HALO = 2;

/** Thai combining marks (above/below vowels, tone marks) take no advance width. */
function isZeroWidth(code: number): boolean {
  return (
    code === 0x0e31 || (code >= 0x0e34 && code <= 0x0e3a) || (code >= 0x0e47 && code <= 0x0e4e)
  );
}

/** Rough advance width of `text` in em units — good enough for de-cluttering. */
export function estimateTextWidthEm(text: string): number {
  let w = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0) ?? 0;
    if (isZeroWidth(c)) continue;
    if (c >= 0x0e00 && c <= 0x0e7f) w += 0.6;
    else if (ch === " ") w += 0.28;
    else if (/[A-Z]/.test(ch)) w += 0.66;
    else if (/[.,'’()]/.test(ch)) w += 0.3;
    else w += 0.55;
  }
  return w;
}

const SIDE_ORDER: LabelSide[] = [
  "right",
  "left",
  "above",
  "below",
  "above-right",
  "below-right",
  "above-left",
  "below-left",
];

function candidateSides(s: StationInfo): LabelSide[] {
  const first: LabelSide[] = [];
  const o = LABEL_SIDE_OVERRIDES[s.id];
  if (o) first.push(o);
  first.push(s.labelSide);
  first.push(s.labelSide === "left" ? "right" : "left");
  return [...new Set<LabelSide>([...first, ...SIDE_ORDER])];
}

/** Geometry of one label candidate, relative to the station centre. */
export function placeLabel(
  s: StationInfo,
  p: Point,
  side: LabelSide,
  text: string,
  fs: number,
): PlacedLabel {
  const r = markerRadius(s);
  const w = estimateTextWidthEm(text) * fs;
  const ascent = fs * 0.82;
  const descent = fs * 0.3;
  const off = r + GAP;
  const diag = off * 0.72;
  let dx = 0;
  let dy = fs * 0.32; // vertically centred baseline
  let anchor: PlacedLabel["anchor"] = "start";
  switch (side) {
    case "right":
      dx = off;
      break;
    case "left":
      dx = -off;
      anchor = "end";
      break;
    case "above":
      anchor = "middle";
      dy = -off - descent;
      break;
    case "below":
      anchor = "middle";
      dy = off + ascent;
      break;
    case "above-right":
      dx = diag;
      dy = -diag - descent;
      break;
    case "below-right":
      dx = diag;
      dy = diag + ascent;
      break;
    case "above-left":
      dx = -diag;
      dy = -diag - descent;
      anchor = "end";
      break;
    case "below-left":
      dx = -diag;
      dy = diag + ascent;
      anchor = "end";
      break;
  }
  const left = anchor === "start" ? dx : anchor === "end" ? dx - w : dx - w / 2;
  const box: Box = {
    x0: p.x + left - HALO,
    x1: p.x + left + w + HALO,
    y0: p.y + dy - ascent - HALO,
    y1: p.y + dy + descent + HALO,
  };
  return { side, dx, dy, anchor, box };
}

export function boxesOverlap(a: Box, b: Box): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

/** Simple uniform-grid spatial hash so collision checks stay cheap. */
class BoxGrid {
  private cells = new Map<string, Box[]>();
  constructor(private size: number) {}
  private keys(b: Box): string[] {
    const out: string[] = [];
    const s = this.size;
    for (let i = Math.floor(b.x0 / s); i <= Math.floor(b.x1 / s); i++)
      for (let j = Math.floor(b.y0 / s); j <= Math.floor(b.y1 / s); j++) out.push(`${i}:${j}`);
    return out;
  }
  add(b: Box): void {
    for (const k of this.keys(b)) {
      const arr = this.cells.get(k);
      if (arr) arr.push(b);
      else this.cells.set(k, [b]);
    }
  }
  count(b: Box, ignore?: Box): number {
    const seen = new Set<Box>();
    for (const k of this.keys(b))
      for (const o of this.cells.get(k) ?? [])
        if (o !== ignore && !seen.has(o) && boxesOverlap(b, o)) seen.add(o);
    return seen.size;
  }
}

/**
 * Collision-aware label layout.
 *
 * Priority: forced ids (origin → destination → route transfers) first, then
 * official interchanges (busiest first), then everything else once zoomed in.
 * Each label tries its preferred side, any hand-tuned override, then the
 * remaining 7 sides; if every side overlaps an already placed label it is
 * hidden until the user zooms in. Forced labels are always shown (on the
 * least crowded side). Stations that share a name with an already-labelled
 * neighbour (e.g. the two เตาปูน platforms) are labelled once.
 */
export function layoutLabels(opts: LabelOptions): Map<string, PlacedLabel> {
  const { stations, positions, zoom } = opts;
  const fs = opts.fontSize ?? labelFontSize(zoom);
  const textOf = opts.labelText ?? ((s: StationInfo) => s.nameTh);
  const byId = new Map(stations.map((s) => [s.id, s]));

  // Obstacles: every station marker.
  const markers = new BoxGrid(48);
  const markerBox = new Map<string, Box>();
  for (const s of stations) {
    const p = positions.get(s.id);
    if (!p) continue;
    const r = markerRadius(s);
    const b = { x0: p.x - r, x1: p.x + r, y0: p.y - r, y1: p.y + r };
    markerBox.set(s.id, b);
    markers.add(b);
  }

  const forced: string[] = [];
  for (const id of opts.forcedIds ?? []) if (byId.has(id) && !forced.includes(id)) forced.push(id);
  const forcedSet = new Set(forced);

  // "Major" interchanges first: how many distinct lines meet in the cluster.
  const clusterLines = (s: StationInfo): number => {
    const p = positions.get(s.id);
    if (!p) return 0;
    const lines = new Set(s.lines);
    for (const o of stations) {
      if (!o.interchange || o.id === s.id) continue;
      const q = positions.get(o.id);
      if (q && Math.hypot(q.x - p.x, q.y - p.y) < CLUSTER_DIST)
        for (const l of o.lines) lines.add(l);
    }
    return lines.size;
  };
  const hubRank = new Map(stations.map((s) => [s.id, s.interchange ? clusterLines(s) : 0]));
  const hubs = stations
    .filter((s) => s.interchange && !forcedSet.has(s.id))
    .sort((a, b) => (hubRank.get(b.id) ?? 0) - (hubRank.get(a.id) ?? 0));
  const rest =
    zoom >= SHOW_ALL_LABELS_ZOOM
      ? stations.filter((s) => !s.interchange && !forcedSet.has(s.id))
      : [];

  const placed = new BoxGrid(48);
  const out = new Map<string, PlacedLabel>();
  const named: { text: string; p: Point }[] = [];
  const dedupeDist = 40;

  const tryPlace = (s: StationInfo, isForced: boolean, maxMarkerHits = 0) => {
    const p = positions.get(s.id);
    if (!p) return;
    const text = textOf(s);
    if (
      !isForced &&
      named.some((n) => n.text === text && Math.hypot(n.p.x - p.x, n.p.y - p.y) < dedupeDist)
    )
      return;
    const own = markerBox.get(s.id);
    let best: { pl: PlacedLabel; cost: number } | null = null;
    for (const side of candidateSides(s)) {
      const pl = placeLabel(s, p, side, text, fs);
      const labelHits = placed.count(pl.box);
      const markerHits = markers.count(pl.box, own);
      if (!isForced && labelHits > 0) continue;
      const cost = labelHits * 100 + markerHits;
      if (!best || cost < best.cost) best = { pl, cost };
      if (cost === 0) break;
    }
    // Non-forced labels may only brush a couple of neighbouring dots.
    if (!best || (!isForced && best.cost > maxMarkerHits)) return;
    placed.add(best.pl.box);
    out.set(s.id, best.pl);
    named.push({ text, p });
  };

  for (const id of forced) tryPlace(byId.get(id) as StationInfo, true);
  for (const s of hubs) tryPlace(s, false, 2);
  for (const s of rest) tryPlace(s, false, 2);
  return out;
}

/** Ids of the labels that survive collision de-cluttering. */
export function visibleLabelIds(opts: LabelOptions): Set<string> {
  return new Set(layoutLabels(opts).keys());
}

/** Default label anchor/offset for a station (uses the data's preferred side). */
export function labelPlacement(station: StationInfo): {
  dx: number;
  anchor: "start" | "end";
} {
  return station.labelSide === "left" ? { dx: -13, anchor: "end" } : { dx: 13, anchor: "start" };
}
