import { useId } from "react";
import { PRESET_PROFILES, POLICY_2570 } from "../../contracts/defaults";
import type { CardType, PassengerType } from "../../contracts/types";
import { NETWORK } from "../../engine";
import {
  CARD_TYPES,
  PASSENGER_TYPES,
  cardLabel,
  getStrings,
  isCardEligible,
  passengerBadge,
  passengerPill,
} from "../../i18n";
import { useAdvisorStore } from "../../state/store";
import { StationCombobox } from "../map";
import "./planner.css";

const DAY_MS = 86_400_000;

/** Whole days from today (Asia/Bangkok calendar date) until Pao Tang registration opens. */
export function daysUntilRegistration(now: Date = new Date()): number {
  const bkk = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return Math.round((Date.parse(POLICY_2570.registrationOpenDate) - Date.parse(bkk)) / DAY_MS);
}

export function PresetBar() {
  const locale = useAdvisorStore((s) => s.locale);
  const profile = useAdvisorStore((s) => s.profile);
  const applyPreset = useAdvisorStore((s) => s.applyPreset);
  const s = getStrings(locale);
  const days = daysUntilRegistration();

  // A preset is "active" while the profile still matches it exactly.
  const activeId = PRESET_PROFILES.find(
    (p) => JSON.stringify(p.profile) === JSON.stringify(profile),
  )?.id;

  return (
    <section className="advisor-card planner-presets" aria-label={s.presetsAria}>
      <div className="planner-countdown" role="status">
        <strong>{days > 0 ? s.countdownDays(days) : s.countdownOpen}</strong>
        <span>{s.countdownTip}</span>
      </div>
      <p className="planner-hint">{s.presetsTitle}</p>
      <ul className="planner-chips">
        {PRESET_PROFILES.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className="planner-chip"
              aria-pressed={p.id === activeId}
              onClick={() => applyPreset(p.id)}
            >
              <span className="planner-chip-name">{locale === "th" ? p.nameTh : p.nameEn}</span>
              <span className="planner-chip-sub">
                {locale === "th" ? p.subtitleTh : p.subtitleEn}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PlannerPanel() {
  const uid = useId();
  const locale = useAdvisorStore((s) => s.locale);
  const profile = useAdvisorStore((s) => s.profile);
  const activeTripId = useAdvisorStore((s) => s.activeTripId);
  const mapPickTarget = useAdvisorStore((s) => s.mapPickTarget);
  const setPassengerType = useAdvisorStore((s) => s.setPassengerType);
  const setCardType = useAdvisorStore((s) => s.setCardType);
  const setActiveTripId = useAdvisorStore((s) => s.setActiveTripId);
  const addTrip = useAdvisorStore((s) => s.addTrip);
  const updateTrip = useAdvisorStore((s) => s.updateTrip);
  const removeTrip = useAdvisorStore((s) => s.removeTrip);
  const duplicateTrip = useAdvisorStore((s) => s.duplicateTrip);
  const swapTripStations = useAdvisorStore((s) => s.swapTripStations);
  const setMapPickTarget = useAdvisorStore((s) => s.setMapPickTarget);
  const resetToDefault = useAdvisorStore((s) => s.resetToDefault);
  const s = getStrings(locale);

  const trip = profile.trips.find((t) => t.id === activeTripId) ?? profile.trips[0];
  if (!trip) return null;

  const picking = (field: "origin" | "destination") =>
    mapPickTarget?.tripId === trip.id && mapPickTarget.field === field;
  const presetDays = [
    { n: 5, label: s.days5 },
    { n: 6, label: s.days6 },
    { n: 7, label: s.days7 },
  ];

  return (
    <section className="advisor-card planner" aria-label={s.plannerAria}>
      <div className="planner-head">
        <h2 className="planner-title">{s.plannerTitle}</h2>
        <button
          type="button"
          className="planner-reset"
          aria-label={s.resetAria}
          onClick={resetToDefault}
        >
          <span aria-hidden="true">↺ </span>
          {s.reset}
        </button>
      </div>

      <section className="planner-step" aria-labelledby={`${uid}-step1`}>
        <h3 id={`${uid}-step1`} className="planner-step-title">
          <span className="planner-step-num">1</span>
          {s.stepStations}
        </h3>
        <div className="planner-stations">
          <StationCombobox
            id={`${uid}-origin`}
            label={s.origin}
            value={trip.originId}
            stations={NETWORK.stations}
            lines={NETWORK.lines}
            excludeStationId={trip.destinationId}
            onChange={(id) => updateTrip(trip.id, { originId: id })}
            onRequestMapPick={() => setMapPickTarget({ tripId: trip.id, field: "origin" })}
            isPickingOnMap={picking("origin")}
            locale={locale}
          />
          <button type="button" className="planner-swap" onClick={() => swapTripStations(trip.id)}>
            <span aria-hidden="true">⇅ </span>
            {s.swap}
          </button>
          <StationCombobox
            id={`${uid}-dest`}
            label={s.destination}
            value={trip.destinationId}
            stations={NETWORK.stations}
            lines={NETWORK.lines}
            excludeStationId={trip.originId}
            onChange={(id) => updateTrip(trip.id, { destinationId: id })}
            onRequestMapPick={() => setMapPickTarget({ tripId: trip.id, field: "destination" })}
            isPickingOnMap={picking("destination")}
            locale={locale}
          />
        </div>
      </section>

      <section className="planner-step" aria-labelledby={`${uid}-step2`}>
        <h3 id={`${uid}-step2`} className="planner-step-title">
          <span className="planner-step-num">2</span>
          {s.stepHabits}
        </h3>
        <fieldset className="planner-group">
          <legend>{s.tripKind}</legend>
          <div className="planner-pills">
            <button
              type="button"
              className="planner-pill"
              aria-pressed={trip.roundTrip}
              onClick={() => updateTrip(trip.id, { roundTrip: true })}
            >
              {s.roundTrip}
            </button>
            <button
              type="button"
              className="planner-pill"
              aria-pressed={!trip.roundTrip}
              onClick={() => updateTrip(trip.id, { roundTrip: false })}
            >
              {s.oneWay}
            </button>
          </div>
        </fieldset>

        <fieldset className="planner-group">
          <legend>{s.daysTitle}</legend>
          <div className="planner-pills">
            {presetDays.map((d) => (
              <button
                key={d.n}
                type="button"
                className="planner-pill"
                aria-pressed={trip.daysPerWeek === d.n}
                onClick={() => updateTrip(trip.id, { daysPerWeek: d.n })}
              >
                {d.label}
              </button>
            ))}
            <label className="planner-days-custom">
              <span>{s.daysCustom}</span>
              <input
                type="number"
                min={1}
                max={7}
                inputMode="numeric"
                value={trip.daysPerWeek}
                onChange={(e) => {
                  const n = e.currentTarget.valueAsNumber;
                  if (Number.isFinite(n)) updateTrip(trip.id, { daysPerWeek: n });
                }}
              />
            </label>
          </div>
        </fieldset>

        <fieldset className="planner-group">
          <legend>{s.passengerTitle}</legend>
          <div className="planner-pills">
            {PASSENGER_TYPES.map((p: PassengerType) => {
              const badge = passengerBadge(p, locale);
              return (
                <button
                  key={p}
                  type="button"
                  className="planner-pill"
                  aria-pressed={profile.passengerType === p}
                  onClick={() => setPassengerType(p)}
                >
                  {passengerPill(p, locale)}
                  {badge && <span className="planner-badge">{badge}</span>}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="planner-group">
          <label htmlFor={`${uid}-card`} className="planner-label">
            {s.cardTitle}
          </label>
          <select
            id={`${uid}-card`}
            className="planner-select"
            value={profile.cardType}
            onChange={(e) => setCardType(e.currentTarget.value as CardType)}
          >
            {CARD_TYPES.map((c) => (
              <option key={c} value={c}>
                {cardLabel(c, locale)}
              </option>
            ))}
          </select>
          {!isCardEligible(profile.cardType) && (
            <p className="planner-alert" role="alert">
              {s.cardWarning}
            </p>
          )}
        </div>
      </section>

      <details className="planner-advanced">
        <summary>{s.advanced}</summary>

        {profile.trips.length > 1 && (
          <div className="planner-group">
            <p className="planner-label">{s.tripsTitle}</p>
            <div className="planner-pills">
              {profile.trips.map((t, i) => (
                <button
                  key={t.id}
                  type="button"
                  className="planner-pill"
                  aria-pressed={t.id === trip.id}
                  onClick={() => setActiveTripId(t.id)}
                >
                  {t.label || s.tripName(i + 1)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="planner-pills">
          <button type="button" className="planner-pill" onClick={addTrip}>
            {s.addTrip}
          </button>
          <button type="button" className="planner-pill" onClick={() => duplicateTrip(trip.id)}>
            {s.duplicateTrip}
          </button>
          {profile.trips.length > 1 && (
            <button type="button" className="planner-pill" onClick={() => removeTrip(trip.id)}>
              {s.removeTrip}
            </button>
          )}
        </div>

        <label className="planner-check">
          <input
            type="checkbox"
            checked={!!trip.viaTransferBreakOver30Min}
            onChange={(e) =>
              updateTrip(trip.id, { viaTransferBreakOver30Min: e.currentTarget.checked })
            }
          />
          <span>{s.breakOver30}</span>
        </label>
      </details>
    </section>
  );
}
