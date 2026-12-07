/**
 * Multi-strategy rail router over (stationId, lineId) states.
 *
 * Alternatives: after the three classic weightings, repeated searches penalise every rail segment
 * and interchange already used, pushing later searches onto other corridors. Candidates are then
 * de-duplicated by the lines they ride and kept only when a label ("fewest changes", "lowest
 * regular fare") is actually true for them, so the route chips never mislead.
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

/** Minimal binary min-heap of [priority, key] pairs (lazy deletion is handled by the caller). */
class MinHeap {
  private items: [number, string][] = [];
  get size() { return this.items.length; }
  push(item: [number, string]) {
    const h = this.items;
    h.push(item);
    for (let i = h.length - 1; i > 0;) {
      const p = (i - 1) >> 1;
      if (h[p][0] <= h[i][0]) break;
      [h[p], h[i]] = [h[i], h[p]];
      i = p;
    }
  }
  pop(): [number, string] | undefined {
    const h = this.items;
    const top = h[0];
    const last = h.pop();
    if (h.length > 0 && last) {
      h[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < h.length && h[l][0] < h[m][0]) m = l;
        if (r < h.length && h[r][0] < h[m][0]) m = r;
        if (m === i) break;
        [h[m], h[i]] = [h[i], h[m]];
        i = m;
      }
    }
    return top;
  }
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
  const heap = new MinHeap();
  for (const k of startKeys) {
    dist.set(k, 0);
    heap.push([0, k]);
  }

  while (heap.size > 0) {
    const [best, u] = heap.pop()!;
    if (done.has(u) || best > (dist.get(u) ?? Infinity)) continue;
    if (u.slice(0, u.indexOf("|")) === goalStationId) {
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
        heap.push([nd, e.to]);
      }
    }
  }
  return null;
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

/** Tuning for the corridor-penalisation pass that looks for genuinely different alternatives. */
const ALT = {
  /** Extra weight per previous use of a rail edge, as a fraction of its travel time. */
  railReuse: 1.5,
  /** Extra seconds per previous use of the same interchange. */
  transferReuse: 900,
  /** Base seconds added to every transfer so alternatives don't zig-zag across lines. */
  transferBase: 240,
  /** Penalised searches to run after the three strategy passes. */
  iterations: 8,
  /**
   * An alternative may take at most this many times the fastest route's duration, or this many
   * extra minutes, whichever is larger. The chip shows the minutes, so a slower-but-cheaper
   * route is a fair trade to offer; anything slower than that is noise.
   */
  maxDurationFactor: 2,
  maxExtraMin: 30,
} as const;

const railKey = (e: GraphEdge) =>
  e.fromStationId < e.toStationId
    ? `${e.fromStationId}~${e.toStationId}~${e.fromLineId}`
    : `${e.toStationId}~${e.fromStationId}~${e.fromLineId}`;
const transferKey = (e: GraphEdge) =>
  e.fromStationId < e.toStationId
    ? `${e.fromStationId}~${e.toStationId}`
    : `${e.toStationId}~${e.fromStationId}`;
const edgeUseKey = (e: GraphEdge) => (e.transfer ? `T:${transferKey(e)}` : `R:${railKey(e)}`);

function penalisedWeight(uses: ReadonlyMap<string, number>) {
  return (e: GraphEdge): number => {
    const n = uses.get(edgeUseKey(e)) ?? 0;
    if (e.transfer) return e.sec + ALT.transferBase + n * ALT.transferReuse;
    return e.sec * (1 + n * ALT.railReuse);
  };
}

/**
 * Two routes are the "same way to travel" when they ride the same lines in the same order.
 * Walking-only routes (e.g. a skywalk between two neighbouring stations) compare by stations.
 */
function corridorSignature(r: ComputedRoute): string {
  return r.legs.length > 0 ? r.legs.map((l) => l.lineId).join(">") : `walk:${r.stationPath.join(">")}`;
}

/** `a` is at least as good as `b` on time, changes and regular fare (so `b` adds nothing). */
function dominates(a: ComputedRoute, b: ComputedRoute): boolean {
  return (
    a.totalDurationMin <= b.totalDurationMin &&
    a.transfers.length <= b.transfers.length &&
    a.normalFareOneWayThb <= b.normalFareOneWayThb
  );
}

/**
 * Pick at most one route per label so every label is truthful within the returned set:
 * the fastest route keeps "fastest"; an alternative is "fewest_transfers" only when it changes
 * trains strictly less than the fastest route and no more than any other returned route, and
 * "lowest_normal_fare" only when its regular fare is strictly the lowest of all returned routes.
 */
