import { describe, expect, it } from "vitest";
import network from "../../src/data/network.json";
import type { NetworkData } from "../../src/contracts/types";
import {
  POPULAR_STATION_IDS,
  SHOW_ALL_LABELS_ZOOM,
  VIEW,
  buildLayouts,
  positionAt,
  searchStations,
  visibleLabelIds,
} from "../../src/map";

const net = network as unknown as NetworkData;

describe("buildLayouts", () => {
  const layouts = buildLayouts(net.stations);

  it.each(["schematic", "geographic"] as const)(
    "keeps all 194 stations inside VIEW (%s)",
    (mode) => {
      expect(net.stations).toHaveLength(194);
      expect(layouts[mode].size).toBe(194);
      for (const p of layouts[mode].values()) {
        expect(Number.isFinite(p.x)).toBe(true);
        expect(Number.isFinite(p.y)).toBe(true);
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(VIEW.width);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(VIEW.height);
      }
    },
  );

  it("positionAt eases between the two layouts", () => {
    const id = "N8";
    const a = layouts.schematic.get(id)!;
    const b = layouts.geographic.get(id)!;
    expect(positionAt(layouts, id, 0)).toEqual(a);
    expect(positionAt(layouts, id, 1)).toEqual(b);
    const mid = positionAt(layouts, id, 0.5);
    expect(mid.x).toBeCloseTo((a.x + b.x) / 2);
  });
});

describe("searchStations", () => {
  const ids = (q: string, ex?: string) => searchStations(net.stations, q, ex).map((s) => s.id);

  it("matches Thai names", () => {
    expect(ids("อโศก")).toContain("E4");
    expect(ids("บางใหญ่")).toContain("PP02");
  });
  it("matches English names case-insensitively", () => {
    expect(ids("sukhumvit")).toContain("BL22");
    expect(ids("Mo Chit")).toContain("N8");
  });
  it("matches station codes with exact first", () => {
    expect(ids("N9")[0]).toBe("N9");
    expect(ids("bl14")[0]).toBe("BL14");
    expect(ids("PK30")[0]).toBe("PK30");
  });
  it("excludes the excludeId", () => {
    expect(ids("อโศก", "E4")).not.toContain("E4");
  });
  it("returns nothing for gibberish", () => {
    expect(ids("zzzzqqq")).toEqual([]);
  });
  it("popular quick picks all exist", () => {
    const all = new Set(net.stations.map((s) => s.id));
    for (const id of POPULAR_STATION_IDS) expect(all.has(id)).toBe(true);
  });
});

describe("visibleLabelIds", () => {
  const layouts = buildLayouts(net.stations);
  const base = { stations: net.stations, positions: layouts.schematic };
  it("shows interchanges plus forced ids at default zoom", () => {
    const set = visibleLabelIds({ ...base, zoom: 1, forcedIds: ["N24"] });
    expect(set.has("N24")).toBe(true);
    expect(set.has("CEN")).toBe(true);
    expect(set.size).toBeLessThan(net.stations.length);
  });
  it("adds ordinary stations from SHOW_ALL_LABELS_ZOOM and nearly all when fully zoomed", () => {
    const at1 = visibleLabelIds({ ...base, zoom: 1 });
    const mid = visibleLabelIds({ ...base, zoom: SHOW_ALL_LABELS_ZOOM });
    const max = visibleLabelIds({ ...base, zoom: 6 });
    expect(mid.size).toBeGreaterThan(at1.size * 3);
    expect(max.size).toBeGreaterThan(mid.size);
    expect(max.size).toBeGreaterThan(net.stations.length * 0.9);
  });
});
