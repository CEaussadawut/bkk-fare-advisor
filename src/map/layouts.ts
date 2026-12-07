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

/** Uniformly scale + center raw points into the padded VIEW box. */
function fitToView(raw: Map<string, Point>): Map<string, Point> {
  const pts = [...raw.values()];
  if (pts.length === 0) return new Map();
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const w = Math.max(Math.max(...xs) - minX, 1e-9);
  const h = Math.max(Math.max(...ys) - minY, 1e-9);
  const availW = VIEW.width - VIEW.pad * 2;
  const availH = VIEW.height - VIEW.pad * 2;
  const scale = Math.min(availW / w, availH / h);
  const offX = VIEW.pad + (availW - w * scale) / 2;
  const offY = VIEW.pad + (availH - h * scale) / 2;
  const out = new Map<string, Point>();
  for (const [id, p] of raw) {
    out.set(id, { x: offX + (p.x - minX) * scale, y: offY + (p.y - minY) * scale });
  }
  return out;
}

export function buildLayouts(stations: StationInfo[]): Layouts {
  const schematicRaw = new Map<string, Point>();
  const geoRaw = new Map<string, Point>();
  const meanLat =
    stations.reduce((sum, s) => sum + s.lat, 0) / Math.max(stations.length, 1);
  const lonScale = Math.cos((meanLat * Math.PI) / 180);
  for (const s of stations) {
    schematicRaw.set(s.id, { x: s.mapX, y: s.mapY });
    geoRaw.set(s.id, { x: s.lon * lonScale, y: -s.lat });
  }
  return { schematic: fitToView(schematicRaw), geographic: fitToView(geoRaw) };
}

function ease(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/** Position of a station when morphing: t=0 schematic, t=1 geographic. */
export function positionAt(layouts: Layouts, id: string, t: number): Point {
  const a = layouts.schematic.get(id);
  const b = layouts.geographic.get(id);
  if (!a && !b) return { x: VIEW.width / 2, y: VIEW.height / 2 };
  if (!a) return b as Point;
  if (!b) return a;
  const e = ease(t);
  return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
}
