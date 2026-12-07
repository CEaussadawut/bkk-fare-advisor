import { describe, expect, it } from "vitest";
import networkData from "../src/data/network.json";
import { PRESET_PROFILES } from "../src/contracts/defaults";
import type { NetworkData } from "../src/contracts/types";

const network = networkData as NetworkData;

describe("Bangkok operating network dataset & frozen contracts", () => {
  it("contains 11 operating lines across 8 official color groups", () => {
    expect(network.lines).toHaveLength(11);
    const groups = new Set(network.lines.map((l) => l.colorGroup));
    expect(groups.size).toBe(8);
  });

  it("marks Gold line with BTSC_GOLD operator so S7 <-> G1 is treated as a separate gate", () => {
    const gold = network.lines.find((l) => l.id === "GOLD");
    expect(gold?.operator).toBe("BTSC_GOLD");
  });

  it("contains 194 operating stations, 186 rail edges, 22 transfers, and 17 official interchanges", () => {
    expect(network.stations).toHaveLength(194);
    expect(network.edges).toHaveLength(186);
    expect(network.transfers).toHaveLength(22);

    const officialGroups = new Set(
      network.transfers
        .filter((t) => t.isOfficial17Interchange)
        .map((t) => t.interchangeGroupId)
        .filter(Boolean),
    );
    expect(officialGroups.size).toBe(17);
  });

  it("fixes upstream N9 <-> BL15 typo to N9 <-> BL14 (Ha Yaek Lat Phrao <-> Phahon Yothin)", () => {
    const hasFixed = network.transfers.some(
      (t) =>
        (t.fromId === "N9" && t.toId === "BL14") ||
        (t.fromId === "BL14" && t.toId === "N9"),
    );
    const hasTypo = network.transfers.some(
      (t) =>
        (t.fromId === "N9" && t.toId === "BL15") ||
        (t.fromId === "BL15" && t.toId === "N9"),
    );
    expect(hasFixed).toBe(true);
    expect(hasTypo).toBe(false);
  });

  it("forms a single connected component across all 194 stations", () => {
    const adj = new Map<string, Set<string>>();
    for (const s of network.stations) adj.set(s.id, new Set());
    for (const e of network.edges) {
      adj.get(e.fromId)?.add(e.toId);
      adj.get(e.toId)?.add(e.fromId);
    }
    for (const t of network.transfers) {
      adj.get(t.fromId)?.add(t.toId);
      adj.get(t.toId)?.add(t.fromId);
    }

    const start = network.stations[0].id;
    const seen = new Set<string>([start]);
    const queue = [start];
    while (queue.length > 0) {
      const u = queue.shift()!;
      for (const v of adj.get(u) ?? []) {
        if (!seen.has(v)) {
          seen.add(v);
          queue.push(v);
        }
      }
    }
    expect(seen.size).toBe(194);
  });

  it("ensures every preset profile references valid station IDs", () => {
    const stationIds = new Set(network.stations.map((s) => s.id));
    for (const preset of PRESET_PROFILES) {
      for (const trip of preset.profile.trips) {
        expect(stationIds.has(trip.originId)).toBe(true);
        expect(stationIds.has(trip.destinationId)).toBe(true);
      }
    }
  });
});
