import type {
  CommuterProfile,
  Locale,
  NetworkData,
  RecommendationVerdict,
  SchemeId,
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

const FONT = '"IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif';
const SCHEME_COLOR: Record<SchemeId, string> = {
  cap_17_45: "#1D4ED8",
  flat_40_day: "#7E22CE",
  normal: "#475569",
};

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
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
  ctx.font = weight + " " + size + "px " + FONT;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  if (maxWidth) ctx.fillText(s, x, y, maxWidth);
  else ctx.fillText(s, x, y);
}

export function renderVerdictCardCanvas(canvas: HTMLCanvasElement, opts: CardOptions): void {
  const { width: W, height: H } = CARD_SIZES[opts.format];
  canvas.width = W;
  canvas.height = H;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext("2d");
  } catch {
    ctx = null;
  }
  if (!ctx) return; // headless / jsdom without canvas support

  const { profile, verdict, network, locale } = opts;
  const th = locale === "th";
  const portrait = opts.format === "portrait";
  const pad = portrait ? 60 : 48;
  const innerW = W - pad * 2;

  // Background
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(0, 0, W, H);

  // Header gradient
  const headerH = portrait ? 170 : 110;
  const grad = ctx.createLinearGradient(0, 0, W, headerH);
  grad.addColorStop(0, "#0F766E");
  grad.addColorStop(1, "#115E59");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, headerH);
  text(
    ctx,
    th ? "เทียบสิทธิรถไฟฟ้า 2570 · เป๋าตัง" : "2027 Rail Subsidy Check · Pao Tang",
    pad,
    headerH / 2 + (portrait ? 16 : 12),
    portrait ? 54 : 40,
    "#FFFFFF",
    700,
    "left",
    innerW,
  );

  let y = headerH + (portrait ? 30 : 20);

  // Route pills
  const trips = profile.trips.slice(0, portrait ? 3 : 2);
  const pillH = portrait ? 76 : 54;
  for (const t of trips) {
    ctx.fillStyle = "#FFFFFF";
    roundRect(ctx, pad, y, innerW, pillH, pillH / 2);
    ctx.fill();
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 2;
    ctx.stroke();
    let dx = pad + 28;
    const colors = [
      ...new Set([...stationLineColors(network, t.originId), ...stationLineColors(network, t.destinationId)]),
    ].slice(0, 4);
    for (const c of colors) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(dx, y + pillH / 2, portrait ? 11 : 8, 0, Math.PI * 2);
      ctx.fill();
      dx += portrait ? 28 : 21;
    }
    const arrow = t.roundTrip ? " ⇄ " : " → ";
    const days = th ? t.daysPerWeek + " วัน/สัปดาห์" : t.daysPerWeek + " d/wk";
    text(
      ctx,
      stationName(network, t.originId, locale) + arrow + stationName(network, t.destinationId, locale),
      dx + 10,
      y + pillH / 2 + (portrait ? 11 : 8),
      portrait ? 32 : 24,
      "#0F172A",
      600,
      "left",
      innerW - (dx - pad) - 190,
    );
    text(ctx, days, pad + innerW - 28, y + pillH / 2 + (portrait ? 10 : 7), portrait ? 26 : 20, "#475569", 500, "right");
    y += pillH + (portrait ? 14 : 10);
  }
  if (profile.trips.length > trips.length) {
    const more = profile.trips.length - trips.length;
    text(ctx, th ? "และอีก " + more + " เส้นทาง" : "+" + more + " more", pad, y + 20, 22, "#64748B");
    y += 30;
  }
  y += portrait ? 14 : 8;

  // Verdict callout
  const rec = verdict.recommendedScheme;
  const calloutH = portrait ? 300 : 190;
  ctx.fillStyle = SCHEME_COLOR[rec];
  roundRect(ctx, pad, y, innerW, calloutH, 28);
  ctx.fill();
  text(ctx, th ? "แนะนำให้เลือก" : "We recommend", pad + 36, y + (portrait ? 58 : 44), portrait ? 30 : 22, "#E2E8F0", 500);
  text(
    ctx,
    schemeName(rec, locale),
    pad + 36,
    y + (portrait ? 130 : 96),
    portrait ? 60 : 44,
    "#FFFFFF",
    700,
    "left",
    innerW - 72,
  );
  const saving = rec === "normal" ? 0 : verdict.yearlySavingsVsNormalThb;
  const big =
    saving > 0
      ? th
        ? "ประหยัดปีละ " + Math.round(saving).toLocaleString("th-TH") + " บาท"
        : "Save " + Math.round(saving).toLocaleString("en-US") + " THB/year"
      : th
        ? "จ่ายตามปกติก็คุ้มที่สุด"
        : "Normal fare is best for you";
  text(ctx, big, pad + 36, y + (portrait ? 215 : 150), portrait ? 66 : 48, "#FDE68A", 700, "left", innerW - 72);
  if (portrait && verdict.monthlySavingsVsNormalThb > 0 && rec !== "normal") {
    text(
      ctx,
      th
        ? "(เดือนละ " + Math.round(verdict.monthlySavingsVsNormalThb).toLocaleString("th-TH") + " บาท)"
        : "(" + Math.round(verdict.monthlySavingsVsNormalThb).toLocaleString("en-US") + " THB/month)",
      pad + 36,
      y + 270,
      30,
      "#E2E8F0",
      500,
    );
  }
  y += calloutH + (portrait ? 30 : 18);

  // Comparison bars
  const order: SchemeId[] = ["cap_17_45", "flat_40_day", "normal"];
  const monthly = order.map((id) => verdict.schemes[id]?.monthlyThb ?? 0);
  const maxV = Math.max(1, ...monthly);
  const rowH = portrait ? 78 : 52;
  const labelW = portrait ? 300 : 250;
  const valueW = portrait ? 200 : 150;
  const barX = pad + labelW;
  const barMax = innerW - labelW - valueW;
  order.forEach((id, i) => {
    const ry = y + i * rowH;
    const isBest = id === rec;
    text(
      ctx!,
      th ? (id === "cap_17_45" ? "17–45 บาท" : id === "flat_40_day" ? "40 บาท/วัน" : "ราคาปกติ") : schemeName(id, locale),
      pad,
      ry + rowH / 2 + 10,
      portrait ? 30 : 22,
      "#0F172A",
      isBest ? 700 : 500,
      "left",
      labelW - 10,
    );
    ctx!.fillStyle = "#E2E8F0";
    roundRect(ctx!, barX, ry + rowH / 2 - 14, barMax, 28, 14);
    ctx!.fill();
    const w = Math.max(28, (barMax * (monthly[i] ?? 0)) / maxV);
    ctx!.fillStyle = SCHEME_COLOR[id];
    roundRect(ctx!, barX, ry + rowH / 2 - 14, w, 28, 14);
    ctx!.fill();
    text(
      ctx!,
      formatThb(monthly[i] ?? 0, locale) + (th ? "/เดือน" : "/mo"),
      pad + innerW,
      ry + rowH / 2 + 10,
      portrait ? 28 : 20,
      "#0F172A",
      isBest ? 700 : 500,
      "right",
    );
  });
  y += rowH * 3 + (portrait ? 16 : 6);

  // Cashback note & badge
  const badgeH = portrait ? 64 : 44;
  if (y + badgeH < H - (portrait ? 130 : 70)) {
    ctx.fillStyle = "#CCFBF1";
    roundRect(ctx, pad, y, innerW, badgeH, badgeH / 2);
    ctx.fill();
    const note = th
      ? (verdict.emvReady ? "✓ ใช้บัตรแตะจ่าย" : "⚠ ต้องใช้บัตรแตะจ่าย") + " · โอนคืนเป๋าตังใน 3 วันทำการ"
      : (verdict.emvReady ? "✓ Contactless card ready" : "⚠ Contactless card needed") + " · refund to Pao Tang in 3 business days";
    text(ctx, note, pad + innerW / 2, y + badgeH / 2 + (portrait ? 10 : 7), portrait ? 28 : 20, "#115E59", 600, "center", innerW - 40);
  }

  // Footer
  const fy = H - (portrait ? 70 : 24);
  text(
    ctx,
    th
      ? "ลงทะเบียนเป๋าตัง 15 ธ.ค. 2569 · เปลี่ยนสิทธิได้ 1 ครั้ง/ปี"
      : "Pao Tang registration opens Dec 15, 2026 · switch once a year",
    pad,
    fy,
    portrait ? 26 : 18,
    "#334155",
    600,
    "left",
    innerW,
  );
  if (portrait) {
    text(
      ctx,
      th ? "ตัวเลขเป็นการประมาณการ ไม่ใช่คำรับรองจากทางการ" : "Estimates only, not an official guarantee.",
      pad,
      fy + 36,
      22,
      "#64748B",
      400,
      "left",
      innerW,
    );
  }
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
