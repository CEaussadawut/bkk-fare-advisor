/**
 * Advisor store (Zustand). Thai is the default locale.
 * Every profile mutation re-runs `evaluateProfile` so `verdict` is always in sync.
 */

import { create } from "zustand";
import { DEFAULT_PROFILE, PRESET_PROFILES } from "../contracts/defaults";
import type {
  AdvisorState,
  CommuterProfile,
  TripPattern,
} from "../contracts/types";
import { evaluateProfile, NETWORK } from "../engine";

let tripCounter = 0;
const newTripId = () => `trip-${Date.now().toString(36)}-${++tripCounter}`;

const clampDays = (n: number) => Math.min(7, Math.max(1, Math.round(n) || 1));

function withProfile(profile: CommuterProfile) {
  return { profile, verdict: evaluateProfile(profile, NETWORK) };
}

function mapTrips(
  profile: CommuterProfile,
  tripId: string,
  fn: (t: TripPattern) => TripPattern,
): CommuterProfile {
  return { ...profile, trips: profile.trips.map((t) => (t.id === tripId ? fn(t) : t)) };
}

function initialState() {
  const profile = structuredClone(DEFAULT_PROFILE);
  return {
    locale: "th" as const,
    ...withProfile(profile),
    highlightedZone: "all" as const,
    layoutMode: "schematic" as const,
    mapPickTarget: null,
    activeTripId: profile.trips[0]?.id ?? "",
    faqOpen: false,
    shareModalOpen: false,
  };
}

export const useAdvisorStore = create<AdvisorState>((set, get) => ({
  ...initialState(),

  setLocale: (locale) => set({ locale }),

  applyPreset: (presetId) => {
    const preset = PRESET_PROFILES.find((p) => p.id === presetId);
    if (!preset) return;
    const next = structuredClone(preset.profile);
    set({ ...withProfile(next), activeTripId: next.trips[0]?.id ?? "", mapPickTarget: null });
  },

  loadProfile: (profile, locale) => {
    const next = structuredClone(profile);
    set((s) => ({
      locale: locale ?? s.locale,
      ...withProfile(next),
      activeTripId: next.trips[0]?.id ?? "",
      mapPickTarget: null,
    }));
  },

  setPassengerType: (passengerType) =>
    set(withProfile({ ...get().profile, passengerType })),

  setCardType: (cardType) => set(withProfile({ ...get().profile, cardType })),

  setActiveTripId: (activeTripId) => set({ activeTripId }),

  addTrip: () => {
    const { profile } = get();
    const last = profile.trips[profile.trips.length - 1];
    const trip: TripPattern = {
      id: newTripId(),
      originId: last?.originId ?? "N8",
      destinationId: last?.destinationId ?? "E4",
      roundTrip: true,
      daysPerWeek: 2,
    };
    set({ ...withProfile({ ...profile, trips: [...profile.trips, trip] }), activeTripId: trip.id });
  },

  updateTrip: (tripId, patch) => {
    const stationChanged = "originId" in patch || "destinationId" in patch;
    const safe: Partial<TripPattern> = { ...patch };
    if (safe.daysPerWeek !== undefined) safe.daysPerWeek = clampDays(safe.daysPerWeek);
    set(
      withProfile(
        mapTrips(get().profile, tripId, (t) => ({
          ...t,
          ...safe,
          // A different station pair invalidates a previously chosen route.
          ...(stationChanged && !("selectedRouteIndex" in patch) ? { selectedRouteIndex: undefined } : {}),
        })),
      ),
    );
  },

  removeTrip: (tripId) => {
    const { profile, activeTripId } = get();
    const remaining = profile.trips.filter((t) => t.id !== tripId);
    if (remaining.length === 0 || remaining.length === profile.trips.length) return;
    set({
      ...withProfile({ ...profile, trips: remaining }),
      activeTripId: remaining.some((t) => t.id === activeTripId) ? activeTripId : remaining[0].id,
    });
  },

  duplicateTrip: (tripId) => {
    const { profile } = get();
    const src = profile.trips.find((t) => t.id === tripId);
    if (!src) return;
    const copy: TripPattern = { ...src, id: newTripId() };
    set({ ...withProfile({ ...profile, trips: [...profile.trips, copy] }), activeTripId: copy.id });
  },

  swapTripStations: (tripId) =>
    set(
      withProfile(
        mapTrips(get().profile, tripId, (t) => ({
          ...t,
          originId: t.destinationId,
          destinationId: t.originId,
          selectedRouteIndex: undefined,
        })),
      ),
    ),

  selectRouteForTrip: (tripId, routeIndex) =>
    set(
      withProfile(mapTrips(get().profile, tripId, (t) => ({ ...t, selectedRouteIndex: routeIndex }))),
    ),

  setHighlightedZone: (highlightedZone) => set({ highlightedZone }),
  setLayoutMode: (layoutMode) => set({ layoutMode }),
  setMapPickTarget: (mapPickTarget) => set({ mapPickTarget }),

  pickStationFromMap: (stationId) => {
    const target = get().mapPickTarget;
    if (!target) return;
    get().updateTrip(
      target.tripId,
      target.field === "origin" ? { originId: stationId } : { destinationId: stationId },
    );
    set({ mapPickTarget: null, activeTripId: target.tripId });
  },

  setFaqOpen: (faqOpen) => set({ faqOpen }),
  setShareModalOpen: (shareModalOpen) => set({ shareModalOpen }),

  resetToDefault: () => set({ ...initialState(), locale: get().locale }),
}));
