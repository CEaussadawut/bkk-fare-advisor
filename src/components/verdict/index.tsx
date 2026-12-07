import { useEffect, useId, useRef, useState } from "react";
import { COLOR_GROUP_META, POLICY_2570 } from "../../contracts/defaults";
import type {
  HighlightedZone,
  LineId,
  Locale,
  SchemeId,
  TripComparisonBreakdown,
} from "../../contracts/types";
import { NETWORK, getNormalFareTableSummary } from "../../engine";
import {
  formatThb,
  getStrings,
  isCardEligible,
  ruleCheckTitle,
  schemeLabel,
  tripDisplayName,
} from "../../i18n";
import { useAdvisorStore } from "../../state/store";
import "./verdict.css";

const SCHEME_ORDER: readonly SchemeId[] = ["normal", "cap_17_45", "flat_40_day"];

function stationName(id: string, locale: Locale): string {
  const st = NETWORK.stations.find((x) => x.id === id);
  if (!st) return id;
  return locale === "th" ? st.nameTh : st.nameEn;
}

function lineInfo(lineId: LineId) {
  return NETWORK.lines.find((l) => l.id === lineId);
}

function lineName(lineId: LineId, locale: Locale): string {
  const l = lineInfo(lineId);
  if (!l) return lineId;
  if (locale === "en") return l.nameEn;
  return l.nameTh || COLOR_GROUP_META[l.colorGroup].nameTh;
}

// ---------------------------------------------------------------------------

