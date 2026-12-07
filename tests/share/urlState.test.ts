import { describe, expect, it } from "vitest";
import { buildShareUrl, decodeProfileFromParam, encodeProfileToParam } from "../../src/share/urlState";
import { profile } from "./fixtures";

describe("urlState", () => {
  it("round-trips Thai labels, multiple trips and locale", () => {
    for (const locale of ["th", "en"] as const) {
      const out = decodeProfileFromParam(encodeProfileToParam(profile, locale));
      expect(out).toEqual({ profile, locale });
    }
  });

  it("produces URL-safe output", () => {
    expect(encodeProfileToParam(profile)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("clamps daysPerWeek", () => {
    const p = { ...profile, trips: [{ ...profile.trips[0], daysPerWeek: 99 }] };
    expect(decodeProfileFromParam(encodeProfileToParam(p))?.profile.trips[0].daysPerWeek).toBe(7);
    const q = { ...profile, trips: [{ ...profile.trips[0], daysPerWeek: -3 }] };
    expect(decodeProfileFromParam(encodeProfileToParam(q))?.profile.trips[0].daysPerWeek).toBe(1);
  });

  it("returns null (never throws) for bad input", () => {
    const good = encodeProfileToParam(profile);
    const b64 = (o: unknown) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/=+$/, "");
    const bad: (string | null)[] = [
      null, "", "!!!", "%%%", good.slice(0, 20), good + "@@", "e30", b64({ v: 2 }),
      b64({ v: 1, locale: "fr", profile }),
      b64({ v: 1, locale: "th", profile: { ...profile, passengerType: "alien" } }),
      b64({ v: 1, locale: "th", profile: { ...profile, cardType: "x" } }),
      b64({ v: 1, locale: "th", profile: { ...profile, trips: [] } }),
      b64({ v: 1, locale: "th", profile: { ...profile, trips: [{ originId: "N8" }] } }),
      "x".repeat(20000),
    ];
    for (const s of bad) expect(() => decodeProfileFromParam(s)).not.toThrow();
    for (const s of bad) expect(decodeProfileFromParam(s)).toBeNull();
  });

  it("builds a full share URL that decodes back", () => {
    const url = new URL(buildShareUrl(profile, "th", "https://example.com/app/?old=1#x"));
    expect(url.origin + url.pathname).toBe("https://example.com/app/");
    expect(url.searchParams.has("old")).toBe(false);
    expect(decodeProfileFromParam(url.searchParams.get("p"))?.profile).toEqual(profile);
  });
});
