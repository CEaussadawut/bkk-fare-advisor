/**
 * STUB BARREL — Replaced by Worker 3 (src/components/planner/**).
 */

import { PRESET_PROFILES } from "../../contracts/defaults";
import { useAdvisorStore } from "../../state/store";

export function PresetBar() {
  const locale = useAdvisorStore((s) => s.locale);
  const applyPreset = useAdvisorStore((s) => s.applyPreset);
  return (
    <section className="advisor-card" aria-label={locale === "th" ? "ตัวอย่างเส้นทางยอดนิยม" : "Popular Presets"}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
        {PRESET_PROFILES.map((p) => (
          <button key={p.id} type="button" className="advisor-btn" onClick={() => applyPreset(p.id)}>
            {locale === "th" ? p.nameTh : p.nameEn}
          </button>
        ))}
      </div>
    </section>
  );
}

export function PlannerPanel() {
  const locale = useAdvisorStore((s) => s.locale);
  return (
    <section className="advisor-card" aria-label={locale === "th" ? "ตั้งค่าการเดินทาง" : "Trip Planner"}>
      <h2 style={{ marginTop: 0 }}>
        {locale === "th" ? "เส้นทางเดินทางประจำ (Worker 3)" : "Commute Planner (Worker 3)"}
      </h2>
    </section>
  );
}
