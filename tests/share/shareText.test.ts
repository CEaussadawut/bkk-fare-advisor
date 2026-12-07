import { describe, expect, it } from "vitest";
import { buildShareSummaryText } from "../../src/share/shareText";
import { network, profile, verdict } from "./fixtures";

const origin = network.stations.find((s) => s.id === "N8")!;
const dest = network.stations.find((s) => s.id === "E9")!;

describe("buildShareSummaryText", () => {
  const th = buildShareSummaryText(profile, verdict, network, "th");
  const en = buildShareSummaryText(profile, verdict, network, "en");

  it("Thai output has stations, scheme, savings, cashflow and registration date", () => {
    expect(th).toContain("🚇 ผลเทียบสิทธิรถไฟฟ้า 2570 (เป๋าตัง)");
    expect(th).toContain(origin.nameTh);
    expect(th).toContain(dest.nameTh);
    expect(th).toContain("17–45 บาท 8 สาย");
    expect(th).toContain("4,800");
    expect(th).toContain("แตะจ่ายด้วยบัตรก่อน แล้วเป๋าตังโอนส่วนต่างคืนใน 3 วันทำการ");
    expect(th).toContain("ลงทะเบียนเป๋าตังเริ่ม 15 ธ.ค. 2569 (เปลี่ยนสิทธิได้ 1 ครั้ง/ปี)");
  });

  it("has no jargon or station codes", () => {
    for (const bad of ["T+3", "G-Wallet", "EMV", "BTSC", "N8", "E9"]) {
      expect(th).not.toContain(bad);
    }
  });

  it("English output has names, scheme, savings and Dec 15 date", () => {
    expect(en).toContain(origin.nameEn);
    expect(en).toContain(dest.nameEn);
    expect(en).toContain("17–45 THB");
    expect(en).toContain("4,800");
    expect(en).toContain("Dec 15, 2026");
  });
});
