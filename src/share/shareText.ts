import type {
  CommuterProfile,
  Locale,
  NetworkData,
  RecommendationVerdict,
  TripPattern,
} from "../contracts/types";
import { formatThb, passengerLabel, schemeName, stationName } from "./labels";

function tripLine(trip: TripPattern, network: NetworkData, locale: Locale): string {
  const a = stationName(network, trip.originId, locale);
  const b = stationName(network, trip.destinationId, locale);
  const arrow = trip.roundTrip ? "⇄" : "→";
  if (locale === "th") {
    const kind = trip.roundTrip ? "ไป-กลับ" : "เที่ยวเดียว";
    return "📍 " + a + " " + arrow + " " + b + " (" + kind + ", " + trip.daysPerWeek + " วัน/สัปดาห์)";
  }
  const kind = trip.roundTrip ? "round trip" : "one way";
  return "📍 " + a + " " + arrow + " " + b + " (" + kind + ", " + trip.daysPerWeek + " days/week)";
}

export function buildShareSummaryText(
  profile: CommuterProfile,
  verdict: RecommendationVerdict,
  network: NetworkData,
  locale: Locale = "th",
): string {
  const th = locale === "th";
  const lines: string[] = [
    th ? "🚇 ผลเทียบสิทธิรถไฟฟ้า 2570 (เป๋าตัง)" : "🚇 2027 Rail Subsidy Comparison (Pao Tang)",
    "",
  ];
  for (const t of profile.trips) lines.push(tripLine(t, network, locale));
  lines.push("👤 " + passengerLabel(profile.passengerType, locale), "");

  const best = schemeName(verdict.recommendedScheme, locale);
  lines.push(th ? "✅ แนะนำ: " + best : "✅ Best choice: " + best);
  const rec = verdict.schemes[verdict.recommendedScheme];
  if (rec) {
    const m = formatThb(rec.monthlyThb, locale);
    lines.push(th ? "💰 ค่าเดินทางประมาณ " + m + "/เดือน" : "💰 About " + m + "/month");
  }
  if (verdict.recommendedScheme !== "normal" && verdict.yearlySavingsVsNormalThb > 0) {
    const m = formatThb(verdict.monthlySavingsVsNormalThb, locale);
    const y = formatThb(verdict.yearlySavingsVsNormalThb, locale);
    lines.push(
      th
        ? "🎉 ประหยัดกว่าจ่ายปกติ " + m + "/เดือน (ปีละ " + y + ")"
        : "🎉 Saves " + m + "/month vs normal fare (" + y + "/year)",
    );
  }
  if (verdict.yearlySavingsVsSecondBestThb > 0) {
    const ru = schemeName(verdict.runnerUpScheme, locale);
    const y = formatThb(verdict.yearlySavingsVsSecondBestThb, locale);
    lines.push(th ? "⚖️ ดีกว่า " + ru + " ปีละ " + y : "⚖️ Beats " + ru + " by " + y + "/year");
  }
  lines.push("");
  lines.push(
    th
      ? "แตะจ่ายด้วยบัตรก่อน แล้วเป๋าตังโอนส่วนต่างคืนใน 3 วันทำการ"
      : "Tap your card to pay first; the difference is refunded to the Pao Tang app within 3 business days.",
  );
  lines.push(
    th
      ? "ลงทะเบียนเป๋าตังเริ่ม 15 ธ.ค. 2569 (เปลี่ยนสิทธิได้ 1 ครั้ง/ปี)"
      : "Pao Tang registration opens Dec 15, 2026 (you can switch once a year).",
  );
  return lines.join("\n");
}

export const LINE_SHARE_ENDPOINT = "https://social-plugins.line.me/lineit/share";

/** LINE "share" link for a page URL (opens the LINE app on phones, LINE web on desktop). */
export function buildLineShareUrl(shareUrl: string): string {
  return LINE_SHARE_ENDPOINT + "?url=" + encodeURIComponent(shareUrl);
}
