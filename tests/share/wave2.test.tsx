import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ShareBar, ShareCardModal } from "../../src/components/share";
import {
  buildLineShareUrl,
  buildShareSummaryText,
  CASHFLOW_TEXT_TH,
  decodeProfileFromParam,
  renderVerdictCardCanvas,
  waitForCardFonts,
} from "../../src/share";
import type { RecommendationVerdict } from "../../src/contracts/types";
import { createFakeContext } from "./fakeCanvas";
import { network, profile, verdict } from "./fixtures";

const JARGON = ["T+3", "G-Wallet", "EMV", "BTSC", "BEM", "Clearing", "Contactless"];
const writeText = vi.fn().mockResolvedValue(undefined);

beforeEach(() => {
  writeText.mockClear();
  // jsdom has no canvas: behave like a browser without 2D support (and skip its console warning).
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete (document as { fonts?: unknown }).fonts;
});

function lineParam(href: string | null): string | null {
  const u = new URL(href!);
  expect(u.origin + u.pathname).toBe("https://social-plugins.line.me/lineit/share");
  const shared = new URL(u.searchParams.get("url")!);
  return shared.searchParams.get("p");
}

describe("LINE share link", () => {
  it("buildLineShareUrl percent-encodes the whole share URL", () => {
    const share = "https://example.com/app/?p=ab-_cd";
    const href = buildLineShareUrl(share);
    expect(href).toBe("https://social-plugins.line.me/lineit/share?url=" + encodeURIComponent(share));
    expect(href).not.toContain("?p=");
    expect(new URL(href).searchParams.get("url")).toBe(share);
  });

  it("ShareBar shows a 'แชร์เข้า LINE' link carrying a decodable ?p= profile", () => {
    render(<ShareBar profile={profile} verdict={verdict} network={network} locale="th" onOpenCardModal={() => {}} />);
    const link = screen.getByRole("link", { name: "แชร์เข้า LINE" });
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noreferrer");
    const p = lineParam(link.getAttribute("href"));
    expect(decodeProfileFromParam(p)).toEqual({ profile, locale: "th" });
  });

  it("English mode labels the link 'Share to LINE' and keeps the en locale", () => {
    render(<ShareBar profile={profile} verdict={verdict} network={network} locale="en" onOpenCardModal={() => {}} />);
    const link = screen.getByRole("link", { name: "Share to LINE" });
    expect(decodeProfileFromParam(lineParam(link.getAttribute("href")))?.locale).toBe("en");
  });

  it("ShareCardModal also offers the LINE link", () => {
    render(<ShareCardModal open onClose={() => {}} profile={profile} verdict={verdict} network={network} locale="th" />);
    const link = screen.getByRole("link", { name: "แชร์เข้า LINE" });
    expect(decodeProfileFromParam(lineParam(link.getAttribute("href")))?.profile).toEqual(profile);
  });
});

describe("ShareCardModal summary preview", () => {
  it("shows the exact Thai summary text and copies it in one tap", async () => {
    render(<ShareCardModal open onClose={() => {}} profile={profile} verdict={verdict} network={network} locale="th" />);
    const expected = buildShareSummaryText(profile, verdict, network, "th");
    const pre = screen.getByTestId("share-summary-preview");
    expect(pre.textContent).toBe(expected);
    expect(pre.closest("details")).not.toBeNull();
    expect(screen.getByText("ดูข้อความที่จะส่งให้เพื่อน")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "คัดลอกข้อความ" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expected));
    await waitFor(() => expect(screen.getByText("คัดลอกข้อความแล้ว วางในแชตได้เลย")).toBeTruthy());
  });

  it("announces a friendly Thai message when copying fails", async () => {
    writeText.mockRejectedValueOnce(new Error("denied"));
    render(<ShareCardModal open onClose={() => {}} profile={profile} verdict={verdict} network={network} locale="th" />);
    fireEvent.click(screen.getByRole("button", { name: "คัดลอกข้อความ" }));
    await waitFor(() => expect(screen.getByText(/คัดลอกไม่สำเร็จ/)).toBeTruthy());
  });

  it("modal and bar contain no technical jargon", () => {
    const { container } = render(
      <>
        <ShareBar profile={profile} verdict={verdict} network={network} locale="th" onOpenCardModal={() => {}} />
        <ShareCardModal open onClose={() => {}} profile={profile} verdict={verdict} network={network} locale="th" />
      </>,
    );
    const visible = container.textContent ?? "";
    for (const bad of JARGON) expect(visible).not.toContain(bad);
  });
});

