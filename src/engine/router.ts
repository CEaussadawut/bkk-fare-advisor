/**
 * Multi-strategy rail router over (stationId, lineId) states.
 *
 * Unknown station ids return `[]` (never throw) so the UI can render an empty state while a
 * user is still picking stations. origin === destination returns one trivial 0-stop route.
 */

import policyJson from "../data/policy-2570.json";
import { POLICY_2570 } from "../contracts/defaults";
import type {
  ComputedRoute,
  LineId,
  NetworkData,
  OperatorId,
  RouteLeg,
  RouteOptions,
  TransferStep,
} from "../contracts/types";
import { assignLegFares, capFareOneWay } from "./fares";
import { NETWORK } from "./network";

type Strategy = ComputedRoute["strategy"];

interface GraphEdge {
  to: string;
  sec: number;
  fromStationId: string;
  toStationId: string;
  fromLineId: LineId;
  toLineId: LineId;
  /** Present for rail edges only. */
  travelSec?: number;
  transfer?: Omit<TransferStep, "fromStationId" | "toStationId" | "fromLineId" | "toLineId">;
}

type Graph = Map<string, GraphEdge[]>;

const key = (stationId: string, lineId: LineId) => `${stationId}|${lineId}`;
const PEN = policyJson.transferPenaltySec;

const graphCache = new WeakMap<NetworkData, Graph>();

function buildGraph(network: NetworkData): Graph {
  const cached = graphCache.get(network);
  if (cached) return cached;
  const graph: Graph = new Map();
  const add = (from: string, edge: GraphEdge) => {
    const list = graph.get(from);
    if (list) list.push(edge);
    else graph.set(from, [edge]);
  };
  const stationLines = new Map(network.stations.map((s) => [s.id, s.lines]));

  for (const e of network.edges) {
    add(key(e.fromId, e.lineId), {
      to: key(e.toId, e.lineId), sec: e.travelSec, travelSec: e.travelSec,
      fromStationId: e.fromId, toStationId: e.toId, fromLineId: e.lineId, toLineId: e.lineId,
    });
    add(key(e.toId, e.lineId), {
      to: key(e.fromId, e.lineId), sec: e.travelSec, travelSec: e.travelSec,
      fromStationId: e.toId, toStationId: e.fromId, fromLineId: e.lineId, toLineId: e.lineId,
    });
  }

  const explicitSameStation = new Set<string>();
  for (const t of network.transfers) {
    const detail = {
      transferType: t.transferType, walkSec: t.walkSec, exitRequired: t.exitRequired,
      isOfficial17Interchange: t.isOfficial17Interchange, interchangeGroupId: t.interchangeGroupId,
    };
    const fromLines = stationLines.get(t.fromId) ?? [];
    const toLines = stationLines.get(t.toId) ?? [];
    if (t.fromId === t.toId) explicitSameStation.add(t.fromId);
    for (const a of fromLines) {
      for (const b of toLines) {
        if (t.fromId === t.toId && a === b) continue;
        const mk = (fs: string, fl: LineId, ts: string, tl: LineId) =>
          add(key(fs, fl), {
            to: key(ts, tl), sec: t.walkSec, fromStationId: fs, toStationId: ts,
            fromLineId: fl, toLineId: tl, transfer: detail,
          });
        mk(t.fromId, a, t.toId, b);
        mk(t.toId, b, t.fromId, a);
      }
    }
  }

  // Multi-line stations without an explicit transfer row get an implicit paid-area transfer.
  for (const s of network.stations) {
    if (s.lines.length < 2 || explicitSameStation.has(s.id)) continue;
    for (const a of s.lines) {
      for (const b of s.lines) {
        if (a === b) continue;
        add(key(s.id, a), {
          to: key(s.id, b), sec: policyJson.defaultInterchangeWalkSec,
          fromStationId: s.id, toStationId: s.id, fromLineId: a, toLineId: b,
          transfer: {
            transferType: "PAID", walkSec: policyJson.defaultInterchangeWalkSec,
            exitRequired: false, isOfficial17Interchange: false, interchangeGroupId: null,
          },
        });
      }
    }
  }

  graphCache.set(network, graph);
  return graph;
}

function dijkstra(
  graph: Graph,
  startKeys: string[],
  goalStationId: string,
  weight: (e: GraphEdge) => number,
): GraphEdge[] | null {
  const dist = new Map<string, number>();
  const prev = new Map<string, { from: string; edge: GraphEdge }>();
  const done = new Set<string>();
  for (const k of startKeys) dist.set(k, 0);

  for (;;) {
    let u: string | null = null;
    let best = Infinity;
    for (const [k, d] of dist) {
      if (!done.has(k) && d < best) { best = d; u = k; }
    }
    if (u === null) return null;
    if (u.split("|")[0] === goalStationId) {
      const path: GraphEdge[] = [];
      let cur = u;
      for (let p = prev.get(cur); p; p = prev.get(cur)) {
        path.push(p.edge);
        cur = p.from;
      }
      return path.reverse();
    }
    done.add(u);
    for (const e of graph.get(u) ?? []) {
      if (done.has(e.to)) continue;
      const nd = best + weight(e);
      if (nd < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, nd);
        prev.set(e.to, { from: u, edge: e });
      }
    }
  }
}

