/**
 * 2570 policy calculator: compares normal fare, 17–45 THB cap and 40 THB/day (Purple/Red).
 *
 * Conventions (documented here, tested in tests/engine):
 * - Concessions are applied per leg to its marginal normal fare. Senior = ceil(50%),
 *   student = round(fare × 0.7) on BTS Green and round(fare × 0.9) on MRT Blue.
 * - The 17–45 scheme never costs more than the passenger's own normal fare.
 * - The 40 THB/day cap is shared by all Purple/Red rides across all trips on the same day;
 *   other lines are always full normal fare. Weekly schedule: day d includes every trip with
 *   daysPerWeek >= d, so all three schemes use exactly the same week.
 */

import faresJson from "../data/fares-2569.json";
import policyJson from "../data/policy-2570.json";
import { POLICY_2570 } from "../contracts/defaults";
import type {
  CardType,
  CommuterProfile,
  ComputedRoute,
  NetworkData,
  OperatorFareSummary,
  PassengerType,
  RecommendationVerdict,
  RuleCheckItem,
  SchemeCostSummary,
  SchemeId,
  TripComparisonBreakdown,
  TripPattern,
} from "../contracts/types";
import { capFareOneWay } from "./fares";
import {
  OPERATOR_NAMES,
  SCHEME_NAMES,
  baht,
  cardChecks,
  checks,
  concessionCheck,
  isEmvCard,
} from "./copy";
import { NETWORK } from "./network";
import { findRoutes } from "./router";

// ---------------------------------------------------------------- per-trip costs

interface OneWayCosts {
  normal: number;
  cap: number;
  purpleRed: number;
  extra: number;
}

function personalLegFare(fare: number, group: string, p: PassengerType): number {
  switch (p) {
    case "child_under_7":
    case "disabled":
      return 0;
    case "senior":
      return Math.ceil(fare * policyJson.concessions.senior.discountRate);
    case "student": {
      const f = (policyJson.concessions.student.factorByColorGroup as Record<string, number>)[group];
      return f === undefined ? fare : Math.round(fare * f);
    }
    default:
      return fare;
  }
}

export function oneWayCosts(
  route: ComputedRoute,
  passengerType: PassengerType,
  transferBreakOver30Min = false,
): OneWayCosts {
  let purpleRed = 0;
  let extra = 0;
  for (const leg of route.legs) {
    const fare = personalLegFare(leg.normalFareThb, leg.colorGroup, passengerType);
    if (leg.isPurpleOrRed) purpleRed += fare;
    else extra += fare;
  }
  const normal = purpleRed + extra;
  const capAdult = capFareOneWay(route.legs, route.transfers, route.exceeds3Hours, {
    transferBreakOver30Min,
  });
  return { normal, cap: Math.min(normal, capAdult), purpleRed, extra };
}

export function dailyFlatCap(p: PassengerType): number {
  if (p === "child_under_7" || p === "disabled") return 0;
  return p === "student" ? POLICY_2570.flatDayStudentThb : POLICY_2570.flatDayGeneralThb;
}

function routeWarnings(
  route: ComputedRoute,
  costs: OneWayCosts,
  transferBreakOver30Min: boolean,
): RuleCheckItem[] {
  const out: RuleCheckItem[] = [];
  if (route.stationPath.length < 2) out.push(checks.sameOd());
  if (route.exceeds3Hours) out.push(checks.time3h());
  const exits = route.transfers.filter((t) => t.exitRequired);
  if (transferBreakOver30Min && exits.length > 0) out.push(checks.time30());
  if (exits.some((t) => !t.isOfficial17Interchange)) out.push(checks.nonOfficial());
  if (exits.some((t) => t.isOfficial17Interchange)) out.push(checks.official17());
  if (costs.purpleRed > 0 && costs.extra > 0) out.push(checks.outsideFullPrice());
  return out;
}

interface TripEval {
  breakdown: TripComparisonBreakdown;
  rides: number;
  days: number;
  costs: OneWayCosts;
  route: ComputedRoute | null;
}