describe("ShareCardModal font readiness", () => {
  it("re-renders the card after document.fonts.ready resolves", async () => {
    let resolveReady!: () => void;
    const ready = new Promise<void>((r) => (resolveReady = r));
    const load = vi.fn().mockResolvedValue([]);
    Object.defineProperty(document, "fonts", { value: { ready, load }, configurable: true });
    const fake = createFakeContext();
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation((() => fake.ctx) as unknown as HTMLCanvasElement["getContext"]);

    render(<ShareCardModal open onClose={() => {}} profile={profile} verdict={verdict} network={network} locale="th" />);
    expect(getContext).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(load).toHaveBeenCalled());
    expect(load.mock.calls.some((c) => String(c[0]).includes("IBM Plex Sans Thai"))).toBe(true);
    resolveReady();
    await waitFor(() => expect(getContext).toHaveBeenCalledTimes(2));
  });

  it("renders once and does not crash without a Font Loading API", async () => {
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    render(<ShareCardModal open onClose={() => {}} profile={profile} verdict={verdict} network={network} locale="th" />);
    await Promise.resolve();
    expect(getContext).toHaveBeenCalledTimes(1);
    expect(document.querySelector("canvas")!.width).toBe(1080);
  });
});

describe("waitForCardFonts", () => {
  it("returns false (never throws) when fonts API is missing or broken", async () => {
    expect(await waitForCardFonts(undefined)).toBe(false);
    expect(await waitForCardFonts({})).toBe(false);
    expect(await waitForCardFonts({ fonts: {} })).toBe(false);
    expect(await waitForCardFonts({ fonts: { ready: Promise.reject(new Error("x")) } })).toBe(false);
    const throwingLoad = {
      fonts: {
        load: () => {
          throw new Error("boom");
        },
        ready: Promise.resolve(),
      },
    };
    expect(await waitForCardFonts(throwingLoad)).toBe(true);
  });

  it("resolves true after fonts.ready", async () => {
    expect(await waitForCardFonts({ fonts: { ready: Promise.resolve() } })).toBe(true);
    const load = vi.fn().mockRejectedValue(new Error("offline"));
    expect(await waitForCardFonts({ fonts: { ready: Promise.resolve(), load } })).toBe(true);
    expect(load).toHaveBeenCalled();
  });
});

describe("renderVerdictCardCanvas", () => {
  const formats = ["portrait", "landscape"] as const;

  it("tolerates getContext throwing", () => {
    const c = document.createElement("canvas");
    vi.spyOn(c, "getContext").mockImplementation(() => {
      throw new Error("no canvas");
    });
    expect(() => renderVerdictCardCanvas(c, { profile, verdict, network, locale: "th", format: "landscape" })).not.toThrow();
    expect([c.width, c.height]).toEqual([1200, 630]);
  });

  for (const format of formats) {
    it(format + ": draws stations, verdict, monthly values and the Thai cashflow strip", () => {
      const fake = createFakeContext();
      const c = document.createElement("canvas");
      vi.spyOn(c, "getContext").mockImplementation((() => fake.ctx) as unknown as HTMLCanvasElement["getContext"]);
      renderVerdictCardCanvas(c, { profile, verdict, network, locale: "th", format });
      const all = fake.texts.join("\n");
      const n8 = network.stations.find((s) => s.id === "N8")!;
      const e9 = network.stations.find((s) => s.id === "E9")!;
      expect(fake.texts).toContain(n8.nameTh);
      expect(fake.texts).toContain(e9.nameTh);
      expect(fake.texts).toContain(CASHFLOW_TEXT_TH);
      expect(CASHFLOW_TEXT_TH).toBe("จ่ายเต็มหน้าประตู → เป๋าตังโอนคืนใน 3 วันทำการ");
      expect(all).toContain("17–45 บาท 8 สาย");
      expect(all).toContain("4,800");
      expect(all).toContain("1,100 บาท/เดือน");
      expect(all).toContain("15 ธ.ค. 2569");
      for (const bad of JARGON) expect(all).not.toContain(bad);
      for (const code of ["N8", "E9", "CEN"]) expect(fake.texts).not.toContain(code);
      // Thai web fonts are requested by name
      expect(fake.fonts.every((f) => f.includes("IBM Plex Sans Thai"))).toBe(true);
      // Line-colour dots are drawn as arcs next to station names
      expect(fake.calls.filter((k) => k.startsWith("arc(")).length).toBeGreaterThanOrEqual(4);
    });
  }

  it("handles a 'normal fare' verdict, card warning and many trips without throwing", () => {
    const fake = createFakeContext();
    const c = document.createElement("canvas");
    vi.spyOn(c, "getContext").mockImplementation((() => fake.ctx) as unknown as HTMLCanvasElement["getContext"]);
    const v: RecommendationVerdict = { ...verdict, recommendedScheme: "normal", emvReady: false };
    const many = { ...profile, trips: [...profile.trips, ...profile.trips, { ...profile.trips[0]!, originId: "UNKNOWN" }] };
    for (const format of formats) {
      expect(() => renderVerdictCardCanvas(c, { profile: many, verdict: v, network, locale: "th", format })).not.toThrow();
    }
    const all = fake.texts.join("\n");
    expect(all).toContain("จ่ายตามปกติก็คุ้มที่สุด");
    expect(all).toContain("ต้องใช้บัตรเครดิต/เดบิตแบบแตะจ่าย");
    expect(all).toContain("และอีก");
  });
});