function weightFor(strategy: Strategy, operatorOf: Map<LineId, OperatorId>) {
  return (e: GraphEdge): number => {
    if (!e.transfer) return e.sec;
    const exit = e.transfer.exitRequired;
    switch (strategy) {
      case "fastest":
        return e.sec + PEN.fastestTieBreak;
      case "fewest_transfers":
        return e.sec + (exit ? PEN.fewestTransfersExit : PEN.fewestTransfers);
      case "lowest_normal_fare": {
        const cross = operatorOf.get(e.fromLineId) !== operatorOf.get(e.toLineId);
        return e.sec + (cross ? PEN.lowestFareCrossOperator : 0) + (exit ? PEN.lowestFareExit : 0);
      }
    }
  };
}

function buildRoute(
  path: GraphEdge[],
  originId: string,
  destinationId: string,
  strategy: Strategy,
  network: NetworkData,
): ComputedRoute {
  const lineInfo = new Map(network.lines.map((l) => [l.id, l]));
  const legs: RouteLeg[] = [];
  const transfers: TransferStep[] = [];
  const stationPath: string[] = [originId];
  let current: RouteLeg | null = null;
  let walkSec = 0;

  for (const e of path) {
    if (e.transfer) {
      transfers.push({
        fromStationId: e.fromStationId, toStationId: e.toStationId,
        fromLineId: e.fromLineId, toLineId: e.toLineId, ...e.transfer,
      });
      walkSec += e.transfer.walkSec;
      current = null;
      if (stationPath[stationPath.length - 1] !== e.toStationId) stationPath.push(e.toStationId);
      continue;
    }
    if (!current) {
      const li = lineInfo.get(e.fromLineId);
      if (!li) throw new Error(`Unknown line ${e.fromLineId}`);
      current = {
        lineId: li.id, operator: li.operator, colorGroup: li.colorGroup,
        stationIds: [e.fromStationId], stops: 0, durationSec: 0,
        normalFareThb: 0, isPurpleOrRed: li.isPurpleOrRed,
      };
      legs.push(current);
    }
    current.stationIds.push(e.toStationId);
    current.stops += 1;
    current.durationSec += e.travelSec ?? 0;
    stationPath.push(e.toStationId);
  }

  const normalFare = assignLegFares(legs, transfers);
  const travelSec = legs.reduce((s, l) => s + l.durationSec, 0);
  const totalDurationMin = Math.round((travelSec + walkSec) / 60);
  const exceeds3Hours = totalDurationMin > POLICY_2570.maxTripDurationMin;
  const purpleRedFare = legs.filter((l) => l.isPurpleOrRed).reduce((s, l) => s + l.normalFareThb, 0);

  return {
    id: `${originId}>${destinationId}:${strategy}`,
    strategy,
    stationPath,
    legs,
    transfers,
    totalStops: legs.reduce((s, l) => s + l.stops, 0),
    totalDurationMin,
    exceeds3Hours,
    allTransfersOfficial17OrPaid: transfers.every((t) => t.isOfficial17Interchange || !t.exitRequired),
    isPurePurpleOrRed: legs.length > 0 && legs.every((l) => l.isPurpleOrRed),
    hasPurpleOrRedSegment: legs.some((l) => l.isPurpleOrRed),
    normalFareOneWayThb: normalFare,
    cap17To45OneWayThb: capFareOneWay(legs, transfers, exceeds3Hours),
    flat40DayNonEligibleExtraOneWayThb: normalFare - purpleRedFare,
    flat40DayPurpleRedNormalOneWayThb: purpleRedFare,
  };
}

const STRATEGIES: Strategy[] = ["fastest", "fewest_transfers", "lowest_normal_fare"];

export function findRoutes(
  originId: string,
  destinationId: string,
  network: NetworkData = NETWORK,
  options: RouteOptions = {},
): ComputedRoute[] {
  const stations = new Map(network.stations.map((s) => [s.id, s]));
  const origin = stations.get(originId);
  if (!origin || !stations.has(destinationId)) return [];

  if (originId === destinationId) {
    return [{
      id: `${originId}>${destinationId}:fastest`,
      strategy: "fastest",
      stationPath: [originId],
      legs: [],
      transfers: [],
      totalStops: 0,
      totalDurationMin: 0,
      exceeds3Hours: false,
      allTransfersOfficial17OrPaid: true,
      isPurePurpleOrRed: false,
      hasPurpleOrRedSegment: false,
      normalFareOneWayThb: 0,
      cap17To45OneWayThb: 0,
      flat40DayNonEligibleExtraOneWayThb: 0,
      flat40DayPurpleRedNormalOneWayThb: 0,
    }];
  }

  const max = Math.max(1, options.maxAlternatives ?? 3);
  const graph = buildGraph(network);
  const operatorOf = new Map(network.lines.map((l) => [l.id, l.operator]));
  const starts = origin.lines.map((l) => key(originId, l));
  const routes: ComputedRoute[] = [];
  const seen = new Set<string>();

  for (const strategy of STRATEGIES) {
    if (routes.length >= max) break;
    const path = dijkstra(graph, starts, destinationId, weightFor(strategy, operatorOf));
    if (!path) continue;
    const route = buildRoute(path, originId, destinationId, strategy, network);
    const sig = route.legs.map((l) => l.lineId).join(",") + "|" + route.stationPath.join(",");
    if (seen.has(sig)) continue;
    seen.add(sig);
    routes.push(route);
  }
  return routes;
}
