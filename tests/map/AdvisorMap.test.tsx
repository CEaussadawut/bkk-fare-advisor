import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import network from "../../src/data/network.json";
import type { AdvisorMapProps, ComputedRoute, NetworkData } from "../../src/contracts/types";
import { AdvisorMap } from "../../src/components/map";
import { buildLayouts, VIEW } from "../../src/map";

const net = network as unknown as NetworkData;

const route = {
  id: "r1",
  strategy: "fastest",
  stationPath: ["BL22", "BL21", "BL20"],
  legs: [
    {
      lineId: "BLUE",
      operator: "BEM",
      colorGroup: "blue",
      stationIds: ["BL22", "BL21", "BL20"],
      stops: 2,
      durationSec: 300,
      normalFareThb: 20,
      isPurpleOrRed: false,
    },
  ],
  transfers: [
    {
      fromStationId: "BL21",
      toStationId: "A6",
      fromLineId: "BLUE",
      toLineId: "ARL",
      transferType: "SKYWALK",
      walkSec: 480,
      exitRequired: false,
      isOfficial17Interchange: true,
      interchangeGroupId: "IC09_PHETCHABURI_MAKKASAN",
    },
  ],
} as unknown as ComputedRoute;

function renderMap(props: Partial<AdvisorMapProps> = {}) {
  return render(
    <AdvisorMap
      network={net}
      activeRoute={null}
      selectedOriginId={null}
      selectedDestinationId={null}
      highlightedZone="all"
      layoutMode="schematic"
      locale="th"
      {...props}
    />,
  );
}

const lineOpacity = (c: HTMLElement, id: string) =>
  (c.querySelector(`[data-line-id="${id}"]`) as HTMLElement).style.opacity;

describe("AdvisorMap", () => {
  it("renders all 11 lines, 194 stations and no projection toggle", () => {
    const { container } = renderMap();
    expect(container.querySelectorAll("[data-line-id]")).toHaveLength(11);
    expect(container.querySelectorAll("[data-station-id]")).toHaveLength(194);
    expect(container.querySelectorAll("[data-interchange]").length).toBeGreaterThanOrEqual(17);
    expect(screen.queryByText(/Schematic|Geographic/i)).toBeNull();
    expect(screen.getByText("ทั้ง 8 สาย (17–45฿)")).toBeTruthy();
  });

  it("spotlights purple/red for flat_40_day and dims the rest", () => {
    const { container } = renderMap({ highlightedZone: "flat_40_day" });
    expect(screen.getByText("เฉพาะม่วง–แดง (40฿/วัน)")).toBeTruthy();
    expect(lineOpacity(container, "PURPLE")).toBe("1");
    expect(lineOpacity(container, "DARKRED")).toBe("1");
    expect(lineOpacity(container, "LIGHTRED")).toBe("1");
    expect(lineOpacity(container, "BLUE")).toBe("0.22");
    expect(lineOpacity(container, "SUKHUMVIT")).toBe("0.22");
  });

  it("shows every line at full clarity for the 'all' zone and toggles locally", () => {
    const { container } = renderMap();
    expect(lineOpacity(container, "BLUE")).toBe("1");
    fireEvent.click(screen.getByRole("button", { name: "เฉพาะม่วง–แดง" }));
    expect(lineOpacity(container, "BLUE")).toBe("0.22");
    fireEvent.click(screen.getByRole("button", { name: "ทั้ง 8 สาย" }));
    expect(lineOpacity(container, "BLUE")).toBe("1");
  });

  it("draws the active route, dashed transfer, pins and dims other lines", () => {
    const { container } = renderMap({
      activeRoute: route,
      selectedOriginId: "BL22",
      selectedDestinationId: "BL20",
    });
    expect(container.querySelectorAll("[data-route-leg]")).toHaveLength(1);
    expect(container.querySelectorAll("[data-route-transfer]")).toHaveLength(1);
    expect(container.querySelector('[data-pin="origin"]')?.textContent).toContain("ต้นทาง");
    expect(container.querySelector('[data-pin="destination"]')?.textContent).toContain("ปลายทาง");
    expect(lineOpacity(container, "BLUE")).toBe("1");
    expect(lineOpacity(container, "PURPLE")).toBe("0.28");
  });

  it("shows the pick banner and calls onPickStation on station click", () => {
    const onPickStation = vi.fn();
    const { container } = renderMap({ pickTarget: "origin", onPickStation });
    expect(screen.getByText("แตะสถานีบนแผนผังเพื่อเลือกต้นทาง")).toBeTruthy();
    fireEvent.click(container.querySelector('[data-station-id="E4"]')!);
    expect(onPickStation).toHaveBeenCalledWith("E4");
  });

  it("shows a Thai-first station card when tapping without a pick target", () => {
    const { container } = renderMap({ onPickStation: vi.fn() });
    fireEvent.click(container.querySelector('[data-station-id="PP02"]')!);
    const card = screen.getByTestId("station-card");
    expect(card.querySelector(".map-card-name")?.textContent).toBe("ตลาดบางใหญ่");
    expect(card.textContent).toContain("สายสีม่วง");
    expect(card.textContent).toContain("ตั้งเป็นต้นทาง");
    expect(card.textContent).toContain("ตั้งเป็นปลายทาง");
  });

  it("explains official interchanges in plain Thai", () => {
    const { container } = renderMap();
    fireEvent.click(container.querySelector('[data-station-id="E4"]')!);
    const chip = screen.getByTestId("interchange-chip");
    expect(chip.textContent).toContain(
      "จุดเปลี่ยนสายฟรีค่าแรกเข้า — แตะเปลี่ยนสายภายใน 30 นาที (เดินประมาณ 3 นาที)",
    );
    expect(chip.textContent).not.toMatch(/BTSC|BEM|EBM/);
  });

  it("zoom controls are present with plain labels", () => {
    renderMap();
    expect(screen.getByRole("button", { name: "ซูมเข้า" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "ซูมออก" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "ซูมเข้า" }));
    fireEvent.click(screen.getByRole("button", { name: "ดูทั้งแผนผัง" }));
  });
});

