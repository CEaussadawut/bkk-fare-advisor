import { describe, expect, it } from "vitest";
import network from "../../src/data/network.json";
import type { NetworkData } from "../../src/contracts/types";
import {
  LABEL_SIDE_OVERRIDES,
  boxesOverlap,
  buildLayouts,
  labelFontSize,
  layoutLabels,
} from "../../src/map";
import type { PlacedLabel } from "../../src/map";

const net = network as unknown as NetworkData;
const positions = buildLayouts(net.stations).schematic;
const base = { stations: net.stations, positions };

function overlappingPairs(m: Map<string, PlacedLabel>): string[] {
  const entries = [...m];
  const out: string[] = [];
  for (let i = 0; i < entries.length; i++)
    for (let j = i + 1; j < entries.length; j++)
      if (boxesOverlap(entries[i][1].box, entries[j][1].box))
        out.push(`${entries[i][0]}×${entries[j][0]}`);
  return out;
}

describe("layoutLabels — collision de-cluttering", () => {
  it.each([1, 1.3, 1.6, 2.5, 4, 6])("never lets two labels overlap at zoom %s", (zoom) => {
    const m = layoutLabels({ ...base, zoom });
    expect(m.size).toBeGreaterThan(10);
    expect(overlappingPairs(m)).toEqual([]);
  });

  it("keeps Thai-English layouts collision-free too", () => {
    const m = layoutLabels({ ...base, zoom: 1.6, labelText: (s) => s.nameEn });
    expect(overlappingPairs(m)).toEqual([]);
  });

  it("de-clutters the dense hubs at default zoom (อโศก/สุขุมวิท, บางซื่อ, ลาดพร้าว, เตาปูน)", () => {
    const m = layoutLabels({ ...base, zoom: 1 });
    const cluster = ["E4", "BL22", "BL11", "RN01", "N9", "BL15", "BL14", "BL10", "PP16", "PP15"];
    const shown = new Map([...m].filter(([id]) => cluster.includes(id)));
    expect(shown.size).toBeGreaterThanOrEqual(4);
    expect(overlappingPairs(shown)).toEqual([]);
  });

  it("labels a same-name platform pair (เตาปูน สีม่วง + สีน้ำเงิน) only once", () => {
    const m = layoutLabels({ ...base, zoom: 1 });
    expect(Number(m.has("BL10")) + Number(m.has("PP16"))).toBe(1);
  });

  it("always shows origin, destination and transfer labels even inside a crowded hub", () => {
    const forced = ["E4", "BL22", "N9", "BL15", "BL14", "RN01", "BL11"];
    const m = layoutLabels({ ...base, zoom: 1, forcedIds: forced });
    for (const id of forced) expect(m.has(id)).toBe(true);
  });

  it("gives forced ids first pick of space and hides lower-priority neighbours", () => {
    const plain = layoutLabels({ ...base, zoom: 1 });
    const hidden = net.stations.find((s) => s.interchange && !plain.has(s.id) && s.id !== "PP16")!;
    expect(hidden).toBeDefined();
    const forcedMap = layoutLabels({ ...base, zoom: 1, forcedIds: [hidden.id] });
    expect(forcedMap.has(hidden.id)).toBe(true);
  });

  it("reveals hidden low-priority labels as the user zooms in", () => {
    const near = layoutLabels({ ...base, zoom: 1 });
    const far = layoutLabels({ ...base, zoom: 4 });
    const revealed = [...far.keys()].filter((id) => !near.has(id));
    expect(revealed.length).toBeGreaterThan(50);
  });

  it("shrinks text with zoom and places paired-hub labels on different sides", () => {
    expect(labelFontSize(4)).toBeCloseTo(labelFontSize(1) / 2);
    const m = layoutLabels({ ...base, zoom: 1, forcedIds: ["E4", "BL22"] });
    expect(m.get("E4")!.side).not.toBe(m.get("BL22")!.side);
  });

  it("override table only references real stations", () => {
    const ids = new Set(net.stations.map((s) => s.id));
    for (const id of Object.keys(LABEL_SIDE_OVERRIDES)) expect(ids.has(id)).toBe(true);
  });
});
