import { describe, expect, it } from "vitest";
import { PRESET_PROFILES } from "../../src/contracts/defaults";
import type { CommuterProfile, RuleCheckItem, TripPattern } from "../../src/contracts/types";
import { NETWORK, evaluateProfile, evaluateRoute, findRoutes } from "../../src/engine";
import { baht } from "../../src/engine/copy";
import { flatBreakevenRides } from "../../src/engine/policy";

const trip = (over: Partial<TripPattern> & Pick<TripPattern, "originId" | "destinationId">): TripPattern => ({
  id: over.id ?? "t1", roundTrip: true, daysPerWeek: 5, ...over,
});
const profile = (
  trips: TripPattern[],
  passengerType: CommuterProfile["passengerType"] = "general",
  cardType: CommuterProfile["cardType"] = "emv_credit_debit",
): CommuterProfile => ({ passengerType, cardType, trips });

const codes = (items: RuleCheckItem[]) => items.map((i) => i.code);
const purple = trip({ originId: "PP02", destinationId: "PP16" });

describe("preset verdicts", () => {
  for (const preset of PRESET_PROFILES) {
    it(`${preset.id} recommends ${preset.expectedBestHint}`, () => {
      const v = evaluateProfile(preset.profile);
      expect(v.recommendedScheme).toBe(preset.expectedBestHint);
      expect(v.emvReady).toBe(true);
      expect(v.monthlySavingsVsNormalThb).toBeGreaterThan(0);
      expect(v.tripBreakdowns).toHaveLength(1);
    });
  }

  it("mixed Purple+Blue: flat 40/day is much worse than 17–45 because Blue is full price", () => {
    const v = evaluateProfile(PRESET_PROFILES[4].profile);
    // 5 days x 2 rides x 45 vs 5 x (40 + 2 x 28)
    expect(v.schemes.cap_17_45.weeklyThb).toBe(450);
    expect(v.schemes.flat_40_day.weeklyThb).toBe(5 * (40 + 2 * 28));
    expect(codes(v.ruleChecks)).toContain("OUTSIDE_PURPLE_RED_FULL_PRICE");
  });

  it("pure Purple: 40/day flat vs 84/day normal", () => {
    const v = evaluateProfile(PRESET_PROFILES[0].profile);
    expect(v.schemes.normal.weeklyThb).toBe(5 * 84);
    expect(v.schemes.flat_40_day.weeklyThb).toBe(200);
    expect(v.schemes.cap_17_45.weeklyThb).toBe(420);
    expect(codes(v.ruleChecks)).toContain("PURPLE_RED_ONLY");
  });

  it("cashback is normal fare minus the scheme cost", () => {
    const v = evaluateProfile(PRESET_PROFILES[0].profile);
    const s = v.schemes.flat_40_day;
    expect(s.upfrontEmvMonthlyThb).toBe(v.schemes.normal.monthlyThb);
    expect(s.cashbackMonthlyThb).toBe(s.upfrontEmvMonthlyThb - s.monthlyThb);
    expect(v.schemes.normal.cashbackMonthlyThb).toBe(0);
  });
});

describe("transfer break over 30 minutes", () => {
  it("emits TIME_30MIN and raises the 17–45 cost on multi-operator trips", () => {
    const base = trip({ originId: "PK30", destinationId: "E4" });
    const normal = evaluateProfile(profile([base]));
    const split = evaluateProfile(profile([{ ...base, viaTransferBreakOver30Min: true }]));
    expect(codes(split.ruleChecks)).toContain("TIME_30MIN");
    expect(codes(normal.ruleChecks)).not.toContain("TIME_30MIN");
    expect(split.schemes.cap_17_45.weeklyThb).toBeGreaterThan(normal.schemes.cap_17_45.weeklyThb);
  });

  it("has no effect on a single-line trip", () => {
    const a = evaluateProfile(profile([purple]));
    const b = evaluateProfile(profile([{ ...purple, viaTransferBreakOver30Min: true }]));
    expect(b.schemes.cap_17_45.weeklyThb).toBe(a.schemes.cap_17_45.weeklyThb);
    expect(codes(b.ruleChecks)).not.toContain("TIME_30MIN");
  });
});

