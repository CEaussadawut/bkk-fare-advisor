import type { StationInfo } from "../contracts/types";
import type { Point } from "./layouts";

/** Zoom level at which every station label is revealed. */
export const SHOW_ALL_LABELS_ZOOM = 1.6;
/** Zoom level where a thinned-out set of extra labels starts to appear. */
const MID_ZOOM = 1.2;
const MID_CELL = 46;

export interface LabelOptions {
  stations: StationInfo[];
  positions: Map<string, Point>;
  zoom: number;
  /** Always-on labels: origin, destination, route transfers, etc. */
  forcedIds?: Iterable<string>;
}

/**
 * Decide which station labels to draw so text never piles up.
 * - forced ids (origin / destination / route transfers) always show
 * - interchanges show at default zoom
 * - mid zoom adds a sparse subset (one label per grid cell)
 * - zoom >= 1.6 shows everything
 */
export function visibleLabelIds(opts: LabelOptions): Set<string> {
  const { stations, positions, zoom } = opts;
  const out = new Set<string>(opts.forcedIds ?? []);
  if (zoom >= SHOW_ALL_LABELS_ZOOM) {
    for (const s of stations) out.add(s.id);
    return out;
  }
  for (const s of stations) if (s.interchange) out.add(s.id);
  if (zoom >= MID_ZOOM) {
    const taken = new Set<string>();
    for (const id of out) {
      const p = positions.get(id);
      if (p) taken.add(cellKey(p));
    }
    for (const s of stations) {
      if (out.has(s.id)) continue;
      const p = positions.get(s.id);
      if (!p) continue;
      const key = cellKey(p);
      if (taken.has(key)) continue;
      taken.add(key);
      out.add(s.id);
    }
  }
  return out;
}

function cellKey(p: Point): string {
  return `${Math.floor(p.x / MID_CELL)}:${Math.floor(p.y / MID_CELL)}`;
}

/** Label anchor/offset for a station (uses the data's preferred side). */
export function labelPlacement(station: StationInfo): { dx: number; anchor: "start" | "end" } {
  return station.labelSide === "left" ? { dx: -13, anchor: "end" } : { dx: 13, anchor: "start" };
}
