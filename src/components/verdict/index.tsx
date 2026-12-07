/**
 * STUB BARREL — Replaced by Worker 3 (src/components/verdict/**).
 */

import { useAdvisorStore } from "../../state/store";

export function VerdictDashboard() {
  const verdict = useAdvisorStore((s) => s.verdict);
  const locale = useAdvisorStore((s) => s.locale);
  return (
    <section className="advisor-card" aria-label={locale === "th" ? "สรุปคำแนะนำสิทธิ" : "Verdict"}>
      <h2 style={{ marginTop: 0 }}>{locale === "th" ? verdict.headlineTh : verdict.headlineEn}</h2>
      <p style={{ marginBottom: 0, color: "var(--text-secondary)" }}>
        {locale === "th" ? verdict.reasonTh : verdict.reasonEn}
      </p>
    </section>
  );
}

export function PolicyChecklist() {
  const locale = useAdvisorStore((s) => s.locale);
  return (
    <section className="advisor-card" aria-label={locale === "th" ? "เช็กลิสต์ก่อนลงทะเบียนเป๋าตัง" : "Pao Tang Checklist"}>
      <p style={{ margin: 0 }}>
        {locale === "th" ? "เช็กบัตรแตะจ่ายและจุดเชื่อมต่อก่อนลงทะเบียนเป๋าตัง" : "Check your contactless card & interchanges before registering"}
      </p>
    </section>
  );
}

export function PolicyFaqDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <dialog open aria-label="Policy FAQ">
      <div style={{ padding: "1.25rem" }}>
        <h2>กติกา 17–45 บาท vs 40 บาทตลอดวัน</h2>
        <button type="button" className="advisor-btn" onClick={onClose}>
          ปิด
        </button>
      </div>
    </dialog>
  );
}