function evaluateTrip(
  trip: TripPattern,
  passengerType: PassengerType,
  network: NetworkData,
): TripEval {
  const names = new Map(network.stations.map((s) => [s.id, s.nameTh]));
  const routes = findRoutes(trip.originId, trip.destinationId, network);
  const idx = Math.min(Math.max(0, trip.selectedRouteIndex ?? 0), Math.max(0, routes.length - 1));
  const route = routes[idx] ?? null;
  const days = Math.min(7, Math.max(1, Math.round(trip.daysPerWeek)));
  const rides = trip.roundTrip ? 2 : 1;
  const break30 = trip.viaTransferBreakOver30Min === true;
  const costs: OneWayCosts = route
    ? oneWayCosts(route, passengerType, break30)
    : { normal: 0, cap: 0, purpleRed: 0, extra: 0 };
  const cap = dailyFlatCap(passengerType);
  const dailyFlat = Math.min(rides * costs.purpleRed, cap) + rides * costs.extra;
  const month = (daily: number) => Math.round(daily * days * POLICY_2570.weeksPerMonth);

  return {
    rides, days, costs, route,
    breakdown: {
      tripId: trip.id,
      label: trip.label ?? `${names.get(trip.originId) ?? trip.originId} → ${names.get(trip.destinationId) ?? trip.destinationId}`,
      originId: trip.originId,
      destinationId: trip.destinationId,
      roundTrip: trip.roundTrip,
      daysPerWeek: days,
      routes,
      selectedRoute: route,
      oneWayNormalThb: costs.normal,
      oneWayCap17To45Thb: costs.cap,
      oneWayFlat40ExtraThb: costs.extra,
      dailyNormalThb: rides * costs.normal,
      dailyCap17To45Thb: rides * costs.cap,
      dailyFlat40DayThb: dailyFlat,
      monthlyNormalThb: month(rides * costs.normal),
      monthlyCap17To45Thb: month(rides * costs.cap),
      monthlyFlat40DayThb: month(dailyFlat),
      warnings: route ? routeWarnings(route, costs, break30) : [],
    },
  };
}

/** Evaluate one already-computed route as a default 5-day round trip. */
export function evaluateRoute(
  route: ComputedRoute,
  passengerType: PassengerType,
  cardType: CardType,
  options?: { transferBreakOver30Min?: boolean; network?: NetworkData },
): TripComparisonBreakdown {
  const network = options?.network ?? NETWORK;
  const break30 = options?.transferBreakOver30Min === true;
  const names = new Map(network.stations.map((s) => [s.id, s.nameTh]));
  const originId = route.stationPath[0] ?? "";
  const destinationId = route.stationPath[route.stationPath.length - 1] ?? "";
  const costs = oneWayCosts(route, passengerType, break30);
  const rides = 2;
  const days = 5;
  const capDay = dailyFlatCap(passengerType);
  const dailyFlat = Math.min(rides * costs.purpleRed, capDay) + rides * costs.extra;
  const month = (daily: number) => Math.round(daily * days * POLICY_2570.weeksPerMonth);
  const cardBlockers = isEmvCard(cardType) ? [] : cardChecks(cardType);
  return {
    tripId: route.id,
    label: `${names.get(originId) ?? originId} → ${names.get(destinationId) ?? destinationId}`,
    originId,
    destinationId,
    roundTrip: true,
    daysPerWeek: days,
    routes: [route],
    selectedRoute: route,
    oneWayNormalThb: costs.normal,
    oneWayCap17To45Thb: costs.cap,
    oneWayFlat40ExtraThb: costs.extra,
    dailyNormalThb: rides * costs.normal,
    dailyCap17To45Thb: rides * costs.cap,
    dailyFlat40DayThb: dailyFlat,
    monthlyNormalThb: month(rides * costs.normal),
    monthlyCap17To45Thb: month(rides * costs.cap),
    monthlyFlat40DayThb: month(dailyFlat),
    warnings: [...cardBlockers, ...routeWarnings(route, costs, break30)],
  };
}

// ---------------------------------------------------------------- profile verdict