describe("card readiness", () => {
  it("accepts every contactless card type", () => {
    for (const card of ["emv_credit_debit", "mangmoom_emv", "mrt_emv"] as const) {
      const v = evaluateProfile(profile([purple], "general", card));
      expect(v.emvReady).toBe(true);
      expect(codes(v.ruleChecks)).toEqual(expect.arrayContaining(["EMV_REQUIRED", "CASHBACK_T_PLUS_3"]));
    }
  });

  it("legacy Rabbit card is not ready and raises a blocker", () => {
    const v = evaluateProfile(profile([purple], "general", "rabbit_legacy"));
    expect(v.emvReady).toBe(false);
    const rabbit = v.ruleChecks.find((c) => c.code === "RABBIT_NOT_ELIGIBLE");
    expect(rabbit?.severity).toBe("blocker");
  });

  it("cash/token raises an EMV_REQUIRED blocker", () => {
    const v = evaluateProfile(profile([purple], "general", "cash_token"));
    expect(v.emvReady).toBe(false);
    expect(v.ruleChecks.find((c) => c.code === "EMV_REQUIRED")?.severity).toBe("blocker");
  });

  it("always reminds about the one-switch-per-year rule", () => {
    expect(codes(evaluateProfile(profile([purple])).ruleChecks)).toContain("ONE_SWITCH_PER_YEAR");
  });
});

describe("passenger concessions", () => {
  it("student daily flat cap is 30 THB", () => {
    const v = evaluateProfile(profile([purple], "student"));
    expect(v.schemes.flat_40_day.weeklyThb).toBe(5 * 30);
  });

  it("student gets 30% off BTS Green and 10% off MRT Blue", () => {
    const bts = findRoutes("N24", "E4")[0];
    const blue = findRoutes("BL01", "BL34")[0];
    const sBts = evaluateRoute(bts, "student", "emv_credit_debit");
    const sBlue = evaluateRoute(blue, "student", "emv_credit_debit");
    expect(sBts.oneWayNormalThb).toBe(Math.round(65 * 0.7));
    expect(sBlue.oneWayNormalThb).toBe(Math.round(17 * 0.9));
  });

  it("student 17–45 fare is min(student normal, 45)", () => {
    const b = evaluateRoute(findRoutes("N24", "E4")[0], "student", "emv_credit_debit");
    expect(b.oneWayCap17To45Thb).toBe(Math.min(46, 45));
  });

  it("senior pays half (rounded up) and the concession can win", () => {
    const short = trip({ originId: "PP02", destinationId: "PP08" }); // 6 stops = 27 THB
    const v = evaluateProfile(profile([short], "senior"));
    expect(v.schemes.normal.weeklyThb).toBe(5 * 2 * 14);
    expect(v.schemes.cap_17_45.weeklyThb).toBe(v.schemes.normal.weeklyThb);
    expect(v.recommendedScheme).toBe("normal");
    expect(v.confidence).toBe("concession_wins");
    expect(codes(v.ruleChecks)).toContain("SPECIAL_CONCESSION");
  });

  it("senior on a longer Purple ride (42 THB) still saves more with the 40 THB day pass", () => {
    const v = evaluateProfile(profile([purple], "senior"));
    expect(v.schemes.normal.weeklyThb).toBe(5 * 2 * 21);
    expect(v.recommendedScheme).toBe("flat_40_day");
  });

  it.each(["child_under_7", "disabled"] as const)("%s rides free on every scheme", (type) => {
    const v = evaluateProfile(profile([purple, trip({ id: "t2", originId: "N24", destinationId: "E4" })], type));
    for (const s of Object.values(v.schemes)) expect(s.weeklyThb).toBe(0);
    expect(v.recommendedScheme).toBe("normal");
    expect(codes(v.ruleChecks)).toContain("SPECIAL_CONCESSION");
  });
});

describe("multi-trip weekly schedule", () => {
  const mixed = profile([
    trip({ id: "commute", originId: "PP02", destinationId: "PP16", daysPerWeek: 5 }),
    trip({ id: "mall", originId: "N8", destinationId: "E4", roundTrip: false, daysPerWeek: 2 }),
  ]);

  it("aggregates a Purple commute + BTS side trip day by day", () => {
    const v = evaluateProfile(mixed);
    const bts = findRoutes("N8", "E4")[0].normalFareOneWayThb;
    expect(v.schemes.normal.weeklyThb).toBe(5 * 84 + 2 * bts);
    // Flat: Purple capped at 40 on 5 days, BTS stays full price on its 2 days.
    expect(v.schemes.flat_40_day.weeklyThb).toBe(5 * 40 + 2 * bts);
  });

  it("shares one daily cap across trips on the same day", () => {
    const twoPurple = profile([
      trip({ id: "a", originId: "PP02", destinationId: "PP16", daysPerWeek: 3 }),
      trip({ id: "b", originId: "PP02", destinationId: "PP10", daysPerWeek: 3, roundTrip: false }),
    ]);
    expect(evaluateProfile(twoPurple).schemes.flat_40_day.weeklyThb).toBe(3 * 40);
  });

  it("flat scheme is ineligible when no trip touches Purple or Red", () => {
    const v = evaluateProfile(profile([trip({ originId: "N24", destinationId: "E4" })]));
    expect(v.schemes.flat_40_day.eligible).toBe(false);
    expect(v.recommendedScheme).toBe("cap_17_45");
  });

  it("handles an empty profile and invalid stations without throwing", () => {
    expect(evaluateProfile(profile([])).recommendedScheme).toBe("normal");
    const bad = evaluateProfile(profile([trip({ originId: "NOPE", destinationId: "E4" })]));
    expect(bad.tripBreakdowns[0].selectedRoute).toBeNull();
  });

  it("same origin and destination is flagged, not crashed", () => {
    const v = evaluateProfile(profile([trip({ originId: "E4", destinationId: "E4" })]));
    expect(codes(v.ruleChecks)).toContain("SAME_ORIGIN_DESTINATION");
    expect(v.schemes.normal.weeklyThb).toBe(0);
  });
});

