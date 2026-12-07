import type {
  CardType,
  CommuterProfile,
  Locale,
  PassengerType,
  SharePayloadV1,
  TripPattern,
} from "../contracts/types";

const PASSENGER_TYPES: readonly PassengerType[] = ["general", "student", "senior", "child_under_7", "disabled"];
const CARD_TYPES: readonly CardType[] = ["emv_credit_debit", "mangmoom_emv", "mrt_emv", "rabbit_legacy", "cash_token"];
const LOCALES: readonly Locale[] = ["th", "en"];
const MAX_TRIPS = 12;
const MAX_PARAM_LENGTH = 8000;

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(param: string): string {
  const b64 = param.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export function encodeProfileToParam(profile: CommuterProfile, locale: Locale = "th"): string {
  const payload: SharePayloadV1 = { v: 1, locale, profile };
  return toBase64Url(JSON.stringify(payload));
}

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function parseTrip(raw: unknown): TripPattern | null {
  if (!isObject(raw)) return null;
  const { id, label, originId, destinationId, roundTrip, daysPerWeek } = raw;
  if (typeof originId !== "string" || !originId) return null;
  if (typeof destinationId !== "string" || !destinationId) return null;
  if (typeof roundTrip !== "boolean") return null;
  if (typeof daysPerWeek !== "number" || !Number.isFinite(daysPerWeek)) return null;
  const trip: TripPattern = {
    id: typeof id === "string" && id ? id : "trip-1",
    originId,
    destinationId,
    roundTrip,
    daysPerWeek: Math.min(7, Math.max(1, Math.round(daysPerWeek))),
  };
  if (typeof label === "string") trip.label = label;
  if (typeof raw.viaTransferBreakOver30Min === "boolean") {
    trip.viaTransferBreakOver30Min = raw.viaTransferBreakOver30Min;
  }
  const idx = raw.selectedRouteIndex;
  if (typeof idx === "number" && Number.isInteger(idx) && idx >= 0 && idx < 20) {
    trip.selectedRouteIndex = idx;
  }
  return trip;
}

/** Never throws: any malformed input yields null. */
export function decodeProfileFromParam(
  param: string | null,
): { profile: CommuterProfile; locale: Locale } | null {
  if (!param || param.length > MAX_PARAM_LENGTH) return null;
  try {
    const data: unknown = JSON.parse(fromBase64Url(param.trim()));
    if (!isObject(data) || data.v !== 1) return null;
    const locale = data.locale as Locale;
    if (!LOCALES.includes(locale)) return null;
    const p = data.profile;
    if (!isObject(p)) return null;
    if (!PASSENGER_TYPES.includes(p.passengerType as PassengerType)) return null;
    if (!CARD_TYPES.includes(p.cardType as CardType)) return null;
    if (!Array.isArray(p.trips) || p.trips.length === 0 || p.trips.length > MAX_TRIPS) return null;
    const trips: TripPattern[] = [];
    for (const t of p.trips) {
      const trip = parseTrip(t);
      if (!trip) return null;
      trips.push(trip);
    }
    return {
      locale,
      profile: {
        passengerType: p.passengerType as PassengerType,
        cardType: p.cardType as CardType,
        trips,
      },
    };
  } catch {
    return null;
  }
}

export function buildShareUrl(profile: CommuterProfile, locale: Locale, baseHref?: string): string {
  const base = baseHref ?? (typeof window !== "undefined" ? window.location.href : "https://example.com/");
  const param = encodeProfileToParam(profile, locale);
  try {
    const url = new URL(base);
    url.search = "";
    url.hash = "";
    url.searchParams.set("p", param);
    return url.toString();
  } catch {
    return "?p=" + param;
  }
}