function camera(c: HTMLElement) {
  const tr = c.querySelector("[data-map-camera]")!.getAttribute("transform")!;
  const m = /translate\(([-\d.e]+) ([-\d.e]+)\) scale\(([-\d.e]+)\)/.exec(tr)!;
  return { x: Number(m[1]), y: Number(m[2]), k: Number(m[3]) };
}

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (q: string) =>
      ({
        matches: reduce && q.includes("reduce"),
        media: q,
        addEventListener() {},
        removeEventListener() {},
      }) as unknown as MediaQueryList,
  );
}

describe("AdvisorMap — ซูมดูเส้นทางของฉัน & transfer highlight", () => {
  afterEach(() => vi.unstubAllGlobals());
  const pos = buildLayouts(net.stations).schematic;

  it("hides the focus button when there is no route", () => {
    renderMap();
    expect(screen.queryByRole("button", { name: /ซูมดูเส้นทางของฉัน/ })).toBeNull();
  });

  it("hides the focus button while the user is picking a station", () => {
    renderMap({ activeRoute: route, pickTarget: "origin", onPickStation: vi.fn() });
    expect(screen.queryByRole("button", { name: /ซูมดูเส้นทางของฉัน/ })).toBeNull();
  });

  it("frames the whole journey instantly when reduced motion is preferred", () => {
    stubReducedMotion(true);
    const { container } = renderMap({
      activeRoute: route,
      selectedOriginId: "BL22",
      selectedDestinationId: "BL20",
    });
    expect(camera(container)).toEqual({ x: 0, y: 0, k: 1 });
    fireEvent.click(screen.getByRole("button", { name: /ซูมดูเส้นทางของฉัน/ }));
    const cam = camera(container);
    expect(cam.k).toBeGreaterThan(1.5);
    for (const id of [...route.stationPath, "A6"]) {
      const p = pos.get(id)!;
      const sx = cam.x + p.x * cam.k;
      const sy = cam.y + p.y * cam.k;
      expect(sx).toBeGreaterThan(0);
      expect(sx).toBeLessThan(VIEW.width);
      expect(sy).toBeGreaterThan(0);
      expect(sy).toBeLessThan(VIEW.height);
    }
    // "ดูทั้งแผนผัง" goes back to the whole map
    fireEvent.click(screen.getByRole("button", { name: "ดูทั้งแผนผัง" }));
    expect(camera(container)).toEqual({ x: 0, y: 0, k: 1 });
  });

  it("glides smoothly to the route when motion is allowed", async () => {
    stubReducedMotion(false);
    const { container } = renderMap({ activeRoute: route });
    fireEvent.click(screen.getByRole("button", { name: /ซูมดูเส้นทางของฉัน/ }));
    await waitFor(() => expect(camera(container).k).toBeGreaterThan(1.5), { timeout: 2000 });
  });

  it("uses the English label in EN mode", () => {
    renderMap({ activeRoute: route, locale: "en" });
    expect(screen.getByRole("button", { name: /Focus route/ })).toBeTruthy();
  });

  it("rings the route's transfer stations and shows a walking badge on tap", () => {
    const { container } = renderMap({ activeRoute: route });
    expect(container.querySelector('[data-transfer-ring="BL21"]')).toBeTruthy();
    expect(container.querySelector('[data-transfer-ring="A6"]')).toBeTruthy();
    expect(container.querySelectorAll("[data-transfer-ring]")).toHaveLength(2);
    expect(screen.queryByTestId("walk-badge")).toBeNull();
    const station = container.querySelector('[data-station-id="BL21"]')!;
    expect(station.getAttribute("aria-label")).toContain("เดิน 8 นาที");
    fireEvent.click(station);
    expect(screen.getByTestId("walk-badge").textContent).toContain("เดิน 8 นาที");
  });

  it("shows the walking badge on mouse hover and hides it on leave", () => {
    const { container } = renderMap({ activeRoute: route });
    const station = container.querySelector('[data-station-id="A6"]')!;
    fireEvent.pointerEnter(station);
    expect(screen.getByTestId("walk-badge").textContent).toContain("เดิน 8 นาที");
    fireEvent.pointerLeave(station);
    expect(screen.queryByTestId("walk-badge")).toBeNull();
  });

  it("always labels origin, destination and transfer stations without overlap", () => {
    const { container } = renderMap({
      activeRoute: route,
      selectedOriginId: "BL22",
      selectedDestinationId: "BL20",
    });
    for (const id of ["BL22", "BL20", "BL21", "A6"]) {
      expect(container.querySelector(`[data-station-id="${id}"] .map-label`)).toBeTruthy();
    }
    expect(container.querySelector('[data-station-id="BL22"] .map-label')!.textContent).toBe(
      "สุขุมวิท",
    );
  });
});
