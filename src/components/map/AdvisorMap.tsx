import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import type {
  AdvisorMapProps,
  HighlightedZone,
  LineId,
  StationInfo,
} from "../../contracts/types";
import {
  VIEW,
  buildInterchangeIndex,
  buildLayouts,
  friendlyLineNames,
  labelPlacement,
  lineColor,
  visibleLabelIds,
} from "../../map";

const MIN_ZOOM = 1;
const MAX_ZOOM = 6;
const DRAG_THRESHOLD_PX = 4;
const PURPLE_RED: ReadonlySet<LineId> = new Set<LineId>(["PURPLE", "DARKRED", "LIGHTRED"]);

interface Transform {
  k: number;
  x: number;
  y: number;
}
const IDENTITY: Transform = { k: 1, x: 0, y: 0 };

function clampTransform(t: Transform): Transform {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, t.k));
  const x = Math.min(0, Math.max(VIEW.width * (1 - k), t.x));
  const y = Math.min(0, Math.max(VIEW.height * (1 - k), t.y));
  return { k, x, y };
}

function zoomAround(t: Transform, factor: number, cx: number, cy: number): Transform {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, t.k * factor));
  const r = k / t.k;
  return clampTransform({ k, x: cx - (cx - t.x) * r, y: cy - (cy - t.y) * r });
}

const T = {
  th: {
    mapLabel: "แผนผังรถไฟฟ้า",
    pickBanner: (target: "origin" | "destination") =>
      `แตะสถานีบนแผนผังเพื่อเลือก${target === "origin" ? "ต้นทาง" : "ปลายทาง"}`,
    start: "ต้นทาง",
    end: "ปลายทาง",
    zoomIn: "ซูมเข้า",
    zoomOut: "ซูมออก",
    fit: "ดูทั้งแผนผัง",
    zoneAll: "ทั้ง 8 สาย",
    zoneFlat: "เฉพาะม่วง–แดง",
    badgeAll: "ทั้ง 8 สาย (17–45฿)",
    badgeFlat: "เฉพาะม่วง–แดง (40฿/วัน)",
    setOrigin: "ตั้งเป็นต้นทาง",
    setDest: "ตั้งเป็นปลายทาง",
    close: "ปิด",
    interchange: (min: number) =>
      `จุดเปลี่ยนสายฟรีค่าแรกเข้า — แตะเปลี่ยนสายภายใน 30 นาที (เดินประมาณ ${min} นาที)`,
  },
  en: {
    mapLabel: "Rail map",
    pickBanner: (target: "origin" | "destination") =>
      `Tap a station on the map to choose your ${target === "origin" ? "start" : "destination"}`,
    start: "Start",
    end: "End",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fit: "See whole map",
    zoneAll: "All 8 lines",
    zoneFlat: "Purple & Red only",
    badgeAll: "All 8 lines (฿17–45)",
    badgeFlat: "Purple & Red only (฿40/day)",
    setOrigin: "Set as start",
    setDest: "Set as destination",
    close: "Close",
    interchange: (min: number) =>
      `Free entry-fee transfer point — tap through within 30 minutes (about ${min} min walk)`,
  },
} as const;

