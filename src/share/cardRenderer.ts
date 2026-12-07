import type {
  ColorGroup,
  CommuterProfile,
  Locale,
  NetworkData,
  RecommendationVerdict,
  SchemeId,
  TripPattern,
} from "../contracts/types";
import { formatThb, schemeName, stationLineColors, stationName } from "./labels";

export type CardFormat = "portrait" | "landscape";

export interface CardOptions {
  profile: CommuterProfile;
  verdict: RecommendationVerdict;
  network: NetworkData;
  locale: Locale;
  format: CardFormat;
}

export const CARD_SIZES: Record<CardFormat, { width: number; height: number }> = {
  portrait: { width: 1080, height: 1350 },
  landscape: { width: 1200, height: 630 },
};

/** Web fonts the card is drawn with (loaded from Google Fonts in index.html). */
export const CARD_FONT_FAMILIES = ["IBM Plex Sans Thai", "Noto Sans Thai"] as const;
const FONT = '"IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif';

/** Thai cash-flow line shown on every card, in plain words. */
export const CASHFLOW_TEXT_TH = "จ่ายเต็มหน้าประตู → เป๋าตังโอนคืนใน 3 วันทำการ";
export const CASHFLOW_TEXT_EN = "Pay full fare at the gate → Pao Tang refunds the difference in 3 business days";

const SCHEME_COLOR: Record<SchemeId, string> = {
  cap_17_45: "#1D4ED8",
  flat_40_day: "#7E22CE",
  normal: "#475569",
};
const SCHEME_TINT: Record<SchemeId, string> = {
  cap_17_45: "#EFF6FF",
  flat_40_day: "#FAF5FF",
  normal: "#F1F5F9",
};

const INK = "#0F172A";
const INK_2 = "#334155";
const MUTED = "#64748B";
const BORDER = "#CBD5E1";
const BRAND = "#0F766E";
const BRAND_DARK = "#115E59";

const COLOR_GROUP_ORDER: readonly ColorGroup[] = ["green", "gold", "blue", "purple", "yellow", "pink", "red", "arl"];
const FALLBACK_GROUP_COLORS = ["#6CBE45", "#C1A15A", "#1E4E9C", "#7B3F99", "#F5C400", "#E6398A", "#A3132B", "#D1232A"];

// ---------------------------------------------------------------------------
// Font readiness
// ---------------------------------------------------------------------------

interface FontFaceSetLike {
  ready?: Promise<unknown>;
  load?: (font: string, text?: string) => Promise<unknown>;
}

/**
 * Resolves once the card's Thai web fonts are usable by <canvas>.
 * Canvas text does not trigger web-font downloads on its own, so we ask for each
 * weight explicitly, then wait for `document.fonts.ready`.
 * Never rejects. Resolves `false` when the Font Loading API is unavailable
 * (jsdom, very old browsers) so callers can skip a pointless re-render.
 */
