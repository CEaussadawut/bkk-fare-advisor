import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComputedRoute, TripComparisonBreakdown } from "../../src/contracts/types";
import { PlannerPanel } from "../../src/components/planner";
import { CHECKLIST_STORAGE_KEY, PolicyChecklist, VerdictDashboard } from "../../src/components/verdict";
import { useAdvisorStore } from "../../src/state/store";

const s = () => useAdvisorStore.getState();
// Actions some tests swap for spies; restored after every test so nothing leaks.
const ORIGINAL_ACTIONS = {
  resetToDefault: s().resetToDefault,
  selectRouteForTrip: s().selectRouteForTrip,
};

function withRoutes(b: TripComparisonBreakdown, selected = 0): TripComparisonBreakdown {
  const base = b.selectedRoute as ComputedRoute;
  const routes: ComputedRoute[] = [
    { ...base, id: "r-fast", strategy: "fastest", totalDurationMin: 52, normalFareOneWayThb: 71 },
    { ...base, id: "r-few", strategy: "fewest_transfers", totalDurationMin: 61, normalFareOneWayThb: 64 },
    { ...base, id: "r-cheap", strategy: "lowest_normal_fare", totalDurationMin: 70, normalFareOneWayThb: 48 },
  ];
  return { ...b, routes, selectedRoute: routes[selected] };
}

/** Inject a multi-route breakdown for the first trip (the Wave 1 engine returns one route). */
function injectRoutes(selected = 0) {
  useAdvisorStore.setState((st) => ({
    verdict: {
      ...st.verdict,
      tripBreakdowns: st.verdict.tripBreakdowns.map((b, i) => (i === 0 ? withRoutes(b, selected) : b)),
    },
  }));
}

