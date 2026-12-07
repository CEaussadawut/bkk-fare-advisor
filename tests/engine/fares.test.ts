import { describe, expect, it } from "vitest";
import { runFare } from "../../src/engine/fares";
import { findRoutes, getNormalFareTableSummary } from "../../src/engine";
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

  it("Purple + Blue through fare waives the second boarding fee and caps at 70", () => {
    const p = (s: number) => leg("PURPLE", "purple", seq("PP", s));
    const b = (s: number) => leg("BLUE", "blue", seq("BL", s));
    expect(runFare([p(1), b(1)])).toBe(14 + 17 - 14);
    expect(runFare([p(14), b(12)])).toBe(70);
  });

  it("BTS Green core-only run uses the core table (17..47)", () => {
    const core = (hops: number) =>
      leg("SUKHUMVIT", "green", numbered("N", 8, 1).concat(["CEN"]).slice(0, hops + 1));
    expect(runFare([core(1)])).toBe(17);
    expect(runFare([core(2)])).toBe(25);
    expect(runFare([core(8)])).toBe(47);
  });

  it("BTS Green extension-only run uses the BMA distance table, capped at 45", () => {
    expect(runFare([leg("SILOM", "green", ["S7", "S8"])])).toBe(17);
    expect(runFare([leg("SILOM", "green", ["S7", "S8", "S9"])])).toBe(19);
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

  it("Gold Line is a flat 17 THB (effective Jan 1, 2569)", () => {
    expect(runFare([leg("GOLD", "gold", ["G1", "G2"])])).toBe(17);
    expect(runFare([leg("GOLD", "gold", ["G1", "G2", "G3"])])).toBe(17);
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

describe("MRT Blue loop around Tha Phra (real routes)", () => {
  const only = (a: string, b: string) => {
    const r = findRoutes(a, b)[0];
    expect(r.legs.map((l) => l.lineId)).toEqual(["BLUE"]);
    expect(r.transfers).toHaveLength(0);
    return r;
  };

  it("BL32 Itsaraphap -> BL38 Lak Song goes the short way through Tha Phra (6 stops, 29 THB)", () => {
    const r = only("BL32", "BL38");
    expect(r.stationPath).toEqual(["BL32", "BL01", "BL34", "BL35", "BL36", "BL37", "BL38"]);
    expect(r.totalStops).toBe(6);
    expect(r.normalFareOneWayThb).toBe(29);
    expect(r.cap17To45OneWayThb).toBe(29);
  });

  it("is symmetric: BL38 -> BL32 is the same 6 stops in reverse", () => {
    const r = only("BL38", "BL32");
    expect(r.stationPath).toEqual(["BL38", "BL37", "BL36", "BL35", "BL34", "BL01", "BL32"]);
    expect(r.normalFareOneWayThb).toBe(29);
  });

  it("BL01 Tha Phra -> BL32 Itsaraphap is one stop, not the long way round the loop", () => {
    const r = only("BL01", "BL32");
    expect(r.stationPath).toEqual(["BL01", "BL32"]);
    expect(r.normalFareOneWayThb).toBe(17);
  });

  it("BL32 -> BL02 picks the 2-stop side via Tha Phra instead of 30 stops round the loop", () => {
    const r = only("BL32", "BL02");
    expect(r.stationPath).toEqual(["BL32", "BL01", "BL02"]);
    expect(r.normalFareOneWayThb).toBe(20);
  });

  it("riding across the junction never counts as a change of train or a second boarding fee", () => {
    const r = only("BL31", "BL36");
    expect(r.stationPath).toContain("BL01");
    expect(r.totalStops).toBe(5);
    expect(r.normalFareOneWayThb).toBe(27);
  });
});

describe("BTS Green core / extension boundaries (real routes)", () => {
  const green = (a: string, b: string) => {
    const r = findRoutes(a, b)[0];
    expect(r.legs.every((l) => l.colorGroup === "green")).toBe(true);
    expect(r.transfers).toHaveLength(0);
    return r;
  };

  it("N24 -> N9 is extension-only: 15 stops at +3 each, capped at 45 THB", () => {
    const r = green("N24", "N9");
    expect(r.totalStops).toBe(15);
    expect(r.normalFareOneWayThb).toBe(45);
    expect(r.cap17To45OneWayThb).toBe(45);
  });

  it("CEN -> N24 crosses core + extension: 43 + 45 is held to the 65 THB maximum", () => {
    const r = green("CEN", "N24");
    expect(r.totalStops).toBe(23); // there is no N6 station on the line
    expect(r.normalFareOneWayThb).toBe(65);
    expect(r.cap17To45OneWayThb).toBe(45);
  });

  it("E4 -> E15 crosses core + extension at On Nut: 35 (5 core hops) + 29 extension = 64 THB", () => {
    const r = green("E4", "E15");
    expect(r.totalStops).toBe(11);
    expect(r.normalFareOneWayThb).toBe(64);
    expect(r.cap17To45OneWayThb).toBe(45);
  });

  it("S7 -> S12 is extension-only on Silom (5 stops = 27 THB)", () => {
    const r = green("S7", "S12");
    expect(r.legs.map((l) => l.lineId)).toEqual(["SILOM"]);
    expect(r.totalStops).toBe(5);
    expect(r.normalFareOneWayThb).toBe(27);
    expect(r.cap17To45OneWayThb).toBe(27);
  });

  it("the last core stop and first extension stop are priced on the right side", () => {
    expect(green("N7", "N8").normalFareOneWayThb).toBe(17); // core only
    expect(green("N9", "N10").normalFareOneWayThb).toBe(17); // extension only
    expect(green("E9", "E10").normalFareOneWayThb).toBe(17); // 1 stop across On Nut boundary = 17 THB
  });
});

describe("getNormalFareTableSummary", () => {
  const rows = getNormalFareTableSummary();

  it("returns all 7 operators with sensible ranges", () => {
    expect(rows).toHaveLength(7);
    const byOp = Object.fromEntries(rows.map((r) => [r.operator, r]));
    expect(byOp.BTSC.maxFareThb).toBe(65);
    expect(byOp.BTSC_GOLD.minFareThb).toBe(17);
    expect(byOp.BEM.maxFareThb).toBe(70);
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
