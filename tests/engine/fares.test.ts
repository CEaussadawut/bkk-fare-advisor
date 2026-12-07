import { describe, expect, it } from "vitest";
import { runFare } from "../../src/engine/fares";
import { getNormalFareTableSummary } from "../../src/engine";
import type { ColorGroup, LineId, RouteLeg } from "../../src/contracts/types";

function leg(lineId: LineId, colorGroup: ColorGroup, stationIds: string[]): RouteLeg {
  return {
    lineId, colorGroup, operator: "BEM", stationIds,
    stops: stationIds.length - 1, durationSec: 0, normalFareThb: 0, isPurpleOrRed: false,
  };
}
const seq = (prefix: string, n: number, pad = 2) =>
  Array.from({ length: n + 1 }, (_, i) => `${prefix}${String(i + 1).padStart(pad, "0")}`);
const numbered = (prefix: string, from: number, to: number) => {
  const out: string[] = [];
  const step = from <= to ? 1 : -1;
  for (let i = from; step > 0 ? i <= to : i >= to; i += step) out.push(`${prefix}${i}`);
  return out;
};

describe("normal fare tables", () => {
  it("MRT Blue: 17 THB for 1 stop up to 44 THB from 12 stops", () => {
    const fare = (s: number) => runFare([leg("BLUE", "blue", seq("BL", s))]);
    expect(fare(0 + 1)).toBe(17);
    expect(fare(2)).toBe(20);
    expect(fare(12)).toBe(44);
    expect(fare(30)).toBe(44);
  });

  it("MRT Purple: 14 to 42 THB", () => {
    const fare = (s: number) => runFare([leg("PURPLE", "purple", seq("PP", s))]);
    expect(fare(1)).toBe(14);
    expect(fare(6)).toBe(27);
    expect(fare(14)).toBe(42);
  });

  it("Purple + Blue through fare waives the second boarding fee and caps at 71", () => {
    const p = (s: number) => leg("PURPLE", "purple", seq("PP", s));
    const b = (s: number) => leg("BLUE", "blue", seq("BL", s));
    expect(runFare([p(1), b(1)])).toBe(14 + 17 - 14);
    expect(runFare([p(14), b(12)])).toBe(71);
  });

  it("BTS Green core-only run uses the core table (17..47)", () => {
    const core = (hops: number) =>
      leg("SUKHUMVIT", "green", numbered("N", 8, 1).concat(["CEN"]).slice(0, hops + 1));
    expect(runFare([core(1)])).toBe(17);
    expect(runFare([core(2)])).toBe(25);
    expect(runFare([core(8)])).toBe(47);
  });

  it("BTS Green extension-only run steps +3 per stop, capped at 45", () => {
    expect(runFare([leg("SILOM", "green", ["S7", "S8"])])).toBe(17);
    expect(runFare([leg("SILOM", "green", ["S7", "S8", "S9"])])).toBe(20);
    expect(runFare([leg("SUKHUMVIT", "green", numbered("N", 24, 9))])).toBe(45);
  });

  it("BTS Green core + extension run (Khu Khot to Asok) hits the 65 THB maximum", () => {
    const ids = [...numbered("N", 24, 1), "CEN", "E1", "E2", "E3", "E4"];
    expect(runFare([leg("SUKHUMVIT", "green", ids)])).toBe(65);
  });

  it("BTS Green: Sukhumvit + Silom legs through Siam are one merged fare", () => {
    const a = leg("SUKHUMVIT", "green", ["N1", "CEN"]);
    const b = leg("SILOM", "green", ["CEN", "S1"]);
    expect(runFare([a, b])).toBe(25); // 3 unique core stations = 2 hops
  });

  it("Gold Line is a flat 16 THB", () => {
    expect(runFare([leg("GOLD", "gold", ["G1", "G2"])])).toBe(16);
    expect(runFare([leg("GOLD", "gold", ["G1", "G2", "G3"])])).toBe(16);
  });

  it("Yellow and Pink: 15 THB +3 per stop, max 45", () => {
    expect(runFare([leg("YELLOW", "yellow", seq("YL", 1))])).toBe(15);
    expect(runFare([leg("YELLOW", "yellow", seq("YL", 5))])).toBe(27);
    expect(runFare([leg("PINK", "pink", seq("PK", 30))])).toBe(45);
    const merged = [leg("PINK", "pink", ["PK09", "PK10"]), leg("PINK_MT", "pink", ["PK10", "MT01"])];
    expect(runFare(merged)).toBe(18);
  });

  it("SRT Red: 12 to 42 THB", () => {
    expect(runFare([leg("DARKRED", "red", seq("RN", 1))])).toBe(12);
    expect(runFare([leg("DARKRED", "red", seq("RN", 9))])).toBe(42);
    expect(runFare([leg("DARKRED", "red", seq("RN", 20))])).toBe(42);
  });

  it("Airport Rail Link: 15 THB +5 per stop, max 45", () => {
    expect(runFare([leg("ARL", "arl", seq("A", 1))])).toBe(15);
    expect(runFare([leg("ARL", "arl", seq("A", 4))])).toBe(30);
    expect(runFare([leg("ARL", "arl", seq("A", 7))])).toBe(45);
  });

  it("zero stops cost nothing", () => {
    expect(runFare([])).toBe(0);
  });
});

describe("getNormalFareTableSummary", () => {
  const rows = getNormalFareTableSummary();

  it("returns all 7 operators with sensible ranges", () => {
    expect(rows).toHaveLength(7);
    const byOp = Object.fromEntries(rows.map((r) => [r.operator, r]));
    expect(byOp.BTSC.maxFareThb).toBe(65);
    expect(byOp.BTSC_GOLD.minFareThb).toBe(16);
    expect(byOp.SRTET.maxFareThb).toBe(42);
    expect(byOp.AERA1.maxFareThb).toBe(45);
    for (const r of rows) expect(r.minFareThb).toBeLessThanOrEqual(r.maxFareThb);
  });

  it("never shows operator codes or technical jargon in Thai text", () => {
    const banned = /BTSC|BEM|EBM|NBM|SRTET|AERA1|T\+3|G-Wallet|Clearing/;
    for (const r of rows) {
      expect(`${r.nameTh} ${r.linesTh} ${r.noteTh}`).not.toMatch(banned);
    }
  });
});
