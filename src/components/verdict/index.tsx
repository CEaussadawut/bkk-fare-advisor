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
  routeStrategyLabel,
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

function BestBadge({ label }: { label: string }) {
  return (
    <span className="verdict-badge verdict-badge-best">
      <span aria-hidden="true">✓ </span>
      {label}
    </span>
  );
}

/**
 * Route-choice chips (fastest / fewest changes / lowest regular fare). Only shown when the
 * engine found more than one sensible way to make the trip.
 */
function RouteSwitcher({
  breakdown,
  tripName,
  locale,
}: {
  breakdown: TripComparisonBreakdown;
  tripName: string;
  locale: Locale;
}) {
  const s = getStrings(locale);
  const storedIdx = useAdvisorStore(
    (st) => st.profile.trips.find((t) => t.id === breakdown.tripId)?.selectedRouteIndex,
  );
  const selectRouteForTrip = useAdvisorStore((st) => st.selectRouteForTrip);
  const setActiveTripId = useAdvisorStore((st) => st.setActiveTripId);
  const { routes, selectedRoute } = breakdown;
  if (routes.length < 2) return null;

  // Trust the engine's resolved route first; fall back to the stored index.
  const byId = selectedRoute ? routes.findIndex((r) => r.id === selectedRoute.id) : -1;
  const selectedIdx = byId >= 0 ? byId : Math.min(storedIdx ?? 0, routes.length - 1);

  return (
    <div className="verdict-routes" role="group" aria-label={s.routeSwitchAria(tripName)}>
      {routes.map((r, i) => (
        <button
          key={`${r.id}-${i}`}
          type="button"
          className="verdict-route"
          aria-pressed={i === selectedIdx}
          onClick={() => {
            // Make this the active trip too, so the map draws the chosen route.
            setActiveTripId(breakdown.tripId);
            selectRouteForTrip(breakdown.tripId, i);
          }}
        >
          <span className="verdict-route-name">{routeStrategyLabel(r.strategy, locale)}</span>
          <span className="verdict-route-meta">
            {s.routeChipMeta(r.totalDurationMin, r.normalFareOneWayThb)}
          </span>
        </button>
      ))}
    </div>
  );
}

function TripSummary({ breakdown, index, locale }: { breakdown: TripComparisonBreakdown; index: number; locale: Locale }) {
  const s = getStrings(locale);
  const route = breakdown.selectedRoute;
  const name = tripDisplayName(breakdown, index, locale);
  return (
    <li className="verdict-trip">
      <h4>
        {name}: {stationName(breakdown.originId, locale)} → {stationName(breakdown.destinationId, locale)}
      </h4>
      <RouteSwitcher breakdown={breakdown} tripName={name} locale={locale} />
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
  const schemeShort: Record<SchemeId, string> = {
    normal: s.schemeNormal,
    cap_17_45: s.schemeCap,
    flat_40_day: s.schemeFlat,
  };

  return (
    <section className="advisor-card verdict" aria-label={s.verdictAria}>
      <div className="verdict-hero" data-scheme={verdict.recommendedScheme}>
        <p className="verdict-step">
          <span className="verdict-step-num">3</span>
          {s.stepResult}
        </p>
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
            const isBest = id === verdict.recommendedScheme;
            return (
              <li key={id} className="verdict-bar" data-best={isBest || undefined}>
                <span className="verdict-bar-label">
                  {schemeLabel(id, locale)}
                  {isBest && <BestBadge label={s.recommendedTag} />}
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
                {SCHEME_ORDER.map((id) => {
                  const isBest = id === verdict.recommendedScheme;
                  return (
                    <th key={id} scope="col" data-best={isBest || undefined}>
                      {schemeShort[id]}
                      {isBest && <BestBadge label={s.recommendedTag} />}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row">{r.label}</th>
                  {SCHEME_ORDER.map((id) => (
                    <td key={id} data-best={id === verdict.recommendedScheme || undefined}>
                      {formatThb(r.value(id))}
                    </td>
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

/** localStorage key for the Pao Tang 4-step checklist (indices of ticked steps). */
export const CHECKLIST_STORAGE_KEY = "bkk-fare-advisor:pao-tang-steps:v1";

/** Read ticked steps; any storage failure (private mode, disabled, bad JSON) yields an empty set. */
function readChecklist(total: number): ReadonlySet<number> {
  try {
    const raw = globalThis.localStorage?.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < total),
    );
  } catch {
    return new Set();
  }
}

function writeChecklist(done: ReadonlySet<number>): void {
  try {
    globalThis.localStorage?.setItem(
      CHECKLIST_STORAGE_KEY,
      JSON.stringify([...done].sort((a, b) => a - b)),
    );
  } catch {
    // Storage full / blocked: the checklist still works for this visit.
  }
}

export function PolicyChecklist() {
  const uid = useId();
  const locale = useAdvisorStore((s) => s.locale);
  const cardType = useAdvisorStore((s) => s.profile.cardType);
  const s = getStrings(locale);
  const total = s.checklistItems.length;
  const [checked, setChecked] = useState<ReadonlySet<number>>(() => readChecklist(total));

  const toggle = (i: number) => {
    const next = new Set(checked);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setChecked(next);
    writeChecklist(next);
  };

  return (
    <section className="advisor-card verdict-checklist" aria-labelledby={`${uid}-title`}>
      <div>
        <h3 id={`${uid}-title`}>{s.checklistTitle}</h3>
        <p className="verdict-muted">{s.checklistIntro}</p>
      </div>
      {!isCardEligible(cardType) && (
        <p className="verdict-badge verdict-badge-warn" role="status">
          {s.checklistCardNotReady}
        </p>
      )}
      <ol className="verdict-steps">
        {s.checklistItems.map((item, i) => {
          const id = `${uid}-${i}`;
          const done = checked.has(i);
          return (
            <li key={i} className="verdict-step-item" data-done={done || undefined}>
              <input
                id={id}
                type="checkbox"
                checked={done}
                aria-describedby={`${id}-detail`}
                onChange={() => toggle(i)}
              />
              <label htmlFor={id}>
                <span className="verdict-step-n">{i + 1}.</span> {item.title}
              </label>
              <p id={`${id}-detail`} className="verdict-step-detail">
                {item.detail}
              </p>
            </li>
          );
        })}
      </ol>
      <p className="verdict-progress" aria-live="polite" data-complete={checked.size >= total || undefined}>
        {s.checklistProgress(checked.size, total)}
      </p>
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
