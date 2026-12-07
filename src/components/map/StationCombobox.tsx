import { useId, useMemo, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent } from "react";
import type { LineId, StationComboboxProps, StationInfo } from "../../contracts/types";
import {
  friendlyLineNames,
  landmarkHint,
  lineColor,
  popularStations,
  searchStations,
} from "../../map";

const T = {
  th: {
    pickOnMap: "จิ้มบนแผนผัง",
    noResult: "ไม่พบสถานีที่ค้นหา",
    popular: "สถานียอดนิยม",
    near: "ใกล้",
  },
  en: {
    pickOnMap: "Pick on map",
    noResult: "No stations found",
    popular: "Popular stations",
    near: "Near",
  },
} as const;

function LinePills({
  station,
  lines,
  locale,
}: {
  station: StationInfo;
  lines: StationComboboxProps["lines"];
  locale: "th" | "en";
}) {
  const seen = new Map<string, LineId>();
  for (const id of station.lines) {
    const name = friendlyLineNames([id], locale)[0];
    if (!seen.has(name)) seen.set(name, id);
  }
  return (
    <span className="map-pills">
      {[...seen.entries()].map(([name, id]) => (
        <span
          key={name}
          className="map-pill"
          style={{ ["--pill" as string]: lineColor(lines, id) }}
        >
          {name}
        </span>
      ))}
    </span>
  );
}

export function StationCombobox({
  id,
  label,
  value,
  stations,
  lines,
  onChange,
  onRequestMapPick,
  isPickingOnMap = false,
  excludeStationId,
  placeholder,
  locale,
}: StationComboboxProps) {
  const t = T[locale === "th" ? "th" : "en"];
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const listId = `${autoId}-list`;
  const rootRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const selected = useMemo(() => stations.find((s) => s.id === value), [stations, value]);
  const name = (s: StationInfo) => (locale === "th" ? s.nameTh : s.nameEn);
  const other = (s: StationInfo) => (locale === "th" ? s.nameEn : s.nameTh);

  const isEmpty = query.trim() === "";
  const options = useMemo(
    () =>
      isEmpty
        ? popularStations(stations).filter((s) => s.id !== excludeStationId)
        : searchStations(stations, query, excludeStationId, 30),
    [isEmpty, stations, query, excludeStationId],
  );

  const optionId = (i: number) => `${listId}-opt-${i}`;
  const activeIdx = Math.min(active, Math.max(options.length - 1, 0));

  function close() {
    setOpen(false);
    setQuery("");
    setActive(0);
  }

  function choose(s: StationInfo) {
    onChange(s.id);
    close();
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!open) setOpen(true);
        else setActive((activeIdx + 1) % Math.max(options.length, 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        if (!open) setOpen(true);
        else setActive((activeIdx - 1 + options.length) % Math.max(options.length, 1));
        break;
      case "Enter":
        if (open && options[activeIdx]) {
          e.preventDefault();
          choose(options[activeIdx]);
        }
        break;
      case "Escape":
        if (open) {
          e.preventDefault();
          close();
        }
        break;
    }
  }

  function onBlur(e: FocusEvent<HTMLDivElement>) {
    if (!rootRef.current?.contains(e.relatedTarget as Node | null)) close();
  }

  return (
    <div className="station-combobox" ref={rootRef} onBlur={onBlur}>
      <label htmlFor={inputId} className="sc-label">
        {label}
      </label>
      <div className="sc-row">
        <input
          id={inputId}
          className="sc-input"
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && options.length ? optionId(activeIdx) : undefined}
          placeholder={placeholder}
          value={open ? query : selected ? name(selected) : ""}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        {onRequestMapPick ? (
          <button
            type="button"
            className="map-chip-btn sc-map-btn"
            aria-pressed={isPickingOnMap}
            onClick={onRequestMapPick}
          >
            {t.pickOnMap}
          </button>
        ) : null}
      </div>

      {selected && !open ? (
        <div className="sc-selected">
          <span className="sc-selected-name">{name(selected)}</span>
          <LinePills station={selected} lines={lines} locale={locale} />
          <span className="map-code">{selected.id}</span>
        </div>
      ) : null}

      <ul
        id={listId}
        role="listbox"
        aria-label={isEmpty ? t.popular : label}
        className={`sc-list${isEmpty ? " is-chips" : ""}`}
        hidden={!open}
      >
        {options.map((s, i) => {
          const hint = isEmpty ? null : landmarkHint(s.id, query, locale);
          return (
            <li
              key={s.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === activeIdx}
              data-station-id={s.id}
              className={`sc-option${i === activeIdx ? " is-active" : ""}`}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(s)}
            >
              <span className="sc-option-name">{name(s)}</span>
              {isEmpty ? null : (
                <>
                  {hint ? (
                    <span className="sc-landmark">
                      {t.near} {hint}
                    </span>
                  ) : null}
                  <span className="map-muted">{other(s)}</span>
                  <LinePills station={s} lines={lines} locale={locale} />
                  <span className="map-code">{s.id}</span>
                </>
              )}
            </li>
          );
        })}
        {options.length === 0 ? (
          <li className="sc-empty" role="presentation">
            {t.noResult}
          </li>
        ) : null}
      </ul>
    </div>
  );
}