beforeEach(() => {
  localStorage.clear();
  act(() => {
    s().resetToDefault();
    s().setLocale("th");
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useAdvisorStore.setState(ORIGINAL_ACTIONS);
});

describe("PlannerPanel — step cues & reset", () => {
  it("shows numbered step headings", () => {
    render(<PlannerPanel />);
    const steps = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(steps).toEqual(["1เลือกสถานีต้นทาง – ปลายทาง", "2ความถี่ ประเภทผู้โดยสาร และบัตรที่ใช้"]);
  });

  it("'เริ่มใหม่' calls resetToDefault and restores the default profile", () => {
    render(<PlannerPanel />);
    const initial = s().profile;
    fireEvent.click(screen.getByRole("button", { name: "6 วัน" }));
    fireEvent.click(screen.getByRole("button", { name: /นักเรียน\/นักศึกษา/ }));
    expect(s().profile).not.toEqual(initial);

    const spy = vi.fn(ORIGINAL_ACTIONS.resetToDefault);
    act(() => useAdvisorStore.setState({ resetToDefault: spy }));
    fireEvent.click(screen.getByRole("button", { name: /เริ่มใหม่/ }));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(s().profile).toEqual(initial);
    expect(screen.getByRole("button", { name: "6 วัน" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("keeps the reset label in English too", () => {
    render(<PlannerPanel />);
    act(() => s().setLocale("en"));
    expect(screen.getByRole("button", { name: /Start over/ })).toBeTruthy();
  });
});

describe("VerdictDashboard — route switcher", () => {
  it("hides the chips when there is only one route", () => {
    render(<VerdictDashboard />);
    expect(screen.queryByRole("group", { name: /เลือกวิธีเดินทาง/ })).toBeNull();
  });

  it("shows plain-Thai route chips and calls selectRouteForTrip on click", () => {
    act(() => injectRoutes(0));
    render(<VerdictDashboard />);
    const group = screen.getByRole("group", { name: /เลือกวิธีเดินทาง/ });
    const chips = within(group).getAllByRole("button");
    expect(chips.map((c) => c.textContent)).toEqual([
      "เส้นทางเร็วสุด52 นาที · ปกติ 71 บาท",
      "ต่อรถน้อยสุด61 นาที · ปกติ 64 บาท",
      "ค่าโดยสารปกติต่ำสุด70 นาที · ปกติ 48 บาท",
    ]);
    expect(chips[0].getAttribute("aria-pressed")).toBe("true");

    const tripId = s().verdict.tripBreakdowns[0].tripId;
    const select = vi.fn();
    act(() => useAdvisorStore.setState({ selectRouteForTrip: select, activeTripId: "other" }));
    fireEvent.click(chips[2]);
    expect(select).toHaveBeenCalledWith(tripId, 2);
    // The map follows the active trip, so the switcher focuses it too.
    expect(s().activeTripId).toBe(tripId);
  });

  it("reflects the engine's selected route and updates the stored choice", () => {
    act(() => injectRoutes(1));
    render(<VerdictDashboard />);
    const chips = within(screen.getByRole("group", { name: /เลือกวิธีเดินทาง/ })).getAllByRole("button");
    expect(chips.map((c) => c.getAttribute("aria-pressed"))).toEqual(["false", "true", "false"]);
    fireEvent.click(chips[2]);
    expect(s().profile.trips[0].selectedRouteIndex).toBe(2);
  });

  it("highlights the winning scheme with a 'คุ้มที่สุด' badge in bars and table", () => {
    const { container } = render(<VerdictDashboard />);
    expect(container.querySelectorAll(".verdict-bar[data-best]")).toHaveLength(1);
    const head = container.querySelector("thead th[data-best]") as HTMLElement;
    expect(head.textContent).toContain("คุ้มที่สุด");
    expect(container.querySelectorAll("tbody td[data-best]")).toHaveLength(5);
    expect(screen.getAllByText("คุ้มที่สุด").length).toBe(2);
  });
});

describe("PolicyChecklist — 4-step Pao Tang guide", () => {
  it("renders the 4 everyday steps in Thai", () => {
    render(<PolicyChecklist />);
    expect(screen.getByRole("heading", { name: "วิธีรับสิทธิบนแอปฯ เป๋าตัง 4 ขั้นตอน" })).toBeTruthy();
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes).toHaveLength(4);
    expect(screen.getByLabelText(/เช็กบัตรแตะจ่ายในกระเป๋า/)).toBe(boxes[0]);
    expect(screen.getByLabelText(/เริ่ม 15 ธ\.ค\. 2569 — ไม่ต้องรีบวันแรก/)).toBe(boxes[1]);
    expect(screen.getByLabelText(/เปลี่ยนสายภายใน 30 นาที ณ 17 จุดเชื่อมต่อ/)).toBe(boxes[2]);
    expect(screen.getByLabelText(/รอรับส่วนต่างคืนเข้าเป๋าตังภายใน 3 วันทำการ/)).toBe(boxes[3]);
    expect(screen.getByText("ทำแล้ว 0 จาก 4 ขั้นตอน")).toBeTruthy();
  });

  it("persists ticked steps across remounts", () => {
    const first = render(<PolicyChecklist />);
    fireEvent.click(screen.getAllByRole("checkbox")[0]);
    fireEvent.click(screen.getAllByRole("checkbox")[2]);
    expect(JSON.parse(localStorage.getItem(CHECKLIST_STORAGE_KEY) ?? "null")).toEqual([0, 2]);
    expect(screen.getByText("ทำแล้ว 2 จาก 4 ขั้นตอน")).toBeTruthy();
    first.unmount();

    render(<PolicyChecklist />);
    const boxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes.map((b) => b.checked)).toEqual([true, false, true, false]);
    fireEvent.click(boxes[0]);
    expect(JSON.parse(localStorage.getItem(CHECKLIST_STORAGE_KEY) ?? "null")).toEqual([2]);
  });

  it("celebrates when all steps are done", () => {
    render(<PolicyChecklist />);
    for (const box of screen.getAllByRole("checkbox")) fireEvent.click(box);
    expect(screen.getByText("พร้อมแล้ว! ครบทั้ง 4 ขั้นตอน")).toBeTruthy();
  });

  it("ignores corrupt saved data", () => {
    localStorage.setItem(CHECKLIST_STORAGE_KEY, '[1, 99, -1, "x", 1.5]');
    render(<PolicyChecklist />);
    const boxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes.map((b) => b.checked)).toEqual([false, true, false, false]);
    cleanup();
    localStorage.setItem(CHECKLIST_STORAGE_KEY, "{not json");
    render(<PolicyChecklist />);
    expect((screen.getAllByRole("checkbox") as HTMLInputElement[]).some((b) => b.checked)).toBe(false);
  });

  it("still works when storage throws (private mode)", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    render(<PolicyChecklist />);
    const box = screen.getAllByRole("checkbox")[1] as HTMLInputElement;
    fireEvent.click(box);
    expect(box.checked).toBe(true);
  });

  it("never leaks jargon", () => {
    const { container } = render(<PolicyChecklist />);
    expect(container.textContent).not.toMatch(/T\+3|G-Wallet|Clearing House|EMV Contactless/);
  });
});