function TripSummary({ breakdown, index, locale }: { breakdown: TripComparisonBreakdown; index: number; locale: Locale }) {
  const s = getStrings(locale);
  const route = breakdown.selectedRoute;
  const name = tripDisplayName(breakdown, index, locale);
  return (
    <li className="verdict-trip">
      <h4>
        {name}: {stationName(breakdown.originId, locale)} → {stationName(breakdown.destinationId, locale)}
      </h4>
      {route ? (
        <ol className="verdict-legs">
          {route.legs.map((leg, i) => {
            const tr = route.transfers[i];
            return (
              <li key={`${leg.lineId}-${i}`}>
                <span
                  className="verdict-linedot"
                  style={{ background: lineInfo(leg.lineId)?.colorHex ?? "var(--border-strong)" }}
                  aria-hidden="true"
                />
                {s.legText(lineName(leg.lineId, locale), leg.stops)}
                {tr && (
                  <p className="verdict-transfer">
                    {s.transferText(stationName(tr.fromStationId, locale), Math.max(1, Math.ceil(tr.walkSec / 60)))}{" "}
                    {tr.isOfficial17Interchange ? (
                      <span className="verdict-badge verdict-badge-ok">{s.official17}</span>
                    ) : (
                      <span className="verdict-badge verdict-badge-warn">{s.notOfficial}</span>
                    )}
                    {tr.exitRequired && <span className="verdict-muted"> {s.walkExit}</span>}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="verdict-muted">{s.tripsEmpty}</p>
      )}
    </li>
  );
}

export function VerdictDashboard() {
  const uid = useId();
  const locale = useAdvisorStore((s) => s.locale);
  const verdict = useAdvisorStore((s) => s.verdict);
  const zone = useAdvisorStore((s) => s.highlightedZone);
  const setZone = useAdvisorStore((s) => s.setHighlightedZone);
  const s = getStrings(locale);
  const th = locale === "th";

  const best = verdict.schemes[verdict.recommendedScheme];
  const headline =
    verdict.confidence === "concession_wins"
      ? s.headlineKeep
      : verdict.recommendedScheme === "cap_17_45"
        ? s.headlineCap
        : verdict.recommendedScheme === "flat_40_day"
          ? s.headlineFlat
          : s.headlineNormal;

  const zones: { id: HighlightedZone; label: string }[] = [
    { id: "all", label: s.zoneAll },
    { id: "flat_40_day", label: s.zoneFlat },
  ];

  const maxMonthly = Math.max(1, ...SCHEME_ORDER.map((id) => verdict.schemes[id].monthlyThb));
  const rows: { label: string; value: (id: SchemeId) => number }[] = [
    { label: s.rowDaily, value: (id) => verdict.schemes[id].dailyAvgThb },
    { label: s.rowWeekly, value: (id) => verdict.schemes[id].weeklyThb },
    { label: s.rowMonthly, value: (id) => verdict.schemes[id].monthlyThb },
    { label: s.rowYearly, value: (id) => verdict.schemes[id].yearlyThb },
    { label: s.rowSaving, value: (id) => verdict.schemes[id].savingsVsNormalYearlyThb },
  ];
  const attention = verdict.ruleChecks.filter((r) => r.severity !== "info");

  return (
    <section className="advisor-card verdict" aria-label={s.verdictAria}>
      <div className="verdict-hero" data-scheme={verdict.recommendedScheme}>
        <h2 className="verdict-headline">{headline}</h2>
        {verdict.monthlySavingsVsNormalThb > 0 ? (
          <p className="verdict-savings">
            {s.savings(verdict.monthlySavingsVsNormalThb, verdict.yearlySavingsVsNormalThb)}
          </p>
        ) : (
          <p className="verdict-muted">{s.noSavings}</p>
        )}
        <p className="verdict-reason">{th ? verdict.reasonTh : verdict.reasonEn}</p>
      </div>

      <div className="verdict-zones" role="group" aria-label={s.zoneTitle}>
        {zones.map((z) => (
          <button
            key={z.id}
            type="button"
            className="verdict-zone"
            aria-pressed={zone === z.id}
            onClick={() => setZone(z.id)}
          >
            {z.label}
          </button>
        ))}
      </div>

      <section className="verdict-cash" aria-labelledby={`${uid}-cash`}>
        <h3 id={`${uid}-cash`}>{s.cashTitle}</h3>
        <ol>
          <li>{s.cashStep1(best.upfrontEmvMonthlyThb)}</li>
          <li>{s.cashStep2(best.cashbackMonthlyThb)}</li>
          <li>
            <strong>{s.cashStep3(best.upfrontEmvMonthlyThb - best.cashbackMonthlyThb)}</strong>
          </li>
        </ol>
      </section>

      <section aria-labelledby={`${uid}-cmp`}>
        <h3 id={`${uid}-cmp`}>{s.compareTitle}</h3>
        <ul className="verdict-bars">
          {SCHEME_ORDER.map((id) => {
            const sc = verdict.schemes[id];
            return (
              <li key={id}>
                <span className="verdict-bar-label">
                  {schemeLabel(id, locale)}
                  {id === verdict.recommendedScheme && (
                    <span className="verdict-badge verdict-badge-ok"> {s.recommendedTag}</span>
                  )}
                </span>
                <span className="verdict-bar-track" aria-hidden="true">
                  <span
                    className="verdict-bar-fill"
                    data-scheme={id}
                    style={{ inlineSize: `${Math.max(2, (sc.monthlyThb / maxMonthly) * 100)}%` }}
                  />
                </span>
                <span className="verdict-bar-value">
                  {sc.eligible ? `${formatThb(sc.monthlyThb)} ${s.baht}` : s.notEligible}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="verdict-table-wrap">
          <table className="verdict-table">
            <caption>{s.compareCaption}</caption>
            <thead>
              <tr>
                <th scope="col">{s.colMeasure}</th>
                <th scope="col">{s.schemeNormal}</th>
                <th scope="col">{s.schemeCap}</th>
                <th scope="col">{s.schemeFlat}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row">{r.label}</th>
                  {SCHEME_ORDER.map((id) => (
                    <td key={id}>{formatThb(r.value(id))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby={`${uid}-trips`}>
        <h3 id={`${uid}-trips`}>{s.tripsSummaryTitle}</h3>
        {verdict.tripBreakdowns.length === 0 ? (
          <p className="verdict-muted">{s.tripsEmpty}</p>
        ) : (
          <ul className="verdict-trips">
            {verdict.tripBreakdowns.map((b, i) => (
              <TripSummary key={b.tripId} breakdown={b} index={i} locale={locale} />
            ))}
          </ul>
        )}
      </section>

      {attention.length > 0 && (
        <section aria-labelledby={`${uid}-checks`}>
          <h3 id={`${uid}-checks`}>{s.checksTitle}</h3>
          <ul>
            {attention.map((r, i) => (
              <li key={`${r.code}-${i}`}>{ruleCheckTitle(r, locale)}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="verdict-note">
        <h3>{s.breakevenTitle}</h3>
        <p>{th ? verdict.breakevenNoteTh : verdict.breakevenNoteEn}</p>
        <p>{s.switchNote}</p>
      </section>
    </section>
  );
}

// ---------------------------------------------------------------------------

export function PolicyChecklist() {
  const uid = useId();
  const locale = useAdvisorStore((s) => s.locale);
  const cardType = useAdvisorStore((s) => s.profile.cardType);
  const s = getStrings(locale);
  const [checked, setChecked] = useState<ReadonlySet<number>>(new Set());

  const toggle = (i: number) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <section className="advisor-card verdict-checklist" aria-label={s.checklistAria}>
      <h3>{s.checklistTitle}</h3>
      {!isCardEligible(cardType) && (
        <p className="verdict-badge verdict-badge-warn" role="status">
          {s.checklistCardNotReady}
        </p>
      )}
      <ul>
        {s.checklistItems.map((item, i) => (
          <li key={i}>
            <label htmlFor={`${uid}-${i}`}>
              <input
                id={`${uid}-${i}`}
                type="checkbox"
                checked={checked.has(i)}
                onChange={() => toggle(i)}
              />
              <span>{item}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------

export function PolicyFaqDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOnBackdrop = useRef(false);
  const locale = useAdvisorStore((s) => s.locale);
  const s = getStrings(locale);
  const fares = getNormalFareTableSummary();

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      if (typeof dlg.showModal === "function") dlg.showModal();
      else dlg.setAttribute("open", "");
    } else if (!open && dlg.open) {
      if (typeof dlg.close === "function") dlg.close();
      else dlg.removeAttribute("open");
    }
  }, [open]);

  // Light dismiss: only close when both press and release happen on the backdrop
  // (the <dialog> element itself), so drags that start inside text don't dismiss it.
  return (
    <dialog
      ref={ref}
      className="verdict-faq"
      aria-label={s.faqAria}
      onClose={onClose}
      onCancel={onClose}
      onPointerDown={(e) => {
        pressedOnBackdrop.current = e.target === e.currentTarget;
      }}
      onPointerUp={(e) => {
        if (pressedOnBackdrop.current && e.target === e.currentTarget) ref.current?.close();
        pressedOnBackdrop.current = false;
      }}
    >
      <div className="verdict-faq-body">
        <div className="verdict-faq-head">
          <h2>{s.faqTitle}</h2>
          <button
            type="button"
            className="advisor-btn"
            aria-label={s.faqClose}
            onClick={() => ref.current?.close()}
          >
            ×
          </button>
        </div>
        <dl>
          {s.faq.map((item) => (
            <div key={item.q} className="verdict-faq-item">
              <dt>{item.q}</dt>
              <dd>{item.a}</dd>
            </div>
          ))}
        </dl>

        <h3>{s.fareTableTitle}</h3>
        {fares.length === 0 ? (
          <p className="verdict-muted">{s.fareTableEmpty}</p>
        ) : (
          <div className="verdict-table-wrap">
            <table className="verdict-table">
              <caption>{s.fareTableCaption}</caption>
              <thead>
                <tr>
                  <th scope="col">{s.fareColLine}</th>
                  <th scope="col">{s.fareColRange}</th>
                  <th scope="col">{s.fareColNote}</th>
                </tr>
              </thead>
              <tbody>
                {fares.map((f) => (
                  <tr key={`${f.operator}-${f.linesTh}`}>
                    <th scope="row">{locale === "th" ? f.linesTh : f.nameEn}</th>
                    <td>
                      {f.minFareThb === f.maxFareThb
                        ? `${f.minFareThb} ${s.baht}`
                        : `${f.minFareThb}–${f.maxFareThb} ${s.baht}`}
                    </td>
                    <td>{locale === "th" ? f.noteTh : f.noteEn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p>
          <a href={POLICY_2570.sourceUrl} target="_blank" rel="noreferrer">
            {s.sourceLink}: {locale === "th" ? POLICY_2570.sourceLabelTh : POLICY_2570.sourceLabelEn}
          </a>
        </p>
        <button type="button" className="advisor-btn advisor-btn-primary" onClick={() => ref.current?.close()}>
          {s.faqClose}
        </button>
      </div>
    </dialog>
  );
}
