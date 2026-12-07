import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PRESET_PROFILES } from "../../src/contracts/defaults";
import { PlannerPanel, PresetBar, daysUntilRegistration } from "../../src/components/planner";
import { useAdvisorStore } from "../../src/state/store";

const s = () => useAdvisorStore.getState();

beforeEach(() => {
  act(() => {
    s().resetToDefault();
    s().setLocale("th");
  });
});
afterEach(cleanup);

describe("daysUntilRegistration", () => {
  it("counts Bangkok calendar days", () => {
    expect(daysUntilRegistration(new Date("2026-12-08T10:00:00+07:00"))).toBe(7);
    expect(daysUntilRegistration(new Date("2026-12-14T23:30:00+07:00"))).toBe(1);
    expect(daysUntilRegistration(new Date("2026-12-15T00:10:00+07:00"))).toBe(0);
    expect(daysUntilRegistration(new Date("2027-01-02T12:00:00+07:00"))).toBeLessThan(0);
  });
});

describe("PresetBar", () => {
  it("renders 5 presets and the registration tip", () => {
    render(<PresetBar />);
    expect(screen.getAllByRole("button")).toHaveLength(PRESET_PROFILES.length);
    expect(screen.getByText(/ไม่ต้องแย่งกดวันแรก/)).toBeTruthy();
  });

  it("applies a preset and marks it active", () => {
    render(<PresetBar />);
    fireEvent.click(screen.getByRole("button", { name: /ชาวรังสิต/ }));
    expect(s().profile.trips[0].originId).toBe("RN10");
    expect(screen.getByRole("button", { name: /ชาวรังสิต/ }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("PlannerPanel", () => {
  it("shows the Rabbit warning only for ineligible cards", () => {
    render(<PlannerPanel />);
    const card = () => screen.getByLabelText("บัตรที่ใช้แตะขึ้นรถ");
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.change(card(), { target: { value: "rabbit_legacy" } });
    expect(screen.getByRole("alert").textContent).toContain("บัตร Rabbit รุ่นเดิม");
    fireEvent.change(card(), { target: { value: "cash_token" } });
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.change(card(), { target: { value: "mrt_emv" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("edits days, round trip, passenger type and swaps stations", () => {
    render(<PlannerPanel />);
    const before = s().profile.trips[0];
    fireEvent.click(screen.getByRole("button", { name: "6 วัน" }));
    expect(s().profile.trips[0].daysPerWeek).toBe(6);
    fireEvent.click(screen.getByRole("button", { name: "เที่ยวเดียว" }));
    expect(s().profile.trips[0].roundTrip).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: /นักเรียน\/นักศึกษา/ }));
    expect(s().profile.passengerType).toBe("student");
    fireEvent.click(screen.getByRole("button", { name: /สลับต้นทาง-ปลายทาง/ }));
    expect(s().profile.trips[0].originId).toBe(before.destinationId);
  });

  it("keeps power-user controls inside a collapsed disclosure", () => {
    const { container } = render(<PlannerPanel />);
    const details = container.querySelector("details") as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(within(details).getByText("ปรับแต่งเพิ่มเติม (ไม่บังคับ)")).toBeTruthy();
    fireEvent.click(within(details).getByRole("button", { name: /เพิ่มเส้นทางอื่น/ }));
    expect(s().profile.trips).toHaveLength(2);
    fireEvent.click(within(details).getByLabelText("แวะทำธุระระหว่างเปลี่ยนสายเกิน 30 นาที"));
    expect(s().profile.trips[1].viaTransferBreakOver30Min).toBe(true);
  });

  it("switches labels to English and back", () => {
    render(<PlannerPanel />);
    act(() => s().setLocale("en"));
    expect(screen.getByText("Your daily commute")).toBeTruthy();
    act(() => s().setLocale("th"));
    expect(screen.getByText("เลือกเส้นทางเดินทางประจำของคุณ")).toBeTruthy();
  });
});
