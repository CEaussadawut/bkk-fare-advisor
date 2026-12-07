/**
 * STUB BARREL — Replaced by Worker 2 (src/components/map/**).
 */

import type { AdvisorMapProps, StationComboboxProps } from "../../contracts/types";

export function AdvisorMap({ network, layoutMode, locale }: AdvisorMapProps) {
  return (
    <section className="advisor-card" aria-label={locale === "th" ? "แผนที่โครงข่ายรถไฟฟ้า" : "Transit Map"}>
      <p style={{ margin: 0, color: "var(--text-secondary)" }}>
        {locale === "th"
          ? `แผนที่โครงข่าย (${network.stations.length} สถานี · โหมด ${layoutMode}) — กำลังรอ Worker 2`
          : `Network map (${network.stations.length} stations · ${layoutMode}) — pending Worker 2`}
      </p>
    </section>
  );
}

export function StationCombobox({ id, label, value, stations, onChange }: StationComboboxProps) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {stations.map((s) => (
          <option key={s.id} value={s.id}>
            {s.id} {s.nameTh} ({s.nameEn})
          </option>
        ))}
      </select>
    </div>
  );
}
