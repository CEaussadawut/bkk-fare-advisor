import type { LineId, NetworkData } from "../contracts/types";

export interface InterchangeInfo {
  groupId: string;
  stationIds: string[];
  lineIds: LineId[];
  walkMinutes: number;
}

/** stationId → official-interchange info (one entry per member station). */
export function buildInterchangeIndex(network: NetworkData): Map<string, InterchangeInfo> {
  const stationById = new Map(network.stations.map((s) => [s.id, s]));
  const groups = new Map<string, { ids: Set<string>; walkSec: number }>();
  for (const t of network.transfers) {
    if (!t.isOfficial17Interchange || !t.interchangeGroupId) continue;
    const g = groups.get(t.interchangeGroupId) ?? { ids: new Set<string>(), walkSec: 0 };
    g.ids.add(t.fromId);
    g.ids.add(t.toId);
    g.walkSec = Math.max(g.walkSec, t.walkSec);
    groups.set(t.interchangeGroupId, g);
  }
  const out = new Map<string, InterchangeInfo>();
  for (const [groupId, g] of groups) {
    const stationIds = [...g.ids];
    const lineIds = [...new Set(stationIds.flatMap((id) => stationById.get(id)?.lines ?? []))];
    const info: InterchangeInfo = {
      groupId,
      stationIds,
      lineIds,
      walkMinutes: Math.max(1, Math.round(g.walkSec / 60)),
    };
    for (const id of stationIds) out.set(id, info);
  }
  return out;
}
