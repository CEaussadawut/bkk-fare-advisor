/**
 * STUB BARREL — Replaced by Worker 2 (src/components/map/**).
 */

import type { AdvisorMapProps, StationComboboxProps } from "../../contracts/types";

export function AdvisorMap({ network, locale }: AdvisorMapProps) {
  return (
    <section className="advisor-card" aria-label={locale === "th" ? "แผนผังรถไฟฟ้า" : "Transit Map"}>
      <p style={{ margin: 0, color: "var(--text-secondary)" }}>
        {locale === "th"
          ? `แผนผังรถไฟฟ้า (${network.stations.length} สถานี ครอบคลุม 8 สาย)`
          : `Bangkok rail map (${network.stations.length} stations across 8 lines)`}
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
            {s.nameTh} ({s.nameEn})
          </option>
        ))}
      </select>
    </div>
  );
}
