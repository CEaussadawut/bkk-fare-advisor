import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_PROFILE, PRESET_PROFILES } from "../../src/contracts/defaults";
import { useAdvisorStore } from "../../src/state/store";

const s = () => useAdvisorStore.getState();

describe("useAdvisorStore", () => {
  beforeEach(() => {
    s().resetToDefault();
    s().setLocale("th");
  });

  it("starts in Thai with a verdict", () => {
    expect(s().locale).toBe("th");
    expect(s().verdict.schemes.cap_17_45).toBeDefined();
    expect(s().profile).toEqual(DEFAULT_PROFILE);
  });

  it("applies every preset", () => {
    for (const p of PRESET_PROFILES) {
      s().applyPreset(p.id);
      expect(s().profile).toEqual(p.profile);
      expect(s().activeTripId).toBe(p.profile.trips[0].id);
    }
    const before = s().profile;
    s().applyPreset("does-not-exist");
    expect(s().profile).toBe(before);
  });

  it("adds, duplicates, swaps and removes trips", () => {
    const first = s().profile.trips[0];
    s().addTrip();
    expect(s().profile.trips).toHaveLength(2);
    expect(s().activeTripId).toBe(s().profile.trips[1].id);

    s().duplicateTrip(first.id);
    expect(s().profile.trips).toHaveLength(3);
    expect(new Set(s().profile.trips.map((t) => t.id)).size).toBe(3);

    s().swapTripStations(first.id);
    const swapped = s().profile.trips[0];
    expect(swapped.originId).toBe(first.destinationId);
    expect(swapped.destinationId).toBe(first.originId);

    s().removeTrip(s().profile.trips[2].id);
    s().removeTrip(s().profile.trips[1].id);
    expect(s().profile.trips).toHaveLength(1);
    s().removeTrip(s().profile.trips[0].id); // last trip cannot be removed
    expect(s().profile.trips).toHaveLength(1);
  });

  it("clamps days per week and resets chosen route when stations change", () => {
    const id = s().profile.trips[0].id;
    s().selectRouteForTrip(id, 2);
    expect(s().profile.trips[0].selectedRouteIndex).toBe(2);
    s().updateTrip(id, { originId: "N8" });
    expect(s().profile.trips[0].selectedRouteIndex).toBeUndefined();
    s().updateTrip(id, { daysPerWeek: 99 });
    expect(s().profile.trips[0].daysPerWeek).toBe(7);
    s().updateTrip(id, { daysPerWeek: 0 });
    expect(s().profile.trips[0].daysPerWeek).toBe(1);
  });

  it("changes passenger and card type", () => {
    s().setPassengerType("student");
    s().setCardType("rabbit_legacy");
    expect(s().profile.passengerType).toBe("student");
    expect(s().profile.cardType).toBe("rabbit_legacy");
    expect(s().verdict.emvReady).toBe(false);
  });

  it("map-pick flow updates the targeted field then clears the target", () => {
    const id = s().profile.trips[0].id;
    s().setMapPickTarget({ tripId: id, field: "destination" });
    s().pickStationFromMap("E4");
    expect(s().profile.trips[0].destinationId).toBe("E4");
    expect(s().mapPickTarget).toBeNull();

    const before = s().profile;
    s().pickStationFromMap("N8"); // no target: ignored
    expect(s().profile).toBe(before);
  });

  it("toggles locale, zone, FAQ and loads shared profiles", () => {
    s().setLocale("en");
    expect(s().locale).toBe("en");
    s().setHighlightedZone("flat_40_day");
    expect(s().highlightedZone).toBe("flat_40_day");
    s().setFaqOpen(true);
    expect(s().faqOpen).toBe(true);
    s().loadProfile(PRESET_PROFILES[0].profile, "th");
    expect(s().locale).toBe("th");
    expect(s().profile).toEqual(PRESET_PROFILES[0].profile);
  });
});
