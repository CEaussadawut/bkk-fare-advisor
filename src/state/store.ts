/**
 * STUB BARREL — Replaced by Worker 3 (src/state/store.ts).
 */

import { create } from "zustand";
import { DEFAULT_PROFILE, PRESET_PROFILES } from "../contracts/defaults";
import type { AdvisorState, CommuterProfile, Locale, TripPattern } from "../contracts/types";
import { evaluateProfile, NETWORK } from "../engine";

export const useAdvisorStore = create<AdvisorState>((set, get) => ({
  locale: "th",
  profile: structuredClone(DEFAULT_PROFILE),
  verdict: evaluateProfile(DEFAULT_PROFILE, NETWORK),
  highlightedZone: "all",
  layoutMode: "schematic",
  mapPickTarget: null,
  activeTripId: DEFAULT_PROFILE.trips[0]?.id ?? "trip-1",
  faqOpen: false,
  shareModalOpen: false,

  setLocale: (locale: Locale) => set({ locale }),
  applyPreset: (presetId: string) => {
    const preset = PRESET_PROFILES.find((p) => p.id === presetId);
    if (!preset) return;
    const next = structuredClone(preset.profile);
    set({
      profile: next,
      verdict: evaluateProfile(next, NETWORK),
      activeTripId: next.trips[0]?.id ?? "",
    });
  },
  loadProfile: (profile: CommuterProfile, locale?: Locale) => {
    const next = structuredClone(profile);
    set((s) => ({
      locale: locale ?? s.locale,
      profile: next,
      verdict: evaluateProfile(next, NETWORK),
      activeTripId: next.trips[0]?.id ?? "",
    }));
  },
  setPassengerType: (passengerType) => {
    const next = { ...get().profile, passengerType };
    set({ profile: next, verdict: evaluateProfile(next, NETWORK) });
  },
  setCardType: (cardType) => {
    const next = { ...get().profile, cardType };
    set({ profile: next, verdict: evaluateProfile(next, NETWORK) });
  },
  setActiveTripId: (activeTripId) => set({ activeTripId }),
  addTrip: () => {
    const trips = get().profile.trips;
    const id = `trip-${Date.now()}`;
    const nextTrip: TripPattern = {
      id,
      originId: "N8",
      destinationId: "E4",
      roundTrip: true,
      daysPerWeek: 5,
    };
    const next = { ...get().profile, trips: [...trips, nextTrip] };
    set({ profile: next, verdict: evaluateProfile(next, NETWORK), activeTripId: id });
  },
  updateTrip: (tripId, patch) => {
    const next = {
      ...get().profile,
      trips: get().profile.trips.map((t) => (t.id === tripId ? { ...t, ...patch } : t)),
    };
    set({ profile: next, verdict: evaluateProfile(next, NETWORK) });
  },
  removeTrip: (tripId) => {
    const remaining = get().profile.trips.filter((t) => t.id !== tripId);
    if (remaining.length === 0) return;
    const next = { ...get().profile, trips: remaining };
    set({
      profile: next,
      verdict: evaluateProfile(next, NETWORK),
      activeTripId: remaining[0].id,
    });
  },
  duplicateTrip: (tripId) => {
    const src = get().profile.trips.find((t) => t.id === tripId);
    if (!src) return;
    const copy = { ...src, id: `trip-${Date.now()}` };
    const next = { ...get().profile, trips: [...get().profile.trips, copy] };
    set({ profile: next, verdict: evaluateProfile(next, NETWORK), activeTripId: copy.id });
  },
  swapTripStations: (tripId) => {
    const next = {
      ...get().profile,
      trips: get().profile.trips.map((t) =>
        t.id === tripId ? { ...t, originId: t.destinationId, destinationId: t.originId } : t,
      ),
    };
    set({ profile: next, verdict: evaluateProfile(next, NETWORK) });
  },
  selectRouteForTrip: (tripId, routeIndex) => {
    const next = {
      ...get().profile,
      trips: get().profile.trips.map((t) =>
        t.id === tripId ? { ...t, selectedRouteIndex: routeIndex } : t,
      ),
    };
    set({ profile: next, verdict: evaluateProfile(next, NETWORK) });
  },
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
    set({ mapPickTarget: null });
  },
  setFaqOpen: (faqOpen) => set({ faqOpen }),
  setShareModalOpen: (shareModalOpen) => set({ shareModalOpen }),
  resetToDefault: () => {
    const next = structuredClone(DEFAULT_PROFILE);
    set({
      profile: next,
      verdict: evaluateProfile(next, NETWORK),
      activeTripId: next.trips[0]?.id ?? "",
      mapPickTarget: null,
    });
  },
}));