export function AdvisorMap({
  network,
  activeRoute,
  selectedOriginId,
  selectedDestinationId,
  highlightedZone,
  onHighlightedZoneChange,
  layoutMode,
  pickTarget = null,
  onPickStation,
  locale,
}: AdvisorMapProps) {
  const t = T[locale === "th" ? "th" : "en"];
  const [zone, setZone] = useState<HighlightedZone>(highlightedZone);
  useEffect(() => setZone(highlightedZone), [highlightedZone]);
  const changeZone = (next: HighlightedZone) => {
    setZone(next);
    onHighlightedZoneChange?.(next);
  };

  const [tf, setTf] = useState<Transform>(IDENTITY);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ moved: false, startX: 0, startY: 0, suppressClick: false });

  const layouts = useMemo(() => buildLayouts(network.stations), [network.stations]);
  const positions = layouts[layoutMode === "geographic" ? "geographic" : "schematic"];
  const stationById = useMemo(
    () => new Map(network.stations.map((s) => [s.id, s])),
    [network.stations],
  );
  const interchanges = useMemo(() => buildInterchangeIndex(network), [network]);

  const routeLineIds = useMemo(
    () => new Set<LineId>(activeRoute?.legs.map((l) => l.lineId) ?? []),
    [activeRoute],
  );

  function lineOpacity(id: LineId): number {
    let o = 1;
    if (zone === "flat_40_day" && !PURPLE_RED.has(id)) o = 0.22;
    if (activeRoute && !routeLineIds.has(id)) o = Math.min(o, 0.28);
    return o;
  }

  const originId = selectedOriginId ?? activeRoute?.stationPath[0] ?? null;
  const destId =
    selectedDestinationId ??
    (activeRoute ? activeRoute.stationPath[activeRoute.stationPath.length - 1] : null) ??
    null;

  const forcedLabelIds = useMemo(() => {
    const ids = new Set<string>();
    if (originId) ids.add(originId);
    if (destId) ids.add(destId);
    for (const tr of activeRoute?.transfers ?? []) {
      ids.add(tr.fromStationId);
      ids.add(tr.toStationId);
    }
    return ids;
  }, [originId, destId, activeRoute]);

  const labelIds = useMemo(
    () =>
      visibleLabelIds({
        stations: network.stations,
        positions,
        zoom: tf.k,
        forcedIds: forcedLabelIds,
      }),
    [network.stations, positions, tf.k, forcedLabelIds],
  );

  // ---- name helpers (Thai first) ------------------------------------------
  const primaryName = (s: StationInfo) => (locale === "th" ? s.nameTh : s.nameEn);
  const secondaryName = (s: StationInfo) => (locale === "th" ? s.nameEn : s.nameTh);

  // ---- pan / zoom ---------------------------------------------------------
  function viewScale(): { s: number; offX: number; offY: number; left: number; top: number } {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return { s: 1, offX: 0, offY: 0, left: 0, top: 0 };
    const s = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    return {
      s,
      offX: (rect.width - VIEW.width * s) / 2,
      offY: (rect.height - VIEW.height * s) / 2,
      left: rect.left,
      top: rect.top,
    };
  }

  function clientToView(cx: number, cy: number) {
    const v = viewScale();
    return { x: (cx - v.left - v.offX) / v.s, y: (cy - v.top - v.offY) / v.s };
  }

  // Wheel needs a non-passive native listener so we can stop page scroll
  // ONLY while the pointer is over the map.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = clientToView(e.clientX, e.clientY);
      const factor = Math.exp(-e.deltaY * 0.0015);
      setTf((prev) => zoomAround(prev, factor, p.x, p.y));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  function lastPinch() {
    const pts = [...pointers.current.values()];
    const a = pts[0];
    const b = pts[1];
    return {
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      mx: (a.x + b.x) / 2,
      my: (a.y + b.y) / 2,
    };
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      gesture.current = {
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        suppressClick: false,
      };
    } else {
      gesture.current.moved = true;
      gesture.current.suppressClick = true;
    }
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const g = gesture.current;
    if (pointers.current.size >= 2) {
      const before = lastPinch();
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const after = lastPinch();
      if (before.dist > 0) {
        const u = viewScale().s;
        const c = clientToView(after.mx, after.my);
        const factor = after.dist / before.dist;
        const dx = (after.mx - before.mx) / u;
        const dy = (after.my - before.my) / u;
        setTf((p) => {
          const z = zoomAround(p, factor, c.x, c.y);
          return clampTransform({ ...z, x: z.x + dx, y: z.y + dy });
        });
      }
      return;
    }
    if (!g.moved) {
      if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < DRAG_THRESHOLD_PX) return;
      g.moved = true;
      g.suppressClick = true;
      try {
        viewportRef.current?.setPointerCapture(e.pointerId);
      } catch {
        /* pointer already released */
      }
    }
    const u = viewScale().s;
    const dx = (e.clientX - prev.x) / u;
    const dy = (e.clientY - prev.y) / u;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setTf((p) => clampTransform({ ...p, x: p.x + dx, y: p.y + dy }));
  }

  function onPointerEnd(e: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0 && gesture.current.suppressClick) {
      // swallow the click that follows a drag/pinch
      setTimeout(() => {
        gesture.current.suppressClick = false;
      }, 0);
    }
  }

  const zoomCenter = (factor: number) =>
    setTf((p) => zoomAround(p, factor, VIEW.width / 2, VIEW.height / 2));

  // ---- station interaction -------------------------------------------------
  function activate(id: string) {
    if (gesture.current.suppressClick) return;
    if (pickTarget && onPickStation) {
      onPickStation(id);
      return;
    }
    setSelectedId(id);
  }

  function onStationKey(e: KeyboardEvent<SVGGElement>, id: string) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      activate(id);
    }
  }

  const infoId = hoverId ?? selectedId;
  const infoStation = infoId ? stationById.get(infoId) : undefined;
  const infoInterchange = infoId ? interchanges.get(infoId) : undefined;
  const cardStation = selectedId ? stationById.get(selectedId) : undefined;

  // ---- render ---------------------------------------------------------------
  const fs = 15 / Math.sqrt(tf.k);
  const pinScale = 1 / Math.sqrt(tf.k);

  const pin = (id: string | null, kind: "origin" | "destination") => {
    const p = id ? positions.get(id) : undefined;
    if (!p) return null;
    const color = kind === "origin" ? "#15803d" : "#b91c1c";
    return (
      <g
        key={kind}
        data-pin={kind}
        transform={`translate(${p.x} ${p.y}) scale(${pinScale})`}
        pointerEvents="none"
      >
        <path
          d="M0 -4 C-12 -22 -16 -30 -16 -38 A16 16 0 1 1 16 -38 C16 -30 12 -22 0 -4 Z"
          fill={color}
          stroke="#fff"
          strokeWidth={2.5}
        />
        <circle cx={0} cy={-38} r={6} fill="#fff" />
        <g transform="translate(0 -62)">
          <rect x={-34} y={-13} width={68} height={24} rx={12} fill={color} stroke="#fff" strokeWidth={2} />
          <text textAnchor="middle" y={4} fontSize={14} fontWeight={700} fill="#fff">
            {kind === "origin" ? t.start : t.end}
          </text>
        </g>
      </g>
    );
  };

  return (
    <section className="advisor-card advisor-map" aria-label={t.mapLabel}>
      <div className="map-topbar">
        <div className="map-zone-toggle" role="group" aria-label={t.mapLabel}>
          <button
            type="button"
            className="map-chip-btn"
            aria-pressed={zone !== "flat_40_day"}
            onClick={() => changeZone("all")}
          >
            {t.zoneAll}
          </button>
          <button
            type="button"
            className="map-chip-btn"
            aria-pressed={zone === "flat_40_day"}
            onClick={() => changeZone("flat_40_day")}
          >
            {t.zoneFlat}
          </button>
        </div>
        <span
          className={`map-badge ${zone === "flat_40_day" ? "is-flat" : "is-cap"}`}
          data-zone={zone}
          aria-live="polite"
        >
          {zone === "flat_40_day" ? t.badgeFlat : t.badgeAll}
        </span>
      </div>

      <div
        ref={viewportRef}
        className={`map-viewport${pickTarget ? " is-picking" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        {pickTarget ? (
          <p className="map-pick-banner" role="status">
            {t.pickBanner(pickTarget)}
          </p>
        ) : null}

        <svg
          ref={svgRef}
          className="map-svg"
          viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
          role="group"
          aria-label={t.mapLabel}
        >
          <g transform={`translate(${tf.x} ${tf.y}) scale(${tf.k})`}>
            <g className="map-lines" strokeLinecap="round" fill="none">
              {network.lines.map((line) => (
                <g
                  key={line.id}
                  data-line-id={line.id}
                  stroke={line.colorHex}
                  strokeWidth={7}
                  style={{ opacity: lineOpacity(line.id) }}
                >
                  {network.edges
                    .filter((e) => e.lineId === line.id)
                    .map((e) => {
                      const a = positions.get(e.fromId);
                      const b = positions.get(e.toId);
                      if (!a || !b) return null;
                      return <line key={`${e.fromId}-${e.toId}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
                    })}
                </g>
              ))}
            </g>

            {activeRoute ? (
              <g className="map-route" fill="none" strokeLinecap="round" strokeLinejoin="round">
                {activeRoute.legs.map((leg, i) => {
                  const pts = leg.stationIds
                    .map((id) => positions.get(id))
                    .filter((p): p is { x: number; y: number } => p !== undefined)
                    .map((p) => `${p.x},${p.y}`)
                    .join(" ");
                  const color = lineColor(network.lines, leg.lineId);
                  return (
                    <g key={`leg-${i}`} data-route-leg={leg.lineId}>
                      <polyline points={pts} stroke={color} strokeWidth={20} opacity={0.3} />
                      <polyline points={pts} stroke={color} strokeWidth={10} />
                      <polyline
                        className="map-route-flow"
                        points={pts}
                        stroke="#fff"
                        strokeWidth={3}
                        strokeDasharray="2 14"
                      />
                    </g>
                  );
                })}
                {activeRoute.transfers.map((tr, i) => {
                  const a = positions.get(tr.fromStationId);
                  const b = positions.get(tr.toStationId);
                  if (!a || !b || tr.fromStationId === tr.toStationId) return null;
                  return (
                    <line
                      key={`tr-${i}`}
                      data-route-transfer=""
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="#0f172a"
                      strokeWidth={4}
                      strokeDasharray="6 6"
                    />
                  );
                })}
              </g>
            ) : null}

            <g className="map-stations">
              {network.stations.map((s) => {
                const p = positions.get(s.id);
                if (!p) return null;
                const isIc = interchanges.has(s.id);
                const opacity = Math.max(...s.lines.map(lineOpacity));
                const stroke = lineColor(network.lines, s.lines[0]);
                const isEnd = s.id === originId || s.id === destId;
                return (
                  <g
                    key={s.id}
                    className={`map-station${isIc ? " is-interchange" : ""}${isEnd ? " is-end" : ""}`}
                    data-station-id={s.id}
                    data-interchange={isIc ? "true" : undefined}
                    transform={`translate(${p.x} ${p.y})`}
                    style={{ opacity }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${primaryName(s)}${isIc ? ` (${t.interchange(interchanges.get(s.id)?.walkMinutes ?? 0)})` : ""}`}
                    onClick={() => activate(s.id)}
                    onKeyDown={(e) => onStationKey(e, s.id)}
                    onPointerEnter={(e) => {
                      if (e.pointerType === "mouse" && isIc) setHoverId(s.id);
                    }}
                    onPointerLeave={() => setHoverId((h) => (h === s.id ? null : h))}
                  >
                    <circle className="map-hit" r={16} fill="transparent" />
                    {isIc ? (
                      <>
                        <circle r={11} fill="#fff" stroke="#0f172a" strokeWidth={3} />
                        <circle r={4.5} fill={stroke} />
                      </>
                    ) : (
                      <circle className="map-dot" r={5.5} fill="#fff" stroke={stroke} strokeWidth={3} />
                    )}
                    {labelIds.has(s.id) ? (
                      <text
                        className="map-label"
                        x={labelPlacement(s).dx}
                        y={fs * 0.35}
                        textAnchor={labelPlacement(s).anchor}
                        fontSize={fs}
                        pointerEvents="none"
                      >
                        {primaryName(s)}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>

            <g className="map-pins">
              {pin(originId, "origin")}
              {pin(destId, "destination")}
            </g>
          </g>
        </svg>

        <div className="map-toolbar" role="group" aria-label={t.mapLabel}>
          <button type="button" className="map-tool-btn" aria-label={t.zoomIn} onClick={() => zoomCenter(1.4)}>
            +
          </button>
          <button type="button" className="map-tool-btn" aria-label={t.zoomOut} onClick={() => zoomCenter(1 / 1.4)}>
            −
          </button>
          <button type="button" className="map-tool-btn is-wide" onClick={() => setTf(IDENTITY)}>
            {t.fit}
          </button>
        </div>

        {infoStation && infoInterchange ? (
          <div className="map-interchange-chip" role="status" data-testid="interchange-chip">
            <strong>{primaryName(infoStation)}</strong>
            <span className="map-muted"> {secondaryName(infoStation)}</span>
            <div className="map-chip-lines">
              {friendlyLineNames(infoInterchange.lineIds, locale).join(" · ")}
            </div>
            <div>{t.interchange(infoInterchange.walkMinutes)}</div>
          </div>
        ) : null}

        {cardStation ? (
          <div className="map-station-card" data-testid="station-card">
            <button
              type="button"
              className="map-card-close"
              aria-label={t.close}
              onClick={() => setSelectedId(null)}
            >
              ×
            </button>
            <div className="map-card-name">{primaryName(cardStation)}</div>
            <div className="map-card-sub">
              <span>{secondaryName(cardStation)}</span>
              <span className="map-code">{cardStation.id}</span>
            </div>
            <div className="map-pills">
              {[...new Map(cardStation.lines.map((id) => [friendlyLineNames([id], locale)[0], id])).entries()].map(
                ([name, id]) => (
                  <span key={name} className="map-pill" style={{ ["--pill" as string]: lineColor(network.lines, id) }}>
                    {name}
                  </span>
                ),
              )}
            </div>
            {onPickStation ? (
              <div className="map-card-actions">
                <button
                  type="button"
                  className="map-chip-btn"
                  onClick={() => {
                    onPickStation(cardStation.id, "origin");
                    setSelectedId(null);
                  }}
                >
                  {t.setOrigin}
                </button>
                <button
                  type="button"
                  className="map-chip-btn"
                  onClick={() => {
                    onPickStation(cardStation.id, "destination");
                    setSelectedId(null);
                  }}
                >
                  {t.setDest}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
