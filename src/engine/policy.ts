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

  let breakevenNoteTh: string;
  let breakevenNoteEn: string;
  const ptsDay = schemes.flat_40_day.dailyAvgThb;
  if (best === "flat_40_day") {
    breakevenNoteTh = `เหมาจ่ายคุ้มเมื่อค่าโดยสารปกติของสายสีม่วง/สายสีแดงรวมกันเกิน ${baht(dailyFlatCap(i.passengerType))} บาทต่อวัน (ตอนนี้ของคุณเฉลี่ยวันละประมาณ ${baht(schemes.normal.dailyAvgThb)} บาท) ถ้าต้องต่อสายอื่นบ่อย ลองเทียบกับสิทธิ 17–45 บาท`;
    breakevenNoteEn = `The daily flat fare pays off once Purple/Red fares exceed ${baht(dailyFlatCap(i.passengerType))} THB a day (you average about ${baht(schemes.normal.dailyAvgThb)} THB). If you often change to other lines, compare it with the 17–45 THB benefit.`;
  } else if (best === "cap_17_45") {
    breakevenNoteTh = `สิทธิ 17–45 บาทคุ้มเมื่อเดินทางไกลหรือต่อหลายสาย เพราะจ่ายไม่เกิน 45 บาทต่อเที่ยว ถ้านั่งสายสีม่วง/สายสีแดงอย่างเดียวหลายเที่ยวต่อวัน เหมาจ่าย 40 บาทอาจถูกกว่า (ตอนนี้เหมาจ่ายเฉลี่ยวันละประมาณ ${baht(ptsDay)} บาท)`;
    breakevenNoteEn = `The 17–45 THB benefit pays off on long or multi-line trips (max 45 THB per trip). If you ride only Purple/Red several times a day, the 40 THB daily fare may be cheaper (it averages about ${baht(ptsDay)} THB a day for you).`;
  } else {
    breakevenNoteTh = "ถ้าเดินทางไกลขึ้น หรือต่อหลายสายมากขึ้น สิทธิ 17–45 บาทจะเริ่มคุ้ม ลองเพิ่มเที่ยวหรือเปลี่ยนสถานีเพื่อเทียบดู";
    breakevenNoteEn = "If you travel further or change lines more, the 17–45 THB benefit starts to pay off. Try other stations to compare.";
  }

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
