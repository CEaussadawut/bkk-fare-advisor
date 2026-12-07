import { VIEW } from "./layouts";
import type { Point } from "./layouts";

/** Map pan/zoom: screen = translate(x, y) · scale(k) · mapPoint. */
export interface ViewTransform {
  k: number;
  x: number;
  y: number;
}

export interface FocusOptions {
  /** Breathing room around the journey, in map units (default 70). */
  padding?: number;
  /** Extra headroom above the top-most station for the start/end pins (default 80). */
  pinHeadroom?: number;
  minZoom?: number;
  /** Cap so a 2-stop hop doesn't zoom in absurdly far (default 4). */
  maxZoom?: number;
}

/**
 * Transform that frames every station in `ids` (route path + origin/destination)
 * with comfortable padding, centred in the map and clamped to the map bounds.
 * Returns null when none of the ids has a position.
 */
export function routeFocusTransform(
  ids: Iterable<string>,
  positions: Map<string, Point>,
  opts: FocusOptions = {},
): ViewTransform | null {
  const pad = opts.padding ?? 70;
  const headroom = opts.pinHeadroom ?? 80;
  const minZoom = opts.minZoom ?? 1;
  const maxZoom = opts.maxZoom ?? 4;

  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const id of ids) {
    const p = positions.get(id);
    if (!p) continue;
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  if (!Number.isFinite(x0)) return null;

  y0 -= headroom;
  const w = x1 - x0 + pad * 2;
  const h = y1 - y0 + pad * 2;
  const k = Math.min(maxZoom, Math.max(minZoom, Math.min(VIEW.width / w, VIEW.height / h)));
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return clampView({
    k,
    x: VIEW.width / 2 - cx * k,
    y: VIEW.height / 2 - cy * k,
  });
}

/** Keep the map covering the viewport (no empty gutters). */
export function clampView(t: ViewTransform): ViewTransform {
  const x = Math.min(0, Math.max(VIEW.width * (1 - t.k), t.x));
  const y = Math.min(0, Math.max(VIEW.height * (1 - t.k), t.y));
  return { k: t.k, x, y };
}
