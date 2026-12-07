/**
 * STUB BARREL — Replaced by Worker 4 (src/share/**).
 */

import type { CommuterProfile, Locale, NetworkData, RecommendationVerdict } from "../contracts/types";

export function encodeProfileToParam(_profile: CommuterProfile, _locale: Locale = "th"): string {
  return "";
}

export function decodeProfileFromParam(
  _param: string | null,
): { profile: CommuterProfile; locale: Locale } | null {
  return null;
}

export function buildShareSummaryText(
  _profile: CommuterProfile,
  verdict: RecommendationVerdict,
  _network: NetworkData,
  locale: Locale,
): string {
  return locale === "th" ? verdict.headlineTh : verdict.headlineEn;
}
