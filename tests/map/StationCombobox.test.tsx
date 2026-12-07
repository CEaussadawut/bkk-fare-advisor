import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import network from "../../src/data/network.json";
import type { NetworkData } from "../../src/contracts/types";
import { StationCombobox } from "../../src/components/map";

const net = network as unknown as NetworkData;

function setup(extra: Partial<Parameters<typeof StationCombobox>[0]> = {}) {
  const onChange = vi.fn();
  const onRequestMapPick = vi.fn();
  render(
    <StationCombobox
      id="origin"
      label="ต้นทาง"
      value="PP02"
      stations={net.stations}
      lines={net.lines}
      onChange={onChange}
      onRequestMapPick={onRequestMapPick}
      locale="th"
      {...extra}
    />,
  );
  return { onChange, onRequestMapPick, input: screen.getByRole("combobox") as HTMLInputElement };
}

describe("StationCombobox", () => {
  it("shows the selected station with Thai name first and a friendly line pill", () => {
    setup();
    expect(document.querySelector(".sc-selected-name")?.textContent).toBe("ตลาดบางใหญ่");
    expect(screen.getAllByText("สายสีม่วง").length).toBeGreaterThan(0);
  });

  it("opens with popular quick picks when empty", () => {
    const { input } = setup();
    fireEvent.focus(input);
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByRole("option").length).toBe(11);
    expect(screen.getByRole("option", { name: /สยาม/ })).toBeTruthy();
  });

  it("filters by Thai name and by station code", () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: "อโศก" } });
    expect(screen.getAllByRole("option").some((o) => o.textContent?.includes("อโศก"))).toBe(true);
    fireEvent.change(input, { target: { value: "BL14" } });
    expect(screen.getAllByRole("option")[0].textContent).toContain("พหลโยธิน");
  });

  it("selects with keyboard navigation", () => {
    const { input, onChange } = setup();
    fireEvent.change(input, { target: { value: "N9" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.getAttribute("aria-activedescendant")).toBeTruthy();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("N9");
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });

  it("closes on Escape without selecting", () => {
    const { input, onChange } = setup();
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("selects by clicking an option and excludes excludeStationId", () => {
    const { input, onChange } = setup({ excludeStationId: "E4" });
    fireEvent.change(input, { target: { value: "อโศก" } });
    expect(screen.queryByRole("option", { name: /^อโศก/ })).toBeNull();
    fireEvent.change(input, { target: { value: "สยาม" } });
    fireEvent.click(screen.getAllByRole("option")[0]);
    expect(onChange).toHaveBeenCalledWith("CEN");
  });

  it("fires onRequestMapPick and reflects the picking state", () => {
    const { onRequestMapPick } = setup({ isPickingOnMap: true });
    const btn = screen.getByRole("button", { name: "จิ้มบนแผนผัง" });
    expect(btn.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(btn);
    expect(onRequestMapPick).toHaveBeenCalledTimes(1);
  });

  it("finds stations by everyday landmarks and says why (ใกล้ …)", () => {
    const { input, onChange } = setup();
    fireEvent.change(input, { target: { value: "ไอคอนสยาม" } });
    const first = screen.getAllByRole("option")[0];
    expect(first.querySelector(".sc-option-name")?.textContent).toBe("เจริญนคร");
    expect(first.textContent).toContain("ใกล้ ไอคอนสยาม");
    fireEvent.change(input, { target: { value: "เทอร์มินอล 21" } });
    const opts = screen.getAllByRole("option");
    expect(opts[0].querySelector(".sc-option-name")?.textContent).toBe("อโศก");
    expect(opts[1].querySelector(".sc-option-name")?.textContent).toBe("สุขุมวิท");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("E4");
  });
});
