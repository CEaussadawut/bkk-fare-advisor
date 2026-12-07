import networkData from "../../src/data/network.json";
import type {
  CommuterProfile,
  NetworkData,
  RecommendationVerdict,
  SchemeCostSummary,
  SchemeId,
} from "../../src/contracts/types";

export const network = networkData as NetworkData;

export const profile: CommuterProfile = {
  passengerType: "general",
  cardType: "emv_credit_debit",
  trips: [
    { id: "t1", label: "บ้าน → ที่ทำงาน", originId: "N8", destinationId: "E9", roundTrip: true, daysPerWeek: 5 },
    { id: "t2", label: "ไปหาเพื่อน", originId: "N8", destinationId: "CEN", roundTrip: false, daysPerWeek: 2, viaTransferBreakOver30Min: true, selectedRouteIndex: 1 },
  ],
};

function scheme(id: SchemeId, monthly: number): SchemeCostSummary {
  return {
    schemeId: id,
    nameTh: id,
    nameEn: id,
    eligible: true,
    dailyAvgThb: monthly / 30,
    weeklyThb: monthly / 4.33,
    monthlyThb: monthly,
    yearlyThb: monthly * 12,
    upfrontEmvMonthlyThb: monthly,
    cashbackMonthlyThb: 0,
    savingsVsNormalMonthlyThb: 1500 - monthly,
    savingsVsNormalYearlyThb: (1500 - monthly) * 12,
  };
}

export const verdict: RecommendationVerdict = {
  recommendedScheme: "cap_17_45",
  runnerUpScheme: "normal",
  confidence: "clear",
  headlineTh: "x",
  headlineEn: "x",
  reasonTh: "x",
  reasonEn: "x",
  breakevenNoteTh: "x",
  breakevenNoteEn: "x",
  monthlySavingsVsSecondBestThb: 400,
  yearlySavingsVsSecondBestThb: 4800,
  monthlySavingsVsNormalThb: 400,
  yearlySavingsVsNormalThb: 4800,
  emvReady: true,
  schemes: {
    normal: scheme("normal", 1500),
    cap_17_45: scheme("cap_17_45", 1100),
    flat_40_day: scheme("flat_40_day", 1400),
  },
  tripBreakdowns: [],
  ruleChecks: [],
};
