import { describe, expect, it } from "vitest";
import network from "../../src/data/network.json";
import type { NetworkData } from "../../src/contracts/types";
import {
  LANDMARK_ALIASES,
  landmarkHint,
  routeFocusTransform,
  searchStations,
  VIEW,
  buildLayouts,
} from "../../src/map";

const net = network as unknown as NetworkData;
const ids = (q: string) => searchStations(net.stations, q).map((s) => s.id);

describe("landmark search aliases", () => {
  it.each([
    ["ไอคอนสยาม", ["G2"]],
    ["เซ็นทรัลเวสต์เกต", ["PP02"]],
    ["เวสต์เกต", ["PP02"]],
    ["เทอร์มินอล 21", ["E4", "BL22"]],
    ["เทอร์มินอล21", ["E4", "BL22"]],
    ["สยามพารากอน", ["CEN", "E1"]],
    ["พารากอน", ["CEN", "E1"]],
    ["เซ็นทรัลเวิลด์", ["CEN", "E1"]],
    ["เซ็นทรัลลาดพร้าว", ["N9", "BL14"]],
    ["สนามบินดอนเมือง", ["RN08"]],
    ["สนามบินสุวรรณภูมิ", ["A1"]],
    ["ม.เกษตร", ["N13"]],
    ["ม. เกษตร", ["N13"]],
    ["เกษตรศาสตร์", ["N13"]],
    ["จุฬา", ["BL27", "CEN"]],
    ["สวนจตุจักร", ["BL13", "N8"]],
    ["อิมแพ็ค", ["MT02", "PK10"]],
    ["สถานีกลาง", ["BL11", "RN01"]],
    ["iconsiam", ["G2"]],
    ["Terminal 21", ["E4", "BL22"]],
  ])("%s → %j first", (q, expected) => {
    expect(ids(q).slice(0, expected.length)).toEqual(expected);
  });

  it("matches partially typed landmarks", () => {
    expect(ids("ไอคอน")[0]).toBe("G2");
    expect(ids("เทอร์มิ").slice(0, 2)).toEqual(["E4", "BL22"]);
  });

  it("keeps exact station-code and station-name matches working", () => {
    expect(ids("N9")[0]).toBe("N9");
    expect(ids("อโศก")[0]).toBe("E4");
  });

  it("explains why a station matched (ใกล้ …) only for landmark hits", () => {
    expect(landmarkHint("G2", "ไอคอนสยาม")).toBe("ไอคอนสยาม");
    expect(landmarkHint("PP02", "เวสต์เกต", "en")).toBe("Central WestGate");
    expect(landmarkHint("E4", "อโศก")).toBeNull();
  });

  it("every alias points at a real station", () => {
    const all = new Set(net.stations.map((s) => s.id));
    for (const a of LANDMARK_ALIASES) for (const id of a.stationIds) expect(all.has(id)).toBe(true);
  });
});

describe("routeFocusTransform", () => {
  const pos = buildLayouts(net.stations).schematic;
  it("frames every route station inside the view with zoom > 1", () => {
    const route = ["BL22", "BL21", "BL20", "A6"];
    const t = routeFocusTransform(route, pos)!;
    expect(t.k).toBeGreaterThan(1);
    expect(t.k).toBeLessThanOrEqual(4);
    for (const id of route) {
      const p = pos.get(id)!;
      const sx = t.x + p.x * t.k;
      const sy = t.y + p.y * t.k;
      expect(sx).toBeGreaterThan(0);
      expect(sx).toBeLessThan(VIEW.width);
      expect(sy).toBeGreaterThan(0);
      expect(sy).toBeLessThan(VIEW.height);
    }
  });
  it("stays at whole-map zoom for a city-wide trip and returns null without stations", () => {
    expect(
      routeFocusTransform(
        net.stations.map((s) => s.id),
        pos,
      ),
    ).toEqual({ k: 1, x: 0, y: 0 });
    expect(routeFocusTransform(["NOPE"], pos)).toBeNull();
  });
});