export async function waitForCardFonts(doc: unknown = typeof document !== "undefined" ? document : undefined): Promise<boolean> {
  let fonts: FontFaceSetLike | undefined;
  try {
    fonts = (doc as { fonts?: FontFaceSetLike } | undefined)?.fonts;
  } catch {
    return false;
  }
  if (!fonts) return false;
  const ready = fonts.ready;
  const canLoad = typeof fonts.load === "function";
  const hasReady = !!ready && typeof (ready as Promise<unknown>).then === "function";
  if (!canLoad && !hasReady) return false;
  try {
    if (canLoad) {
      const jobs: Promise<unknown>[] = [];
      for (const family of CARD_FONT_FAMILIES) {
        for (const weight of [400, 500, 600, 700]) {
          try {
            jobs.push(Promise.resolve(fonts.load!(weight + ' 32px "' + family + '"', "กขค 17–45 บาท")).catch(() => undefined));
          } catch {
            /* ignore a single failing face */
          }
        }
      }
      await Promise.all(jobs);
    }
    if (hasReady) await ready;
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

interface BoxStyle {
  fill: string;
  stroke?: string;
  lineWidth?: number;
  /** Soft drop shadow strength: 0 = none. */
  shadow?: number;
}

/** Filled rounded box with an optional soft shadow and a crisp 1px-aligned border. */
function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, s: BoxStyle): void {
  ctx.save();
  if (s.shadow) {
    ctx.shadowColor = "rgba(15, 23, 42, " + (0.06 * s.shadow).toFixed(3) + ")";
    ctx.shadowBlur = 18 * s.shadow;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 5 * s.shadow;
  }
  ctx.fillStyle = s.fill;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();
  if (s.stroke) {
    const lw = s.lineWidth ?? 2;
    // Inset by half the line width so the border stays crisp and inside the box.
    ctx.save();
    ctx.strokeStyle = s.stroke;
    ctx.lineWidth = lw;
    roundRect(ctx, x + lw / 2, y + lw / 2, w - lw, h - lw, Math.max(0, r - lw / 2));
    ctx.stroke();
    ctx.restore();
  }
}

function setFont(ctx: CanvasRenderingContext2D, size: number, weight: number): void {
  ctx.font = weight + " " + Math.round(size) + "px " + FONT;
}

function measure(ctx: CanvasRenderingContext2D, s: string, size: number, weight: number): number {
  setFont(ctx, size, weight);
  try {
    const m = ctx.measureText(s);
    return m && Number.isFinite(m.width) ? m.width : s.length * size * 0.55;
  } catch {
    return s.length * size * 0.55;
  }
}

/** Largest font size in [min, size] (2px steps) at which `s` fits in `maxWidth`. */
function fitSize(ctx: CanvasRenderingContext2D, s: string, size: number, min: number, weight: number, maxWidth: number): number {
  let cur = size;
  while (cur > min && measure(ctx, s, cur, weight) > maxWidth) cur -= 2;
  return Math.max(min, cur);
}

function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  weight = 400,
  align: CanvasTextAlign = "left",
  maxWidth?: number,
): void {
  setFont(ctx, size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  if (maxWidth && maxWidth > 0) ctx.fillText(s, x, y, maxWidth);
  else ctx.fillText(s, x, y);
}

/** Overlapping line-colour dots (interchange stations show several). Returns the width drawn. */
function colorDots(ctx: CanvasRenderingContext2D, colors: string[], x: number, cy: number, r: number): number {
  const shown = colors.slice(0, 3);
  if (shown.length === 0) return 0;
  const step = r * 1.3;
  for (let i = 0; i < shown.length; i++) {
    const cx = x + r + i * step;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = shown[i]!;
    ctx.fill();
  }
  return r * 2 + (shown.length - 1) * step;
}

/** One colour per transit colour group, in the canonical 8-group order. */
function groupColors(network: NetworkData): string[] {
  return COLOR_GROUP_ORDER.map(
    (g, i) => network.lines.find((l) => l.colorGroup === g)?.colorHex ?? FALLBACK_GROUP_COLORS[i]!,
  );
}

function accentBar(ctx: CanvasRenderingContext2D, colors: string[], x: number, y: number, w: number, h: number): void {
  const seg = w / colors.length;
  colors.forEach((c, i) => {
    ctx.fillStyle = c;
    // +1 overlap avoids hairline seams between segments when anti-aliased.
    ctx.fillRect(Math.floor(x + i * seg), y, Math.ceil(seg) + 1, h);
  });
}

// ---------------------------------------------------------------------------
// Card sections
// ---------------------------------------------------------------------------

interface Scale {
  th: boolean;
  locale: Locale;
  network: NetworkData;
}

function routePill(ctx: CanvasRenderingContext2D, t: TripPattern, x: number, y: number, w: number, h: number, sc: Scale, big: boolean): void {
  box(ctx, x, y, w, h, h / 2, { fill: "#FFFFFF", stroke: BORDER, lineWidth: 2, shadow: 1 });
  const cy = y + h / 2;
  const fs = big ? 30 : 22;
  const dotR = big ? 10 : 7.5;
  const days = sc.th ? t.daysPerWeek + " วัน/สัปดาห์" : t.daysPerWeek + " d/wk";
  const daysSize = big ? 24 : 18;
  const daysW = measure(ctx, days, daysSize, 500);
  const left = x + (big ? 30 : 22);
  const right = x + w - (big ? 30 : 22);
  text(ctx, days, right, cy + daysSize * 0.36, daysSize, "#475569", 500, "right");

  const a = stationName(sc.network, t.originId, sc.locale);
  const b = stationName(sc.network, t.destinationId, sc.locale);
  const arrow = t.roundTrip ? "⇄" : "→";
  const aColors = stationLineColors(sc.network, t.originId);
  const bColors = stationLineColors(sc.network, t.destinationId);
  const dotsW = (c: string[]) => (c.length ? dotR * 2 + (Math.min(3, c.length) - 1) * dotR * 1.3 + 10 : 0);
  const gap = big ? 16 : 12;
  const avail = right - daysW - (big ? 28 : 20) - left;
  const fixed = dotsW(aColors) + dotsW(bColors) + gap * 2;
  const full = (s: number) => measure(ctx, a, s, 600) + measure(ctx, arrow, s, 600) + measure(ctx, b, s, 600) + fixed;
  let size = fs;
  while (size > fs * 0.7 && full(size) > avail) size -= 2;
  // Whatever still overflows is shared proportionally by the two names via maxWidth.
  const nameRoom = avail - fixed - measure(ctx, arrow, size, 600);
  const aW = measure(ctx, a, size, 600);
  const bW = measure(ctx, b, size, 600);
  const k = aW + bW > nameRoom && nameRoom > 0 ? nameRoom / (aW + bW) : 1;
  const base = cy + size * 0.36;

  let dx = left;
  const da = colorDots(ctx, aColors, dx, cy, dotR);
  dx += da ? da + 10 : 0;
  text(ctx, a, dx, base, size, INK, 600, "left", aW * k);
  dx += aW * k + gap;
  text(ctx, arrow, dx, base, size, MUTED, 600);
  dx += measure(ctx, arrow, size, 600) + gap;
  const db = colorDots(ctx, bColors, dx, cy, dotR);
  dx += db ? db + 10 : 0;
  text(ctx, b, dx, base, size, INK, 600, "left", bW * k);
}

function verdictCallout(
  ctx: CanvasRenderingContext2D,
  verdict: RecommendationVerdict,
  x: number,
  y: number,
  w: number,
  h: number,
  sc: Scale,
  big: boolean,
): void {
  const rec = verdict.recommendedScheme;
  const color = SCHEME_COLOR[rec];
  box(ctx, x, y, w, h, big ? 32 : 26, { fill: color, shadow: 2 });
  // Inner highlight ring for a crisp, printed-card edge.
  box(ctx, x + 6, y + 6, w - 12, h - 12, big ? 27 : 21, { fill: "rgba(0,0,0,0)", stroke: "rgba(255,255,255,0.28)", lineWidth: 2 });

  const px = x + (big ? 44 : 32);
  const innerW = w - (big ? 88 : 64);
  const saving = rec === "normal" ? 0 : verdict.yearlySavingsVsNormalThb;
  const monthly = rec === "normal" ? 0 : verdict.monthlySavingsVsNormalThb;
  const headline =
    saving > 0
      ? sc.th
        ? "ประหยัดปีละ " + formatThb(saving, "th")
        : "Save " + formatThb(saving, "en") + "/year"
      : sc.th
        ? "จ่ายตามปกติก็คุ้มที่สุด"
        : "Normal fare is best for you";
  const sub =
    monthly > 0 ? (sc.th ? "เฉลี่ยเดือนละ " + formatThb(monthly, "th") : "about " + formatThb(monthly, "en") + " a month") : "";

  // Block metrics (top-down), shrunk until they fit, then centred vertically in the callout.
  const minPad = big ? 28 : 20;
  const room = h - minPad * 2;
  const metrics = (f: number, withSub: boolean) => {
    const tagSize = Math.round((big ? 24 : 18) * f);
    const tagH = tagSize + Math.round((big ? 22 : 16) * f);
    const nameSize = fitSize(ctx, schemeName(rec, sc.locale), Math.round((big ? 56 : 40) * f), big ? 34 : 26, 700, innerW);
    const headSize = fitSize(ctx, headline, Math.round((big ? 66 : 46) * f), big ? 36 : 28, 700, innerW);
    const subSize = Math.round((big ? 28 : 21) * f);
    const g1 = Math.round((big ? 24 : 16) * f);
    const g2 = Math.round((big ? 20 : 12) * f);
    const blockH = tagH + g1 + nameSize + g2 + headSize + (withSub ? g2 + subSize : 0);
    return { tagSize, tagH, nameSize, headSize, subSize, g1, g2, blockH, withSub };
  };
  let m = metrics(1, !!sub);
  for (let f = 0.95; m.blockH > room && f >= 0.75; f -= 0.05) m = metrics(f, !!sub);
  if (m.blockH > room && sub) m = metrics(0.8, false);
  const { tagSize, tagH, nameSize, headSize, subSize, g1, g2, blockH } = m;
  let cy = y + Math.max(minPad, (h - blockH) / 2);

  const tag = sc.th ? "แนะนำให้เลือก" : "We recommend";
  const tagW = measure(ctx, tag, tagSize, 600) + (big ? 36 : 28);
  box(ctx, px, cy, tagW, tagH, tagH / 2, { fill: "rgba(255,255,255,0.18)", stroke: "rgba(255,255,255,0.45)", lineWidth: 1.5 });
  text(ctx, tag, px + tagW / 2, cy + tagH / 2 + tagSize * 0.36, tagSize, "#FFFFFF", 600, "center");
  cy += tagH + g1;
  text(ctx, schemeName(rec, sc.locale), px, cy + nameSize * 0.8, nameSize, "#FFFFFF", 700, "left", innerW);
  cy += nameSize + g2;
  text(ctx, headline, px, cy + headSize * 0.8, headSize, "#FDE68A", 700, "left", innerW);
  cy += headSize;
  if (sub && m.withSub) {
    cy += g2;
    text(ctx, sub, px, cy + subSize * 0.8, subSize, "#E2E8F0", 500, "left", innerW);
  }
}

function shortSchemeLabel(id: SchemeId, th: boolean): string {
  if (th) return id === "cap_17_45" ? "17–45 บาท" : id === "flat_40_day" ? "40 บาท/วัน" : "ราคาปกติ";
  return id === "cap_17_45" ? "17–45 THB" : id === "flat_40_day" ? "40 THB/day" : "Normal fare";
}

function comparison(
  ctx: CanvasRenderingContext2D,
  verdict: RecommendationVerdict,
  x: number,
  y: number,
  w: number,
  h: number,
  sc: Scale,
  big: boolean,
): void {
  box(ctx, x, y, w, h, big ? 28 : 22, { fill: "#FFFFFF", stroke: BORDER, lineWidth: 2, shadow: 1 });
  const pad = big ? 32 : 24;
  const titleSize = big ? 26 : 19;
  text(ctx, sc.th ? "ค่าเดินทางต่อเดือน (โดยประมาณ)" : "Estimated monthly cost", x + pad, y + pad + titleSize * 0.8, titleSize, INK_2, 600, "left", w - pad * 2);

  const rec = verdict.recommendedScheme;
  const order: SchemeId[] = ["cap_17_45", "flat_40_day", "normal"];
  const monthly = order.map((id) => Math.max(0, verdict.schemes[id]?.monthlyThb ?? 0));
  const maxV = Math.max(1, ...monthly);
  const labelSize = big ? 28 : 20;
  const valueSize = big ? 28 : 20;
  const unit = sc.th ? "/เดือน" : "/mo";
  const values = monthly.map((v) => formatThb(v, sc.locale) + unit);
  const labels = order.map((id) => shortSchemeLabel(id, sc.th));

  const rowsTop = y + pad + titleSize + (big ? 24 : 16);
  const rowsBottom = y + h - (big ? 22 : 16);
  const rowH = (rowsBottom - rowsTop) / order.length;
  const innerX = x + pad;
  const innerR = x + w - pad;
  const checkW = measure(ctx, "✓ ", labelSize, 700);
  const labelW = Math.max(...labels.map((l) => measure(ctx, l, labelSize, 700))) + checkW + (big ? 28 : 18);
  const valueW = Math.max(...values.map((v) => measure(ctx, v, valueSize, 700)));
  const valueGap = big ? 36 : 24; // generous space between bar end and the right-aligned value
  const barX = innerX + labelW;
  const barMax = Math.max(40, innerR - valueW - valueGap - barX);
  const barH = big ? 26 : 18;

  order.forEach((id, i) => {
    const ry = rowsTop + i * rowH;
    const mid = ry + rowH / 2;
    const isBest = id === rec;
    if (isBest) {
      const hh = Math.min(rowH - 6, barH + (big ? 34 : 22));
      box(ctx, innerX - (big ? 14 : 10), mid - hh / 2, innerR - innerX + (big ? 28 : 20), hh, hh / 2, {
        fill: SCHEME_TINT[id],
        stroke: SCHEME_COLOR[id],
        lineWidth: 2,
      });
    }
    const lx = innerX + (isBest ? 0 : checkW);
    text(ctx, (isBest ? "✓ " : "") + labels[i]!, lx, mid + labelSize * 0.36, labelSize, isBest ? SCHEME_COLOR[id] : INK, isBest ? 700 : 500, "left", labelW - 8);
    box(ctx, barX, mid - barH / 2, barMax, barH, barH / 2, { fill: "#E2E8F0" });
    const bw = Math.max(barH, (barMax * (monthly[i] ?? 0)) / maxV);
    box(ctx, barX, mid - barH / 2, bw, barH, barH / 2, { fill: SCHEME_COLOR[id] });
    text(ctx, values[i]!, innerR, mid + valueSize * 0.36, valueSize, INK, isBest ? 700 : 500, "right");
  });
}

function cashflowStrip(ctx: CanvasRenderingContext2D, verdict: RecommendationVerdict, x: number, y: number, w: number, h: number, sc: Scale, big: boolean): void {
  box(ctx, x, y, w, h, h / 2, { fill: "#F0FDFA", stroke: "#5EEAD4", lineWidth: 2 });
  const main = sc.th ? CASHFLOW_TEXT_TH : CASHFLOW_TEXT_EN;
  const card = sc.th
    ? verdict.emvReady
      ? "✓ บัตรแตะจ่ายของคุณใช้ได้"
      : "⚠ ต้องใช้บัตรเครดิต/เดบิตแบบแตะจ่าย"
    : verdict.emvReady
      ? "✓ Your tap-to-pay card works"
      : "⚠ Needs a tap-to-pay bank card";
  const twoLines = h >= (big ? 88 : 64);
  const innerW = w - (big ? 64 : 40);
  if (twoLines) {
    const s1 = fitSize(ctx, main, big ? 28 : 19, big ? 20 : 14, 700, innerW);
    const s2 = big ? 22 : 16;
    const total = s1 + (big ? 10 : 6) + s2;
    const top = y + (h - total) / 2;
    text(ctx, main, x + w / 2, top + s1 * 0.85, s1, BRAND_DARK, 700, "center", innerW);
    text(ctx, card, x + w / 2, top + s1 + (big ? 10 : 6) + s2 * 0.85, s2, verdict.emvReady ? BRAND : "#B45309", 600, "center", innerW);
  } else {
    const s = fitSize(ctx, main, big ? 26 : 18, big ? 18 : 13, 700, innerW);
    text(ctx, main, x + w / 2, y + h / 2 + s * 0.36, s, BRAND_DARK, 700, "center", innerW);
  }
}

// ---------------------------------------------------------------------------
// Public renderer
// ---------------------------------------------------------------------------

function get2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  try {
    const ctx = canvas.getContext("2d");
    return ctx && typeof (ctx as Partial<CanvasRenderingContext2D>).fillText === "function" ? ctx : null;
  } catch {
    return null;
  }
}

