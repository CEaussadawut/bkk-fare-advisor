import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ShareBar, ShareCardModal } from "../../src/components/share";
import { renderVerdictCardCanvas } from "../../src/share";
import { network, profile, verdict } from "./fixtures";

const writeText = vi.fn().mockResolvedValue(undefined);

beforeEach(() => {
  writeText.mockClear();
  // jsdom has no canvas: behave like a browser without 2D support (and skip its console warning).
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  // jsdom lacks <dialog> methods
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
});

describe("ShareBar", () => {
  it("copies link and announces it", async () => {
    render(<ShareBar profile={profile} verdict={verdict} network={network} locale="th" onOpenCardModal={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "คัดลอกลิงก์" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain("?p=");
    await waitFor(() => expect(screen.getByText("คัดลอกลิงก์แล้ว")).toBeTruthy());
    expect(document.querySelector("[aria-live='polite']")).not.toBeNull();
  });

  it("copies summary text", async () => {
    render(<ShareBar profile={profile} verdict={verdict} network={network} locale="th" onOpenCardModal={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "คัดลอกข้อความสรุป" }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText.mock.calls[0][0]).toContain("ผลเทียบสิทธิรถไฟฟ้า 2570");
  });

  it("opens the card modal from the primary button", () => {
    const open = vi.fn();
    render(<ShareBar profile={profile} verdict={verdict} network={network} locale="th" onOpenCardModal={open} />);
    fireEvent.click(screen.getByRole("button", { name: /สร้างรูปสรุปส่ง LINE/ }));
    expect(open).toHaveBeenCalled();
  });
});

describe("ShareCardModal", () => {
  it("opens dialog, switches format and closes", () => {
    const onClose = vi.fn();
    const { container } = render(
      <ShareCardModal open onClose={onClose} profile={profile} verdict={verdict} network={network} locale="th" />,
    );
    const dialog = container.querySelector("dialog")!;
    expect(dialog.hasAttribute("open")).toBe(true);
    expect(dialog.getAttribute("role")).toBeNull();
    expect(dialog.getAttribute("aria-modal")).toBeNull();
    const canvas = container.querySelector("canvas")!;
    expect(canvas.width).toBe(1080);
    fireEvent.click(screen.getByRole("button", { name: /รูปแนวนอน/ }));
    expect(canvas.width).toBe(1200);
    expect(canvas.height).toBe(630);
    fireEvent.click(screen.getByRole("button", { name: "ปิด" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("renderer tolerates a missing 2d context", () => {
    const c = document.createElement("canvas");
    expect(() =>
      renderVerdictCardCanvas(c, { profile, verdict, network, locale: "th", format: "portrait" }),
    ).not.toThrow();
    expect(c.width).toBe(1080);
  });
});