const PRIORITY: Record<SchemeId, number> = { normal: 0, cap_17_45: 1, flat_40_day: 2 };

function dedupeByCode(items: RuleCheckItem[]): RuleCheckItem[] {
  const seen = new Set<string>();
  return items.filter((i) => {
    const k = `${i.code}|${i.severity}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function summarize(
  schemeId: SchemeId,
  eligible: boolean,
  weekly: number,
  weeklyNormal: number,
  activeDays: number,
): SchemeCostSummary {
  const monthly = Math.round(weekly * POLICY_2570.weeksPerMonth);
  const yearly = Math.round(weekly * POLICY_2570.weeksPerYear);
  const normalMonthly = Math.round(weeklyNormal * POLICY_2570.weeksPerMonth);
  const normalYearly = Math.round(weeklyNormal * POLICY_2570.weeksPerYear);
  return {
    schemeId,
    nameTh: SCHEME_NAMES[schemeId].th,
    nameEn: SCHEME_NAMES[schemeId].en,
    eligible,
    dailyAvgThb: Math.round(weekly / Math.max(1, activeDays)),
    weeklyThb: weekly,
    monthlyThb: monthly,
    yearlyThb: yearly,
    upfrontEmvMonthlyThb: normalMonthly,
    cashbackMonthlyThb: schemeId === "normal" ? 0 : Math.max(0, normalMonthly - monthly),
    savingsVsNormalMonthlyThb: normalMonthly - monthly,
    savingsVsNormalYearlyThb: normalYearly - yearly,
  };
}

export function evaluateProfile(
  profile: CommuterProfile,
  network: NetworkData = NETWORK,
): RecommendationVerdict {
  const { passengerType, cardType } = profile;
  const emvReady = isEmvCard(cardType);
  const trips = profile.trips.map((t) => evaluateTrip(t, passengerType, network));
  const flatCap = dailyFlatCap(passengerType);

  let wNormal = 0;
  let wCap = 0;
  let wFlat = 0;
  for (let d = 1; d <= 7; d++) {
    const active = trips.filter((t) => t.days >= d);
    const pr = active.reduce((s, t) => s + t.rides * t.costs.purpleRed, 0);
    const extra = active.reduce((s, t) => s + t.rides * t.costs.extra, 0);
    wNormal += active.reduce((s, t) => s + t.rides * t.costs.normal, 0);
    wCap += active.reduce((s, t) => s + t.rides * t.costs.cap, 0);
    wFlat += Math.min(pr, flatCap) + extra;
  }
  const activeDays = Math.max(1, ...trips.map((t) => t.days));
  const hasRoutes = trips.some((t) => t.route && t.route.legs.length > 0);
  const hasPurpleRed = trips.some((t) => t.costs.purpleRed > 0);

  const schemes: Record<SchemeId, SchemeCostSummary> = {
    normal: summarize("normal", true, wNormal, wNormal, activeDays),
    cap_17_45: summarize("cap_17_45", hasRoutes, hasRoutes ? wCap : wNormal, wNormal, activeDays),
    flat_40_day: summarize("flat_40_day", hasPurpleRed, hasPurpleRed ? wFlat : wNormal, wNormal, activeDays),
  };

  // Rank eligible schemes: cheapest weekly cost; ties prefer not registering, then 17–45.
  const ranked = (Object.keys(schemes) as SchemeId[])
    .filter((id) => schemes[id].eligible)
    .sort((a, b) => schemes[a].weeklyThb - schemes[b].weeklyThb || PRIORITY[a] - PRIORITY[b]);
  const best = ranked[0];
  const second = ranked[1] ?? best;
  const bestS = schemes[best];
  const secondS = schemes[second];
  const gapMonthly = secondS.monthlyThb - bestS.monthlyThb;

  let confidence: RecommendationVerdict["confidence"];
  if (best === "normal" && passengerType !== "general") confidence = "concession_wins";
  else if (secondS.weeklyThb === bestS.weeklyThb) confidence = "tie";
  else if (gapMonthly <= policyJson.closeVerdictMonthlyThb) confidence = "close";
  else confidence = "clear";

  const savingsNormalMonthly = bestS.savingsVsNormalMonthlyThb;
  const text = verdictText({
    best, second, confidence, passengerType, schemes, savingsNormalMonthly, gapMonthly, emvReady,
    primary: primaryTrip(trips), flatCap,
  });

  const ruleChecks = dedupeByCode([
    ...cardChecks(cardType),
    checks.oneSwitch(),
    ...(concessionCheck(passengerType) ? [concessionCheck(passengerType)!] : []),
    ...(hasPurpleRed ? [checks.purpleRedOnly()] : []),
    ...trips.flatMap((t) => t.breakdown.warnings),
  ]);

  return {
    recommendedScheme: best,
    runnerUpScheme: second,
    confidence,
    ...text,
    monthlySavingsVsSecondBestThb: gapMonthly,
    yearlySavingsVsSecondBestThb: secondS.yearlyThb - bestS.yearlyThb,
    monthlySavingsVsNormalThb: savingsNormalMonthly,
    yearlySavingsVsNormalThb: bestS.savingsVsNormalYearlyThb,
    emvReady,
    schemes,
    tripBreakdowns: trips.map((t) => t.breakdown),
    ruleChecks,
  };
}

// ---------------------------------------------------------------- copy

interface TextInput {
  best: SchemeId;
  second: SchemeId;
  confidence: RecommendationVerdict["confidence"];
  passengerType: PassengerType;
  schemes: Record<SchemeId, SchemeCostSummary>;
  savingsNormalMonthly: number;
  gapMonthly: number;
  emvReady: boolean;
  /** The trip that drives most of the weekly spend; the break-even note talks about it. */
  primary: TripEval | null;
  flatCap: number;
}

/** The routed trip with the largest weekly normal-fare spend. */
function primaryTrip(trips: TripEval[]): TripEval | null {
  let best: TripEval | null = null;
  let bestSpend = -1;
  for (const t of trips) {
    if (!t.route || t.route.legs.length === 0) continue;
    const spend = t.rides * t.days * t.costs.normal;
    if (spend > bestSpend) { best = t; bestSpend = spend; }
  }
  return best;
}

const MAX_RIDES_PER_DAY = 10;

/**
 * Smallest number of one-way rides per day on this trip at which the 40 (30) THB day pass
 * becomes strictly cheaper than `perRide` (the 17–45 fare or the normal fare). Rides on other
 * lines cost the same under both, so only the Purple/Red part matters. `null` = never (within
 * a realistic 10 rides a day).
 */
export function flatBreakevenRides(
  costs: { purpleRed: number; extra: number },
  perRide: number,
  flatCap: number,
): number | null {
  if (costs.purpleRed <= 0) return null;
  for (let k = 1; k <= MAX_RIDES_PER_DAY; k++) {
    if (Math.min(k * costs.purpleRed, flatCap) + k * costs.extra < k * perRide) return k;
  }
  return null;
}

interface BreakevenNote {
  breakevenNoteTh: string;
  breakevenNoteEn: string;
}

/**
 * Concrete, personal break-even note. The choice between the day pass and the 17–45 benefit
 * depends on rides per day (the day pass is per day; days per week only scale the gap), so the
 * note states the exact rides/day threshold for the commuter's own trip plus the yearly Baht gap.
 */
function breakevenNote(i: TextInput): BreakevenNote {
  const { best, schemes, primary: t, flatCap } = i;
  if (!t || !t.route) {
    return {
      breakevenNoteTh: "เลือกสถานีต้นทางและปลายทางก่อน แล้วจะบอกได้ว่าต้องนั่งกี่เที่ยวต่อวันสิทธิถึงจะคุ้ม",
      breakevenNoteEn: "Pick your stations first to see how many rides a day make a benefit pay off.",
    };
  }
  const c = t.costs;
  const rides = t.rides;
  const prDaily = rides * c.purpleRed;
  const extraDaily = rides * c.extra;
  const yearGap = (a: SchemeId, b: SchemeId) => schemes[a].yearlyThb - schemes[b].yearlyThb;
  const kVsCap = flatBreakevenRides(c, c.cap, flatCap);
  const kVsNormal = flatBreakevenRides(c, c.normal, flatCap);

  // Only mention a discount when it actually changed the price shown.
  const discounted = (personal: number, adult: number) => personal !== adult;
  const discTh = (on: boolean) => (on ? " (หลังหักส่วนลดของคุณแล้ว)" : "");
  const discEn = (on: boolean) => (on ? " (after your discount)" : "");
  const prDisc = discounted(c.purpleRed, t.route.flat40DayPurpleRedNormalOneWayThb);
  const allDisc = discounted(c.normal, t.route.normalFareOneWayThb);

  const nowTh = `ตอนนี้คุณนั่ง ${rides} เที่ยวต่อวัน`;
  const nowEn = `you ride ${rides} time${rides > 1 ? "s" : ""} a day now`;
  const fromRidesTh = (k: number) => (k === 1 ? "แค่นั่งเที่ยวเดียวต่อวัน" : `นั่งตั้งแต่ ${k} เที่ยวต่อวันขึ้นไป`);
  const fromRidesEn = (k: number) => (k === 1 ? "Even a single ride a day" : `Riding ${k} times a day`);

  if (best === "flat_40_day") {
    const gap = yearGap("cap_17_45", "flat_40_day");
    let th = `สายสีม่วง/สายสีแดงของคุณปกติวันละ ${baht(prDaily)} บาท${discTh(prDisc)} แต่ถ้าเหมาจ่ายจะจ่ายแค่ ${baht(flatCap)} บาท`;
    let en = `Your Purple/Red rides normally cost ${baht(prDaily)} THB a day${discEn(prDisc)}, but the day pass is just ${baht(flatCap)} THB.`;
    if (kVsCap !== null) {
      th += ` ${fromRidesTh(kVsCap)}ก็ถูกกว่าสิทธิ 17–45 บาทแล้ว (${nowTh})`;
      en += ` ${fromRidesEn(kVsCap)} already beats the 17–45 THB benefit (${nowEn}).`;
    }
    if (gap > 0) {
      th += ` ทั้งปีถูกกว่าสิทธิ 17–45 บาทประมาณ ${baht(gap)} บาท`;
      en += ` Over a year that is about ${baht(gap)} THB less than the 17–45 THB benefit.`;
    }
    if (extraDaily > 0) {
      th += ` (ช่วงที่นั่งสายอื่นวันละ ${baht(extraDaily)} บาท ยังต้องจ่ายตามปกติ)`;
      en += ` (The ${baht(extraDaily)} THB a day on other lines is still charged as usual.)`;
    }
    return { breakevenNoteTh: th, breakevenNoteEn: en };
  }

  if (best === "cap_17_45") {
    if (schemes.flat_40_day.eligible) {
      // Why the per-trip cap beats the day pass, e.g. Purple + Blue commuters.
      const parts: [string, string][] = [];
      if (extraDaily > 0) {
        parts.push([
          `ทริปของคุณมีช่วงนอกสายสีม่วง/สายสีแดงวันละ ${baht(extraDaily)} บาทที่เหมาจ่ายไม่ช่วยลด แต่สิทธิ 17–45 บาทคิดรวมทั้งทริปไม่เกิน 45 บาทต่อเที่ยว`,
          `Your trip has ${baht(extraDaily)} THB a day outside Purple/Red that the day pass does not cover, while the 17–45 THB benefit caps the whole trip at 45 THB.`,
        ]);
      } else {
        parts.push([
          "สิทธิ 17–45 บาทคิดไม่เกิน 45 บาทต่อเที่ยว ซึ่งถูกกว่าเหมาจ่ายสำหรับการเดินทางของคุณ",
          "The 17–45 THB benefit caps each trip at 45 THB, which is cheaper than the day pass for your travel.",
        ]);
      }
      if (kVsCap !== null && kVsCap > rides) {
        parts.push([
          `เหมาจ่าย ${baht(flatCap)} บาทจะถูกกว่าก็ต่อเมื่อนั่งตั้งแต่ ${kVsCap} เที่ยวต่อวัน (${nowTh})`,
          `The ${baht(flatCap)} THB day pass would only win from ${kVsCap} rides a day (${nowEn}).`,
        ]);
      }
      const gap = yearGap("flat_40_day", "cap_17_45");
      if (gap > 0) {
        parts.push([
          `ทั้งปีถูกกว่าเหมาจ่ายประมาณ ${baht(gap)} บาท`,
          `Over a year it is about ${baht(gap)} THB cheaper than the day pass.`,
        ]);
      }
      return {
        breakevenNoteTh: parts.map((p) => p[0]).join(" "),
        breakevenNoteEn: parts.map((p) => p[1]).join(" "),
      };
    }
    // No Purple/Red: compare with paying normally. Every travel day saves, so the break-even
    // point is a single day a week.
    const perRideSave = c.normal - c.cap;
    let th = `ปกติเที่ยวละ ${baht(c.normal)} บาท${discTh(allDisc)} ใช้สิทธิแล้วจ่ายจริง ${baht(c.cap)} บาท`;
    let en = `Normally ${baht(c.normal)} THB per ride${discEn(allDisc)}; with the benefit you pay ${baht(c.cap)} THB.`;
    const oneDayYear = Math.round(rides * perRideSave * POLICY_2570.weeksPerYear);
    if (perRideSave > 0) {
      th += ` ลดเที่ยวละ ${baht(perRideSave)} บาท แค่เดินทางสัปดาห์ละ 1 วันก็ประหยัดได้ปีละประมาณ ${baht(oneDayYear)} บาท`;
      en += ` That is ${baht(perRideSave)} THB off every ride — even 1 day a week saves about ${baht(oneDayYear)} THB a year.`;
    }
    return { breakevenNoteTh: th, breakevenNoteEn: en };
  }

  // Normal fare is already the cheapest (ties prefer not registering).
  let th = `ค่าโดยสารของคุณเที่ยวละ ${baht(c.normal)} บาท${discTh(allDisc)} ยังไม่ถึง 45 บาท สิทธิ 17–45 บาทจึงยังไม่ช่วยลด`;
  let en = `Your fare is ${baht(c.normal)} THB per ride${discEn(allDisc)}, under 45 THB, so the 17–45 THB benefit does not lower it yet.`;
  if (kVsNormal !== null) {
    th += ` ส่วนเหมาจ่าย ${baht(flatCap)} บาทจะเริ่มคุ้มเมื่อนั่งสายสีม่วง/สายสีแดงตั้งแต่ ${kVsNormal} เที่ยวต่อวัน (${nowTh})`;
    en += ` The ${baht(flatCap)} THB day pass starts to pay off from ${kVsNormal} Purple/Red rides a day (${nowEn}).`;
  } else if (c.purpleRed <= 0) {
    th += " จะเริ่มคุ้มเมื่อเที่ยวหนึ่งแพงเกิน 45 บาท หรือต้องต่อรถข้ามสาย";
    en += " It starts to pay off once a ride costs more than 45 THB or you change between lines.";
  }
  return { breakevenNoteTh: th, breakevenNoteEn: en };
}

function verdictText(i: TextInput) {
  const { best, second, schemes, savingsNormalMonthly: save, gapMonthly: gap } = i;
  const sName = SCHEME_NAMES[best];
  const rName = SCHEME_NAMES[second];
  const bestS = schemes[best];
  const cardNoteTh = i.emvReady ? "" : " (ต้องเปลี่ยนเป็นบัตรแตะจ่ายก่อนจึงจะได้สิทธิ)";
  const cardNoteEn = i.emvReady ? "" : " (switch to a contactless card first)";

  if (i.passengerType === "child_under_7" || i.passengerType === "disabled") {
    return {
      headlineTh: "โดยสารฟรี ไม่ต้องเลือกสิทธิเพิ่ม",
      headlineEn: "Rides are free — no need to pick a benefit",
      reasonTh: "สิทธิของคุณโดยสารฟรีทุกสายอยู่แล้ว จึงไม่มีค่าโดยสารที่ต้องเปรียบเทียบ",
      reasonEn: "You already ride free on every line, so there is no fare to compare.",
      breakevenNoteTh: "ไม่มีจุดคุ้มทุน เพราะค่าโดยสารเป็น 0 บาท",
      breakevenNoteEn: "No break-even point — the fare is 0 THB.",
    };
  }

  let headlineTh: string;
  let headlineEn: string;
  if (best === "normal") {
    headlineTh = i.passengerType === "general"
      ? "จ่ายตามปกติก็คุ้มแล้ว ไม่ต้องเลือกสิทธิเพิ่ม"
      : "ส่วนลดของคุณคุ้มอยู่แล้ว ไม่ต้องเลือกสิทธิเพิ่ม";
    headlineEn = "Normal fare is already the best deal — no benefit needed";
  } else {
    headlineTh = `${sName.th} คุ้มที่สุด ประหยัดประมาณ ${baht(save)} บาทต่อเดือน${cardNoteTh}`;
    headlineEn = `${sName.en} is your best deal — save about ${baht(save)} THB per month${cardNoteEn}`;
  }

  let reasonTh: string;
  let reasonEn: string;
  if (best === "normal") {
    reasonTh = `เดือนละประมาณ ${baht(bestS.monthlyThb)} บาท เท่ากับหรือถูกกว่าสิทธิอื่น จึงยังไม่จำเป็นต้องลงทะเบียน`;
    reasonEn = `About ${baht(bestS.monthlyThb)} THB per month, equal to or cheaper than the other benefits, so no registration is needed.`;
  } else {
    const normalM = schemes.normal.monthlyThb;
    reasonTh = `จ่ายปกติเดือนละประมาณ ${baht(normalM)} บาท ถ้าใช้ ${sName.th} จะเหลือประมาณ ${baht(bestS.monthlyThb)} บาท` +
      (second !== "normal" && gap > 0 ? ` และถูกกว่า ${rName.th} อีกประมาณ ${baht(gap)} บาทต่อเดือน` : "");
    reasonEn = `Normal fares cost about ${baht(normalM)} THB per month; with ${sName.en} about ${baht(bestS.monthlyThb)} THB.` +
      (second !== "normal" && gap > 0 ? ` That is also about ${baht(gap)} THB per month cheaper than ${rName.en}.` : "");
  }

  const { breakevenNoteTh, breakevenNoteEn } = breakevenNote(i);
  return { headlineTh, headlineEn, reasonTh, reasonEn, breakevenNoteTh, breakevenNoteEn };
}

// ---------------------------------------------------------------- fare table summary

export function getNormalFareTableSummary(): OperatorFareSummary[] {
  const T = faresJson.tables;
  const g = T.green;
  const range: Record<keyof typeof OPERATOR_NAMES, [number, number]> = {
    BTSC: [g.coreByHops[0], g.coreAndExtensionMaxThb],
    BTSC_GOLD: [T.gold.flatThb, T.gold.flatThb],
    BEM: [T.purple.byStops[0], faresJson.bluePurpleThroughFare.maxThb],
    EBM: [T.yellow.base, T.yellow.max],
    NBM: [T.pink.base, T.pink.max],
    SRTET: [T.red.byStops[0], T.red.byStops[T.red.byStops.length - 1]],
    AERA1: [T.arl.base, T.arl.max],
  };
  return (Object.keys(OPERATOR_NAMES) as (keyof typeof OPERATOR_NAMES)[]).map((operator) => ({
    operator,
    nameTh: OPERATOR_NAMES[operator].th,
    nameEn: OPERATOR_NAMES[operator].en,
    linesTh: OPERATOR_NAMES[operator].linesTh,
    minFareThb: range[operator][0],
    maxFareThb: range[operator][1],
    noteTh: OPERATOR_NAMES[operator].noteTh,
    noteEn: OPERATOR_NAMES[operator].noteEn,
  }));
}
