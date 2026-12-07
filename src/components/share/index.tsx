/**
 * STUB BARREL — Replaced by Worker 4 (src/components/share/**).
 */

import type { ShareBarProps, ShareModalProps } from "../../contracts/types";

export function ShareBar({ locale, onOpenCardModal }: ShareBarProps) {
  return (
    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
      <button type="button" className="advisor-btn" onClick={onOpenCardModal}>
        {locale === "th" ? "แชร์ผลคำนวณ" : "Share Result"}
      </button>
    </div>
  );
}

export function ShareCardModal({ open, onClose, locale }: ShareModalProps) {
  if (!open) return null;
  return (
    <dialog open aria-label={locale === "th" ? "การ์ดแชร์ผลคำนวณ" : "Share Card"}>
      <div style={{ padding: "1.25rem" }}>
        <p>{locale === "th" ? "การ์ดแชร์ผลคำนวณ (Worker 4)" : "Share Card Modal (Worker 4)"}</p>
        <button type="button" className="advisor-btn" onClick={onClose}>
          {locale === "th" ? "ปิด" : "Close"}
        </button>
      </div>
    </dialog>
  );
}
