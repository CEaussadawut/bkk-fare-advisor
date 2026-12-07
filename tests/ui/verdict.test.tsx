import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PolicyChecklist, PolicyFaqDialog, VerdictDashboard } from "../../src/components/verdict";
import { useAdvisorStore } from "../../src/state/store";

const s = () => useAdvisorStore.getState();

// jsdom does not implement <dialog> modal methods.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  });
});

beforeEach(() => {
  act(() => {
    s().resetToDefault();
    s().setLocale("th");
    useAdvisorStore.setState((st) => ({
      verdict: {
        ...st.verdict,
        monthlySavingsVsNormalThb: 640,
        yearlySavingsVsNormalThb: 7680,
        schemes: {
          ...st.verdict.schemes,
          cap_17_45: {
            ...st.verdict.schemes.cap_17_45,
            monthlyThb: 1200,
            upfrontEmvMonthlyThb: 1840,
            cashbackMonthlyThb: 640,
          },
        },
      },
    }));
  });
});
afterEach(cleanup);

describe("VerdictDashboard", () => {
  it("shows headline, savings, cashflow and comparison table in plain Thai", () => {
    render(<VerdictDashboard />);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("แนะนำให้เลือก: สิทธิ 17–45 บาท");
    expect(screen.getByText("ประหยัดประมาณ 640 บาท/เดือน (ปีละ 7,680 บาท)")).toBeTruthy();
    expect(screen.getByText(/1\. แตะบัตรจ่ายเต็มหน้าประตูไปก่อน: เฉลี่ยเดือนละ 1,840 บาท/)).toBeTruthy();
    expect(screen.getByText(/2\. แอปฯ เป๋าตังโอนส่วนต่างคืนให้ใน 3 วันทำการ: เดือนละ 640 บาท/)).toBeTruthy();
    expect(screen.getByText(/3\. สรุปจ่ายจริงสุทธิ: เฉลี่ยเดือนละ 1,200 บาท/)).toBeTruthy();

    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader")).toHaveLength(4);
    expect(within(table).getAllByRole("rowheader")).toHaveLength(5);
    expect(table.querySelector('th[scope="col"]')).toBeTruthy();
  });

  it("never leaks jargon", () => {
    const { container } = render(<VerdictDashboard />);
    expect(container.textContent).not.toMatch(/T\+3|G-Wallet|Clearing House|EMV Contactless|BTSC|PAID_MULTI/);
  });

  it("wires the map zone buttons", () => {
    render(<VerdictDashboard />);
    fireEvent.click(screen.getByRole("button", { name: "เฉพาะม่วง–แดง (40฿/วัน)" }));
    expect(s().highlightedZone).toBe("flat_40_day");
    fireEvent.click(screen.getByRole("button", { name: "ทั้ง 8 สาย (17–45฿)" }));
    expect(s().highlightedZone).toBe("all");
  });

  it("renders English when toggled", () => {
    render(<VerdictDashboard />);
    act(() => s().setLocale("en"));
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("We recommend: the 17–45 baht scheme");
  });
});

describe("PolicyChecklist", () => {
  it("lists 4 items and warns about a non-eligible card", () => {
    render(<PolicyChecklist />);
    expect(screen.getAllByRole("checkbox")).toHaveLength(4);
    expect(screen.queryByRole("status")).toBeNull();
    act(() => s().setCardType("rabbit_legacy"));
    expect(screen.getByRole("status")).toBeTruthy();
  });
});

describe("PolicyFaqDialog", () => {
  it("opens and closes the native dialog", () => {
    const onClose = vi.fn();
    const { container, rerender } = render(<PolicyFaqDialog open={false} onClose={onClose} />);
    const dlg = container.querySelector("dialog") as HTMLDialogElement;
    expect(dlg.hasAttribute("open")).toBe(false);
    expect(dlg.getAttribute("role")).toBeNull();
    expect(dlg.getAttribute("aria-modal")).toBeNull();

    rerender(<PolicyFaqDialog open onClose={onClose} />);
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
    expect(dlg.hasAttribute("open")).toBe(true);
    expect(dlg.querySelectorAll("dt")).toHaveLength(6);

    fireEvent.click(screen.getByText("ปิด", { selector: "button" }));
    expect(dlg.hasAttribute("open")).toBe(false);
    expect(onClose).toHaveBeenCalled();
  });

  it("light-dismisses only when press and release are both on the backdrop", () => {
    const onClose = vi.fn();
    const { container } = render(<PolicyFaqDialog open onClose={onClose} />);
    const dlg = container.querySelector("dialog") as HTMLDialogElement;
    const inner = dlg.querySelector("h2") as HTMLElement;

    fireEvent.pointerDown(inner);
    fireEvent.pointerUp(dlg);
    expect(dlg.hasAttribute("open")).toBe(true);

    fireEvent.pointerDown(dlg);
    fireEvent.pointerUp(dlg);
    expect(dlg.hasAttribute("open")).toBe(false);
    expect(onClose).toHaveBeenCalled();
  });

  it("links to the source", () => {
    const { container } = render(<PolicyFaqDialog open onClose={() => {}} />);
    expect(container.querySelector('a[href*="thairath.co.th"]')).toBeTruthy();
  });
});
