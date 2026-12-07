/**
 * STUB BARREL — Replaced by Worker 1 (src/engine/**).
 * Keeps main compiling and testable before Worker 1 merges.
 */

import rawNetwork from "../data/network.json";
import { POLICY_2570 } from "../contracts/defaults";
import type {
  CardType,
  CommuterProfile,
  ComputedRoute,
  NetworkData,
  OperatorFareSummary,
  PassengerType,
  RecommendationVerdict,
  RouteOptions,
  TripComparisonBreakdown,
} from "../contracts/types";

export const NETWORK: NetworkData = rawNetwork as NetworkData;

export function findRoutes(
  _originId: string,
  _destinationId: string,
  _network: NetworkData = NETWORK,
  _options: RouteOptions = {},
): ComputedRoute[] {
  return [];
}

export function evaluateRoute(
  route: ComputedRoute,
  _passengerType: PassengerType,
  _cardType: CardType,
  _options?: { transferBreakOver30Min?: boolean; network?: NetworkData },
): TripComparisonBreakdown {
  return {
    tripId: "stub",
    label: "",
    originId: route.stationPath[0] ?? "",
    destinationId: route.stationPath[route.stationPath.length - 1] ?? "",
    roundTrip: true,
    daysPerWeek: 5,
    routes: [route],
    selectedRoute: route,
    oneWayNormalThb: route.normalFareOneWayThb,
    oneWayCap17To45Thb: route.cap17To45OneWayThb,
    oneWayFlat40ExtraThb: route.flat40DayNonEligibleExtraOneWayThb,
    dailyNormalThb: route.normalFareOneWayThb * 2,
    dailyCap17To45Thb: route.cap17To45OneWayThb * 2,
    dailyFlat40DayThb: 40,
    monthlyNormalThb: 0,
    monthlyCap17To45Thb: 0,
    monthlyFlat40DayThb: 0,
    warnings: [],
  };
}

export function evaluateProfile(
  profile: CommuterProfile,
  _network: NetworkData = NETWORK,
): RecommendationVerdict {
  const emvReady =
    profile.cardType === "emv_credit_debit" ||
    profile.cardType === "mangmoom_emv" ||
    profile.cardType === "mrt_emv";

  return {
    recommendedScheme: "cap_17_45",
    runnerUpScheme: "flat_40_day",
    confidence: "clear",
    headlineTh: "กำลังเตรียมระบบคำนวณค่าโดยสาร",
    headlineEn: "Fare calculation module loading",
    reasonTh: "เลือกสถานีต้นทางและปลายทางเพื่อเปรียบเทียบสิทธิ 17–45 บาท กับ 40 บาทตลอดวัน",
    reasonEn: "Select your origin and destination stations to compare 17–45 THB vs 40 THB/day.",
    breakevenNoteTh: "ระบบกำลังพร้อมคำนวณ",
    breakevenNoteEn: "Ready to calculate",
    monthlySavingsVsSecondBestThb: 0,
    yearlySavingsVsSecondBestThb: 0,
    monthlySavingsVsNormalThb: 0,
    yearlySavingsVsNormalThb: 0,
    emvReady,
    schemes: {
      normal: {
        schemeId: "normal",
        nameTh: "อัตราปกติ (ไม่ใช้สิทธิ)",
        nameEn: "Normal Fare",
        eligible: true,
        dailyAvgThb: 0,
        weeklyThb: 0,
        monthlyThb: 0,
        yearlyThb: 0,
        upfrontEmvMonthlyThb: 0,
        cashbackMonthlyThb: 0,
        savingsVsNormalMonthlyThb: 0,
        savingsVsNormalYearlyThb: 0,
      },
      cap_17_45: {
        schemeId: "cap_17_45",
        nameTh: "สิทธิ 17–45 บาท (8 สาย)",
        nameEn: "17–45 THB Cap (8 Lines)",
        eligible: true,
        dailyAvgThb: 0,
        weeklyThb: 0,
        monthlyThb: 0,
        yearlyThb: 0,
        upfrontEmvMonthlyThb: 0,
        cashbackMonthlyThb: 0,
        savingsVsNormalMonthlyThb: 0,
        savingsVsNormalYearlyThb: 0,
      },
      flat_40_day: {
        schemeId: "flat_40_day",
        nameTh: "เหมาจ่าย 40 บาท/วัน (ม่วง/แดง)",
        nameEn: "40 THB/Day (Purple/Red)",
        eligible: true,
        dailyAvgThb: 0,
        weeklyThb: 0,
        monthlyThb: 0,
        yearlyThb: 0,
        upfrontEmvMonthlyThb: 0,
        cashbackMonthlyThb: 0,
        savingsVsNormalMonthlyThb: 0,
        savingsVsNormalYearlyThb: 0,
      },
    },
    tripBreakdowns: [],
    ruleChecks: [],
  };
}

export function getNormalFareTableSummary(): OperatorFareSummary[] {
  return [];
}

export function getPolicyInfo() {
  return POLICY_2570;
}
