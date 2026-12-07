/**
 * Normal fare rules (2569) and the 17–45 THB merged-trip calculation.
 * Pure functions over RouteLeg / TransferStep so the router and policy can share them.
 */

import faresJson from "../data/fares-2569.json";
import policyJson from "../data/policy-2570.json";
import { BTS_CORE_STATIONS } from "../contracts/defaults";
import type { ColorGroup, RouteLeg, TransferStep } from "../contracts/types";

type Stepped = { base: number; step: number; max: number };

const T = faresJson.tables;
const PURPLE_BLUE = faresJson.bluePurpleThroughFare;

/** Fare from a by-stops table. 0 stops = 0 THB, beyond the table = last value. */
function tableFare(byStops: readonly number[], stops: number): number {
  if (stops <= 0) return 0;
  return byStops[Math.min(stops, byStops.length) - 1];
}

function steppedFare(p: Stepped, stops: number): number {
  if (stops <= 0) return 0;
  return Math.min(p.base + p.step * (stops - 1), p.max);
}

/** Minimum (boarding) fare of a colour group — the part waived at official interchanges. */
export function entryFeeThb(group: ColorGroup): number {
  return T[group].entryFeeThb;
}

/** BTS Green fare for the unique stations ridden on one continuous paid-area run. */
function greenFare(stationIds: readonly string[]): number {
  const unique = new Set(stationIds);
  let core = 0;
  for (const id of unique) if (BTS_CORE_STATIONS.has(id)) core++;
  const ext = unique.size - core;
  const g = T.green;
  if (unique.size < 2) return 0;
  if (ext === 0) return g.coreByHops[Math.min(core - 1, g.coreByHops.length - 1)];
  // Extension-only or single-hop across the core boundary (e.g. E9->E10, N8->N9) uses BMA distance table.
  if (core <= 1) return tableFare(g.extensionByStops, unique.size - 1);
  const coreFare = g.coreByHops[Math.min(core - 1, g.coreByHops.length - 1)];
  const extFare = tableFare(g.extensionByStops, ext);
  return Math.min(coreFare + extFare, g.coreAndExtensionMaxThb);
}

/** Normal fare of a run of consecutive legs paid in one fare system. */
export function runFare(legs: readonly RouteLeg[]): number {
  if (legs.length === 0) return 0;
  const stops = (g: ColorGroup) =>
    legs.filter((l) => l.colorGroup === g).reduce((s, l) => s + l.stops, 0);
  const hasBlue = legs.some((l) => l.colorGroup === "blue");
  const hasPurple = legs.some((l) => l.colorGroup === "purple");
  if (hasBlue && hasPurple) {
    const through =
      tableFare(T.purple.byStops, stops("purple")) +
      tableFare(T.blue.byStops, stops("blue")) -
      PURPLE_BLUE.sharedEntryDiscountThb;
    return Math.min(through, PURPLE_BLUE.maxThb);
  }
  const group = legs[0].colorGroup;
  const totalStops = legs.reduce((s, l) => s + l.stops, 0);
  switch (group) {
    case "green":
      return greenFare(legs.flatMap((l) => l.stationIds));
    case "gold":
      return totalStops > 0 ? T.gold.flatThb : 0;
    case "blue":
      return tableFare(T.blue.byStops, totalStops);
    case "purple":
      return tableFare(T.purple.byStops, totalStops);
    case "red":
      return tableFare(T.red.byStops, totalStops);
    case "yellow":
      return steppedFare(T.yellow, totalStops);
    case "pink":
      return steppedFare(T.pink, totalStops);
    case "arl":
      return steppedFare(T.arl, totalStops);
  }
}

export interface FareRun {
  /** Index range [start, end) into route.legs. */
  start: number;
  end: number;
  group: ColorGroup;
  fare: number;
  entryFeeThb: number;
}

function canMerge(a: RouteLeg, b: RouteLeg, t: TransferStep | undefined): boolean {
  if (!t || t.exitRequired) return false;
  if (a.colorGroup === b.colorGroup) return true;
  const pair = new Set([a.colorGroup, b.colorGroup]);
  return pair.has("blue") && pair.has("purple");
}

/** Group consecutive legs that share one gate system into fare runs. */
export function buildFareRuns(
  legs: readonly RouteLeg[],
  transfers: readonly TransferStep[],
): FareRun[] {
  const runs: FareRun[] = [];
  let start = 0;
  for (let i = 1; i <= legs.length; i++) {
    if (i === legs.length || !canMerge(legs[i - 1], legs[i], transfers[i - 1])) {
      const slice = legs.slice(start, i);
      const group = slice[0].colorGroup;
      runs.push({ start, end: i, group, fare: runFare(slice), entryFeeThb: entryFeeThb(group) });
      start = i;
    }
  }
  return runs;
}

/**
 * Fill each leg's `normalFareThb` with its marginal share of the run fare, so legs always
 * sum to the route's normal fare. Returns the total.
 */
export function assignLegFares(legs: RouteLeg[], transfers: readonly TransferStep[]): number {
  let total = 0;
  for (const run of buildFareRuns(legs, transfers)) {
    let prev = 0;
    for (let i = run.start; i < run.end; i++) {
      const cumulative = runFare(legs.slice(run.start, i + 1));
      legs[i].normalFareThb = cumulative - prev;
      prev = cumulative;
    }
    total += run.fare;
  }
  return total;
}

export interface CapOptions {
  /** User says the transfer break is over 30 minutes: exit-required transfers split the trip. */
  transferBreakOver30Min?: boolean;
}

/**
 * Adult one-way fare under the 17–45 THB scheme.
 * Each "segment" (split at non-official or >30-min exit transfers) merges its runs — later runs
 * waive their boarding fee — and is capped at 45 THB. Never above the normal fare.
 */
export function capFareOneWay(
  legs: readonly RouteLeg[],
  transfers: readonly TransferStep[],
  exceeds3Hours: boolean,
  options: CapOptions = {},
): number {
  const runs = buildFareRuns(legs, transfers);
  const normal = runs.reduce((s, r) => s + r.fare, 0);
  if (exceeds3Hours || runs.length === 0) return normal;
  const maxThb = policyJson.schemes.cap_17_45.maxPerTripThb;
  let total = 0;
  let segment = 0;
  runs.forEach((run, i) => {
    if (i > 0) {
      const t = transfers[run.start - 1];
      const splits =
        t.exitRequired && (!t.isOfficial17Interchange || options.transferBreakOver30Min === true);
      if (splits) {
        total += Math.min(segment, maxThb);
        segment = run.fare;
        return;
      }
      segment += Math.max(0, run.fare - run.entryFeeThb);
      return;
    }
    segment = run.fare;
  });
  total += Math.min(segment, maxThb);
  return Math.min(total, normal);
}