function selectLabelled(fastest: ComputedRoute, pool: ComputedRoute[], max: number): ComputedRoute[] {
  const chosen: ComputedRoute[] = [{ ...fastest, strategy: "fastest" }];
  // Never offer a route the fastest one already beats on every count, and never one that is
  // quicker than "fastest" (possible by rounding), so that label stays true as well.
  const candidates = pool.filter(
    (r) => !dominates(fastest, r) && r.totalDurationMin >= fastest.totalDurationMin,
  );
  const pickBest = (
    strategy: Strategy,
    score: (r: ComputedRoute) => number,
    tie: (r: ComputedRoute) => number,
  ) => {
    if (chosen.length >= max) return;
    const kept = new Set(chosen.map((c) => c.id));
    const bestKept = Math.min(...chosen.map(score));
    const winner = candidates
      .filter((r) => !kept.has(r.id) && score(r) < bestKept)
      .sort((a, b) => score(a) - score(b) || tie(a) - tie(b))[0];
    if (winner) chosen.push({ ...winner, strategy });
  };
  pickBest("fewest_transfers", (r) => r.transfers.length, (r) => r.totalDurationMin);
  pickBest("lowest_normal_fare", (r) => r.normalFareOneWayThb, (r) => r.totalDurationMin);
  // Order matters: the fewest-changes winner is the minimum over *all* candidates, so the
  // cheaper route picked afterwards can tie it on changes but never beat it.
  return chosen.map((r) => ({ ...r, id: `${r.id.split(":")[0]}:${r.strategy}` }));
}

/** Results are pure for a given network and query, and the UI asks for the same pairs often. */
const routeCache = new WeakMap<NetworkData, Map<string, ComputedRoute[]>>();
const ROUTE_CACHE_LIMIT = 500;

export function findRoutes(
  originId: string,
  destinationId: string,
  network: NetworkData = NETWORK,
  options: RouteOptions = {},
): ComputedRoute[] {
  const max = Math.max(1, Math.floor(options.maxAlternatives ?? 3));
  let cache = routeCache.get(network);
  if (!cache) routeCache.set(network, (cache = new Map()));
  const cacheKey = `${originId}>${destinationId}#${max}`;
  const hit = cache.get(cacheKey);
  if (hit) return hit.slice();
  const routes = computeRoutes(originId, destinationId, network, max);
  if (cache.size >= ROUTE_CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  cache.set(cacheKey, routes);
  return routes.slice();
}

function computeRoutes(
  originId: string,
  destinationId: string,
  network: NetworkData,
  max: number,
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

  const graph = buildGraph(network);
  const operatorOf = new Map(network.lines.map((l) => [l.id, l.operator]));
  const starts = origin.lines.map((l) => key(originId, l));
  const pool = new Map<string, ComputedRoute>();
  const uses = new Map<string, number>();

  const consider = (path: GraphEdge[] | null, strategy: Strategy): ComputedRoute | null => {
    if (!path) return null;
    for (const e of path) uses.set(edgeUseKey(e), (uses.get(edgeUseKey(e)) ?? 0) + 1);
    const route = buildRoute(path, originId, destinationId, strategy, network);
    const sig = corridorSignature(route);
    const prev = pool.get(sig);
    // Same corridor found twice: keep the quicker variant.
    if (!prev || route.totalDurationMin < prev.totalDurationMin) {
      pool.set(sig, { ...route, id: `${route.id}#${sig}` });
    }
    return route;
  };

  // 1) The three classic weightings.
  const fastest = consider(dijkstra(graph, starts, destinationId, weightFor("fastest", operatorOf)), "fastest");
  if (!fastest) return [];
  if (max === 1) return [fastest];
  for (const strategy of STRATEGIES.slice(1)) {
    consider(dijkstra(graph, starts, destinationId, weightFor(strategy, operatorOf)), strategy);
  }
  // 2) Penalise every rail segment and interchange already used, so the next search is pushed
  //    onto a different corridor (iterative edge penalisation, a cheap stand-in for Yen's k-paths).
  for (let i = 0; i < ALT.iterations; i++) {
    if (!consider(dijkstra(graph, starts, destinationId, penalisedWeight(uses)), "fastest")) break;
  }

  const fastestSig = corridorSignature(fastest);
  const limitMin = Math.max(
    fastest.totalDurationMin * ALT.maxDurationFactor,
    fastest.totalDurationMin + ALT.maxExtraMin,
  );
  const alternatives = [...pool.entries()]
    .filter(([sig, r]) => sig !== fastestSig && !r.exceeds3Hours && r.totalDurationMin <= limitMin)
    .map(([, r]) => r);
  return selectLabelled({ ...fastest, id: `${fastest.id}#${fastestSig}` }, alternatives, max);
}
