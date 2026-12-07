import { describe, expect, it } from "vitest";
import { NETWORK, findRoutes } from "../../src/engine";

const first = (a: string, b: string) => findRoutes(a, b)[0];

describe("findRoutes connectivity", () => {
  it("N24 -> E4 stays on the BTS Green line (65 THB normal, 45 THB capped)", () => {
    const r = first("N24", "E4");
    expect(r.stationPath[0]).toBe("N24");
    expect(r.stationPath.at(-1)).toBe("E4");
    expect(r.normalFareOneWayThb).toBe(65);
    expect(r.cap17To45OneWayThb).toBe(45);
    expect(r.transfers).toHaveLength(0);
  });

  it("PK30 -> E4 changes from Pink to BTS at an official interchange", () => {
    const r = first("PK30", "E4");
    expect(r.legs[0].lineId).toBe("PINK");
    expect(r.legs.at(-1)?.lineId).toBe("SUKHUMVIT");
    expect(r.transfers.length).toBeGreaterThanOrEqual(1);
    expect(r.allTransfersOfficial17OrPaid).toBe(true);
    expect(r.cap17To45OneWayThb).toBe(45);
    expect(r.normalFareOneWayThb).toBeGreaterThan(45);
  });

  it("PP02 -> BL22 goes Purple then Blue via Tao Poon with a through fare", () => {
    const r = first("PP02", "BL22");
    expect(r.legs.map((l) => l.lineId)).toEqual(["PURPLE", "BLUE"]);
    expect(r.transfers[0].transferType).toBe("PAID_MULTI");
    expect(r.normalFareOneWayThb).toBe(71);
    expect(r.flat40DayPurpleRedNormalOneWayThb).toBe(42);
    expect(r.flat40DayNonEligibleExtraOneWayThb).toBe(29);
    expect(r.hasPurpleOrRedSegment).toBe(true);
    expect(r.isPurePurpleOrRed).toBe(false);
  });

  it("PP02 -> PP16 and RN10 -> RN01 are pure Purple / Red rides", () => {
    const purple = first("PP02", "PP16");
    expect(purple.isPurePurpleOrRed).toBe(true);
    expect(purple.normalFareOneWayThb).toBe(42);
    const red = first("RN10", "RN01");
    expect(red.isPurePurpleOrRed).toBe(true);
    expect(red.legs[0].lineId).toBe("DARKRED");
  });

  it("S7 -> G3 rides the Gold Line for a flat 16 THB", () => {
    const r = first("S7", "G3");
    expect(r.legs.map((l) => l.lineId)).toEqual(["GOLD"]);
    expect(r.normalFareOneWayThb).toBe(16);
  });

  it("N9 -> BL14 is a walking interchange with no train ride", () => {
    const r = first("N9", "BL14");
    expect(r.stationPath).toEqual(["N9", "BL14"]);
    expect(r.totalStops).toBe(0);
    expect(r.transfers).toHaveLength(1);
    expect(r.transfers[0].isOfficial17Interchange).toBe(true);
  });

  it("origin === destination returns one trivial 0 THB route", () => {
    const routes = findRoutes("N8", "N8");
    expect(routes).toHaveLength(1);
    expect(routes[0]).toMatchObject({
      totalStops: 0, totalDurationMin: 0, normalFareOneWayThb: 0, cap17To45OneWayThb: 0,
    });
  });

  it("unknown stations return an empty list instead of throwing", () => {
    expect(findRoutes("NOPE", "E4")).toEqual([]);
    expect(findRoutes("E4", "NOPE")).toEqual([]);
  });

  it("every station can reach N24 (network is fully routable)", () => {
    for (const s of NETWORK.stations) {
      expect(findRoutes(s.id, "N24").length).toBeGreaterThan(0);
    }
  });
});

describe("findRoutes alternatives", () => {
  it("never returns duplicate routes and respects maxAlternatives", () => {
    const routes = findRoutes("PK30", "E4", NETWORK, { maxAlternatives: 3 });
    const sigs = routes.map((r) => r.legs.map((l) => l.lineId).join(",") + r.stationPath.join(","));
    expect(new Set(sigs).size).toBe(sigs.length);
    expect(findRoutes("PK30", "E4", NETWORK, { maxAlternatives: 1 })).toHaveLength(1);
  });

  it("leg fares always sum to the route normal fare", () => {
    for (const [a, b] of [["PP02", "BL22"], ["PK30", "E4"], ["N24", "E4"], ["RN10", "S7"]]) {
      for (const r of findRoutes(a, b)) {
        expect(r.legs.reduce((s, l) => s + l.normalFareThb, 0)).toBe(r.normalFareOneWayThb);
        expect(r.cap17To45OneWayThb).toBeLessThanOrEqual(r.normalFareOneWayThb);
      }
    }
  });
});