/**
 * Draws the shareable verdict card. Safe to call repeatedly (e.g. again once web
 * fonts finish loading); does nothing beyond sizing the canvas when no 2D context exists.
 */
export function renderVerdictCardCanvas(canvas: HTMLCanvasElement, opts: CardOptions): void {
  const { width: W, height: H } = CARD_SIZES[opts.format];
  canvas.width = W;
  canvas.height = H;
  const ctx = get2d(canvas);
  if (!ctx) return; // headless / jsdom without canvas support

  try {
    drawCard(ctx, W, H, opts);
  } catch {
    // A partially drawn card is better than an exception inside a React effect.
  }
}

function drawCard(ctx: CanvasRenderingContext2D, W: number, H: number, opts: CardOptions): void {
  const { profile, verdict, network, locale } = opts;
  const th = locale === "th";
  const portrait = opts.format === "portrait";
  const sc: Scale = { th, locale, network };
  const pad = portrait ? 60 : 40;
  const innerW = W - pad * 2;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#F1F5F9";
  ctx.fillRect(0, 0, W, H);

  // Header band + 8-colour line accent
  const headerH = portrait ? 176 : 92;
  const accentH = portrait ? 12 : 8;
  const grad = ctx.createLinearGradient(0, 0, W, headerH);
  grad.addColorStop(0, BRAND);
  grad.addColorStop(1, BRAND_DARK);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, headerH);
  accentBar(ctx, groupColors(network), 0, headerH, W, accentH);

  const title = th ? "เทียบสิทธิรถไฟฟ้า 2570" : "2027 Rail Subsidy Check";
  const kicker = th ? "17–45 บาท หรือ 40 บาทตลอดวัน · เลือกในแอปฯ เป๋าตัง" : "17–45 THB or 40 THB/day · choose in Pao Tang";
  if (portrait) {
    text(ctx, title, pad, 92, fitSize(ctx, title, 58, 40, 700, innerW), "#FFFFFF", 700, "left", innerW);
    text(ctx, kicker, pad, 140, fitSize(ctx, kicker, 28, 20, 500, innerW), "#CCFBF1", 500, "left", innerW);
  } else {
    const tSize = 40;
    text(ctx, title, pad, 60, tSize, "#FFFFFF", 700);
    const tw = measure(ctx, title, tSize, 700);
    const kx = pad + tw + 24;
    if (kx < W - pad - 200) text(ctx, kicker, kx, 58, fitSize(ctx, kicker, 20, 15, 500, W - pad - kx), "#CCFBF1", 500, "left", W - pad - kx);
  }

  // Footer (fixed at the bottom)
  const footer = th
    ? "ลงทะเบียนเป๋าตัง 15 ธ.ค. 2569 · เปลี่ยนสิทธิได้ 1 ครั้ง/ปี"
    : "Pao Tang registration opens Dec 15, 2026 · switch once a year";
  const disclaimer = th ? "ตัวเลขเป็นการประมาณการ ไม่ใช่คำรับรองจากทางการ" : "Estimates only, not an official guarantee.";
  const footerH = portrait ? 118 : 44;
  const contentTop = headerH + accentH + (portrait ? 34 : 22);
  const contentBottom = H - footerH;
  if (portrait) {
    text(ctx, footer, pad, H - 58, fitSize(ctx, footer, 26, 18, 600, innerW), INK_2, 600, "left", innerW);
    text(ctx, disclaimer, pad, H - 24, 21, MUTED, 400, "left", innerW);
  } else {
    const fs = 17;
    text(ctx, footer, pad, H - 17, fs, INK_2, 600, "left", innerW * 0.62);
    text(ctx, disclaimer, W - pad, H - 17, 15, MUTED, 400, "right", innerW * 0.36);
  }

  if (portrait) {
    const trips = profile.trips.slice(0, 3);
    const more = profile.trips.length - trips.length;
    const pillH = trips.length >= 3 ? 66 : 76;
    const pillGap = 12;
    const moreH = more > 0 ? 34 : 0;
    const pillsH = trips.length * pillH + Math.max(0, trips.length - 1) * pillGap + moreH;
    const compH = trips.length >= 3 ? 300 : 320;
    const stripH = 92;
    const calloutMin = 250;
    const avail = contentBottom - contentTop;
    const rest = avail - pillsH - compH - stripH - calloutMin;
    // Breathing room between blocks first, then any leftover enlarges the callout.
    const gap = Math.min(40, Math.max(14, rest / 3));
    const calloutH = Math.max(200, avail - pillsH - compH - stripH - gap * 3);

    let y = contentTop;
    for (const t of trips) {
      routePill(ctx, t, pad, y, innerW, pillH, sc, true);
      y += pillH + pillGap;
    }
    y -= trips.length ? pillGap : 0;
    if (more > 0) {
      text(ctx, th ? "และอีก " + more + " เส้นทาง" : "+" + more + " more", pad + 12, y + 28, 22, MUTED, 500);
      y += moreH;
    }
    y += gap;
    verdictCallout(ctx, verdict, pad, y, innerW, calloutH, sc, true);
    y += calloutH + gap;
    comparison(ctx, verdict, pad, y, innerW, compH, sc, true);
    y += compH + gap;
    cashflowStrip(ctx, verdict, pad, y, innerW, stripH, sc, true);
    return;
  }

  // Landscape: two columns — routes + verdict on the left, comparison + cash flow on the right.
  const colGap = 24;
  const colW = (innerW - colGap) / 2;
  const leftX = pad;
  const rightX = pad + colW + colGap;
  const trips = profile.trips.slice(0, 2);
  const more = profile.trips.length - trips.length;
  const pillH = 50;
  const pillGap = 10;
  let ly = contentTop;
  for (const t of trips) {
    routePill(ctx, t, leftX, ly, colW, pillH, sc, false);
    ly += pillH + pillGap;
  }
  if (more > 0) {
    text(ctx, th ? "และอีก " + more + " เส้นทาง" : "+" + more + " more", leftX + 10, ly + 14, 17, MUTED, 500);
    ly += 22;
  }
  ly += 6;
  verdictCallout(ctx, verdict, leftX, ly, colW, contentBottom - 8 - ly, sc, false);

  const stripH = 68;
  const compH = contentBottom - 8 - contentTop - stripH - 16;
  comparison(ctx, verdict, rightX, contentTop, colW, compH, sc, false);
  cashflowStrip(ctx, verdict, rightX, contentTop + compH + 16, colW, stripH, sc, false);
}

export function cardToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), "image/png");
    } catch {
      resolve(null);
    }
  });
}