describe("flatBreakevenRides", () => {
  it("a 42 THB Purple ride beats the 45 cap after a single ride (42 > 40)", () => {
    expect(flatBreakevenRides({ purpleRed: 42, extra: 0 }, 42, 40)).toBe(1);
  });

  it("a 14 THB ride needs 3 rides a day before the 40 THB pass pays off", () => {
    expect(flatBreakevenRides({ purpleRed: 14, extra: 0 }, 14, 40)).toBe(3);
  });

  it("Purple 42 + Blue 29 (45 with the cap) needs 3 rides: 40 + 3x29 = 127 < 3x45 = 135", () => {
    expect(flatBreakevenRides({ purpleRed: 42, extra: 29 }, 45, 40)).toBe(3);
    expect(flatBreakevenRides({ purpleRed: 42, extra: 29 }, 45, 30)).toBe(2);
  });

  it("never pays off without Purple/Red, or when the outside part is too big", () => {
    expect(flatBreakevenRides({ purpleRed: 0, extra: 40 }, 40, 40)).toBeNull();
    expect(flatBreakevenRides({ purpleRed: 14, extra: 44 }, 45, 40)).toBeNull();
  });
});

describe("personal break-even note", () => {
  const presetById = (id: string) => PRESET_PROFILES.find((p) => p.id === id)!.profile;

  it("pure Purple: states the daily fare, the single-ride threshold and the yearly gap", () => {
    const v = evaluateProfile(presetById("nonthaburi-purple"));
    const gap = v.schemes.cap_17_45.yearlyThb - v.schemes.flat_40_day.yearlyThb;
    expect(gap).toBe(11440);
    expect(v.breakevenNoteTh).toContain("วันละ 84 บาท");
    expect(v.breakevenNoteTh).toContain("40 บาท");
    expect(v.breakevenNoteTh).toContain("แค่นั่งเที่ยวเดียวต่อวัน");
    expect(v.breakevenNoteTh).toContain(`${baht(gap)} บาท`);
    expect(v.breakevenNoteEn).toContain(`${baht(gap)} THB`);
  });

  it("mixed Purple + Blue: explains the uncovered Blue part and when the day pass would win", () => {
    const v = evaluateProfile(presetById("mixed-purple-blue"));
    expect(v.recommendedScheme).toBe("cap_17_45");
    const gap = v.schemes.flat_40_day.yearlyThb - v.schemes.cap_17_45.yearlyThb;
    expect(gap).toBe(1560);
    expect(v.breakevenNoteTh).toContain("นอกสายสีม่วง/สายสีแดงวันละ 56 บาท");
    expect(v.breakevenNoteTh).toContain("ตั้งแต่ 3 เที่ยวต่อวัน");
    expect(v.breakevenNoteTh).toContain("ตอนนี้คุณนั่ง 2 เที่ยวต่อวัน");
    expect(v.breakevenNoteTh).toContain(`ถูกกว่าเหมาจ่ายประมาณ ${baht(gap)} บาท`);
  });

  it("BTS only: states the per-ride saving and that even 1 day a week pays off", () => {
    const v = evaluateProfile(presetById("suburb-bts-office"));
    expect(v.breakevenNoteTh).toContain("ปกติเที่ยวละ 65 บาท");
    expect(v.breakevenNoteTh).toContain("จ่ายจริง 45 บาท");
    expect(v.breakevenNoteTh).toContain("ลดเที่ยวละ 20 บาท");
    expect(v.breakevenNoteTh).toContain(`ปีละประมาณ ${baht(2 * 20 * 52)} บาท`);
    expect(v.breakevenNoteEn).toContain("even 1 day a week");
  });

  it("senior on a short Purple ride: the day pass needs 3 rides a day", () => {
    const v = evaluateProfile(profile([trip({ originId: "PP02", destinationId: "PP08" })], "senior"));
    expect(v.recommendedScheme).toBe("normal");
    expect(v.breakevenNoteTh).toContain("เที่ยวละ 14 บาท (หลังหักส่วนลดของคุณแล้ว)");
    expect(v.breakevenNoteTh).toContain("ตั้งแต่ 3 เที่ยวต่อวัน");
  });

  it("only mentions a discount when it changed the price", () => {
    const student = evaluateProfile({ ...presetById("nonthaburi-purple"), passengerType: "student" });
    expect(student.breakevenNoteTh).not.toContain("ส่วนลด");
    expect(student.breakevenNoteTh).toContain("30 บาท");
    const studentBts = evaluateProfile({ ...presetById("suburb-bts-office"), passengerType: "student" });
    expect(studentBts.breakevenNoteTh).toContain("หลังหักส่วนลดของคุณแล้ว");
  });

  it("short BTS-only ride: explains when the 17–45 benefit would start to help", () => {
    const v = evaluateProfile(profile([trip({ originId: "S7", destinationId: "S9" })]));
    expect(v.recommendedScheme).toBe("normal");
    expect(v.breakevenNoteTh).toContain("เที่ยวละ 19 บาท");
    expect(v.breakevenNoteTh).toContain("แพงเกิน 45 บาท");
  });

  it("asks for stations when there is nothing to compare yet", () => {
    expect(evaluateProfile(profile([])).breakevenNoteTh).toContain("เลือกสถานี");
  });
});

