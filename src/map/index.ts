/**
 * STUB BARREL — Replaced by Worker 2 (src/map/**).
 */

import type { StationInfo } from "../contracts/types";

export const VIEW = { width: 1000, height: 1375, pad: 48 };

export interface Point {
  x: number;
  y: number;
}

export interface Layouts {
  schematic: Map<string, Point>;
  geographic: Map<string, Point>;
}

export function buildLayouts(stations: StationInfo[]): Layouts {
  const schematic = new Map<string, Point>();
  const geographic = new Map<string, Point>();
  for (const s of stations) {
    schematic.set(s.id, { x: s.mapX, y: s.mapY });
    geographic.set(s.id, { x: s.lon, y: -s.lat });
  }
  return { schematic, geographic };
}
