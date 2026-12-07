import { describe, expect, it } from "vitest";
import { NETWORK, findRoutes } from "../../src/engine";
import type { ComputedRoute } from "../../src/contracts/types";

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
  const lines = (r: ComputedRoute) => r.legs.map((l) => l.lineId).join(">");

  it("never returns duplicate routes and respects maxAlternatives", () => {
    const routes = findRoutes("PK30", "E4", NETWORK, { maxAlternatives: 3 });
    const sigs = routes.map((r) => r.legs.map((l) => l.lineId).join(",") + r.stationPath.join(","));
    expect(new Set(sigs).size).toBe(sigs.length);
    expect(findRoutes("PK30", "E4", NETWORK, { maxAlternatives: 1 })).toHaveLength(1);
    expect(findRoutes("E13", "A2", NETWORK, { maxAlternatives: 2 })).toHaveLength(2);
    expect(findRoutes("E13", "A2", NETWORK, { maxAlternatives: 0 })).toHaveLength(1);
  });

  it("leg fares always sum to the route normal fare", () => {
    for (const [a, b] of [["PP02", "BL22"], ["PK30", "E4"], ["N24", "E4"], ["RN10", "S7"], ["N8", "S2"], ["E13", "A2"]]) {
      for (const r of findRoutes(a, b)) {
        expect(r.legs.reduce((s, l) => s + l.normalFareThb, 0)).toBe(r.normalFareOneWayThb);
        expect(r.cap17To45OneWayThb).toBeLessThanOrEqual(r.normalFareOneWayThb);
      }
    }
  });

  it("N8 -> S2: BTS through Siam, or MRT Blue from Chatuchak Park to Si Lom for less", () => {
    const [bts, mrt, ...rest] = findRoutes("N8", "S2");
    expect(rest).toHaveLength(0);
    expect(bts.strategy).toBe("fastest");
    expect(lines(bts)).toBe("SUKHUMVIT>SILOM");
    expect(bts.stationPath).toContain("CEN");
    expect(mrt.strategy).toBe("lowest_normal_fare");
    expect(lines(mrt)).toBe("BLUE");
    expect(mrt.legs[0].stationIds[0]).toBe("BL13");
    expect(mrt.legs[0].stationIds.at(-1)).toBe("BL26");
    expect(mrt.transfers.map((t) => t.interchangeGroupId)).toEqual([
      "IC05_MO_CHIT_CHATUCHAK", "IC07_SALA_DAENG_SILOM",
    ]);
    expect(mrt.normalFareOneWayThb).toBeLessThan(bts.normalFareOneWayThb);
    expect(mrt.totalDurationMin).toBeGreaterThan(bts.totalDurationMin);
  });

  it("PK30 -> E4: Pink + BTS is fastest, and a cheaper corridor avoids BTS Green", () => {
    const routes = findRoutes("PK30", "E4");
    expect(routes.length).toBeGreaterThanOrEqual(2);
    expect(lines(routes[0])).toBe("PINK>SUKHUMVIT");
    const cheaper = routes.find((r) => r.strategy === "lowest_normal_fare");
    expect(cheaper).toBeDefined();
    expect(cheaper!.legs.some((l) => l.colorGroup === "green")).toBe(false);
    expect(cheaper!.legs.map((l) => l.lineId)).toContain("BLUE");
    expect(cheaper!.normalFareOneWayThb).toBeLessThan(routes[0].normalFareOneWayThb);
    // Under the 17–45 benefit every way costs the same 45 THB.
    for (const r of routes) expect(r.cap17To45OneWayThb).toBe(45);
  });

  it("PP02 -> E4: Purple + Blue via Tao Poon and the Asok skywalk wins on every count", () => {
    const routes = findRoutes("PP02", "E4");
    const [best] = routes;
    expect(lines(best)).toBe("PURPLE>BLUE");
    expect(best.transfers.map((t) => [t.fromStationId, t.toStationId])).toEqual([
      ["PP16", "BL10"], ["BL22", "E4"],
    ]);
    expect(best.normalFareOneWayThb).toBe(71);
    // Purple + Red + Blue + BTS or Purple + Pink + BTS are slower, pricier and need more
    // changes, so they are not offered as a "fewest changes" or "lowest fare" option.
    for (const alt of routes.slice(1)) {
      const worseEverywhere =
        alt.totalDurationMin >= best.totalDurationMin &&
        alt.transfers.length >= best.transfers.length &&
        alt.normalFareOneWayThb >= best.normalFareOneWayThb;
      expect(worseEverywhere).toBe(false);
    }
  });

  it("E13 -> A2 offers three genuinely different ways with truthful labels", () => {
    const routes = findRoutes("E13", "A2");
    expect(routes.map((r) => r.strategy)).toEqual(["fastest", "fewest_transfers", "lowest_normal_fare"]);
    expect(new Set(routes.map(lines)).size).toBe(3);
  });

  it("single-corridor trips return just one route", () => {
    expect(findRoutes("N24", "E4")).toHaveLength(1);
    expect(findRoutes("PP02", "PP16")).toHaveLength(1);
    expect(findRoutes("BL32", "BL38")).toHaveLength(1);
  });

  it("labels are always unique and true within the returned set (sampled across the network)", () => {
    const ids = NETWORK.stations.map((s) => s.id).filter((_, i) => i % 9 === 0);
    let multi = 0;
    for (const a of ids) {
      for (const b of ids) {
        if (a === b) continue;
        const routes = findRoutes(a, b);
        expect(routes.length).toBeGreaterThan(0);
        expect(routes.length).toBeLessThanOrEqual(3);
        expect(routes[0].strategy).toBe("fastest");
        expect(new Set(routes.map((r) => r.strategy)).size).toBe(routes.length);
        expect(new Set(routes.map((r) => r.id)).size).toBe(routes.length);
        expect(new Set(routes.map(lines)).size).toBe(routes.length);
        const minBy = (f: (r: ComputedRoute) => number) => Math.min(...routes.map(f));
        expect(routes[0].totalDurationMin).toBe(minBy((r) => r.totalDurationMin));
        for (const r of routes) {
          expect(r.stationPath[0]).toBe(a);
          expect(r.stationPath.at(-1)).toBe(b);
          expect(r.exceeds3Hours && r !== routes[0]).toBe(false);
          if (r.strategy === "fewest_transfers") {
            expect(r.transfers.length).toBe(minBy((x) => x.transfers.length));
            expect(r.transfers.length).toBeLessThan(routes[0].transfers.length);
          }
          if (r.strategy === "lowest_normal_fare") {
            const others = routes.filter((x) => x !== r).map((x) => x.normalFareOneWayThb);
            expect(r.normalFareOneWayThb).toBeLessThan(Math.min(...others));
          }
        }
        if (routes.length > 1) multi++;
      }
    }
    expect(multi).toBeGreaterThan(20);
  });

  it("repeat lookups are cached but callers cannot corrupt the cache", () => {
    const a = findRoutes("N8", "S2");
    a.pop();
    const b = findRoutes("N8", "S2");
    expect(b).toHaveLength(2);
    expect(b[0]).toBe(findRoutes("N8", "S2")[0]);
  });
});