describe("everyday Thai copy", () => {
  const banned = /BTSC|BEM\b|EBM|NBM|SRTET|AERA1|PAID_MULTI|T\+3|G-Wallet|Clearing House|EMV Contactless|Dijkstra|Schematic/;

  it("contains no operator codes or jargon in any Thai string", () => {
    for (const preset of PRESET_PROFILES) {
      for (const card of ["emv_credit_debit", "rabbit_legacy", "cash_token"] as const) {
        for (const pt of ["general", "student", "senior", "disabled"] as const) {
          const v = evaluateProfile({ ...preset.profile, cardType: card, passengerType: pt });
          const th = [
            v.headlineTh, v.reasonTh, v.breakevenNoteTh,
            ...Object.values(v.schemes).map((s) => s.nameTh),
            ...v.ruleChecks.flatMap((c) => [c.titleTh, c.detailTh]),
            ...v.tripBreakdowns.flatMap((t) => t.warnings.flatMap((c) => [c.titleTh, c.detailTh])),
          ].join("\n");
          expect(th).not.toMatch(banned);
        }
      }
    }
  });

  it("break-even notes stay jargon-free in both languages for custom trips too", () => {
    const pairs = [["PK30", "E4"], ["N8", "S2"], ["PP02", "PP08"], ["S7", "S9"], ["PP02", "BL22"]];
    for (const [o, d] of pairs) {
      for (const pt of ["general", "student", "senior"] as const) {
        const v = evaluateProfile(profile([trip({ originId: o, destinationId: d })], pt));
        expect(`${v.breakevenNoteTh}\n${v.breakevenNoteEn}`).not.toMatch(banned);
        expect(v.breakevenNoteTh).toMatch(/\d/); // always a concrete number
      }
    }
  });

  it("explains the refund in plain words", () => {
    const v = evaluateProfile(PRESET_PROFILES[0].profile);
    const cashback = v.ruleChecks.find((c) => c.code === "CASHBACK_T_PLUS_3");
    expect(cashback?.detailTh).toContain("เป๋าตัง");
    expect(cashback?.detailTh).toContain("3 วันทำการ");
  });
});

describe("evaluateRoute", () => {
  it("returns a breakdown consistent with the route and flags the 3 hour limit", () => {
    const r = findRoutes("PP02", "BL22", NETWORK)[0];
    const b = evaluateRoute(r, "general", "emv_credit_debit");
    expect(b.oneWayNormalThb).toBe(70);
    expect(b.oneWayCap17To45Thb).toBe(45);
    expect(b.dailyFlat40DayThb).toBe(40 + 2 * 28);
    const long = { ...r, exceeds3Hours: true, totalDurationMin: 200 };
    expect(codes(evaluateRoute(long, "general", "emv_credit_debit").warnings)).toContain("TIME_3HR");
  });

  it("Gold Line senior fare is 9 THB (half of 17 rounded up)", () => {
    const r = findRoutes("S7", "G3")[0];
    expect(evaluateRoute(r, "senior", "emv_credit_debit").oneWayNormalThb).toBe(9);
  });

  it("adds a blocker for the legacy Rabbit card", () => {
    const r = findRoutes("PP02", "PP16")[0];
    const b = evaluateRoute(r, "general", "rabbit_legacy");
    expect(codes(b.warnings)).toContain("RABBIT_NOT_ELIGIBLE");
  });
});
