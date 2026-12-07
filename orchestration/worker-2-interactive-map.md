# Worker 2 Brief — Interactive Bangkok Transit Map & Station Combobox

## Exclusive Ownership
You may ONLY create/edit files inside:
- `src/map/**`
- `src/components/map/**`
- `tests/map/**`

You may READ (never modify) `../Trains/web/src/map/layouts.ts` and `../Trains/web/src/map/labels.ts` for reference on the schematic/geographic projection math.
Do NOT edit `src/contracts/**`, `src/data/network.json`, `src/App.tsx`, `package.json`, or any other worker's directories.

---

## What You Must Build

### 1. Map Layout & Search Helpers (`src/map/`)
- `src/map/layouts.ts`:
  - Export `VIEW = { width: 1000, height: 1375, pad: 48 }`, `Point`, `Layouts`, `buildLayouts(stations: StationInfo[])`, and `positionAt(layouts, id, t)` (smooth easing between `schematic` and `geographic` coordinates, adapted cleanly from `../Trains/web/src/map/layouts.ts` using `station.mapX` / `station.mapY`).
- `src/map/labels.ts`:
  - Smart station label placement & zoom-based decluttering so labels never overlap unreadably on mobile or desktop:
    - Always show Origin & Destination labels + active route transfer station labels.
    - At default zoom, show major interchange labels; when zoomed in (`>= 1.6x`), reveal all station labels.
- `src/map/stationSearch.ts`:
  - Fast, bilingual Thai + English + station-ID search helper `searchStations(stations, query, excludeId?)`:
    - Matches `station.id` (e.g. `N9`, `BL14`, `PP02`), `station.nameTh` (e.g. `อโศก`, `ห้าแยก`, `บางใหญ่`), and `station.nameEn` (case-insensitive, e.g. `Asok`, `Mo Chit`).
    - Ranks exact ID prefix > Thai/EN prefix > substring match, and sorts interchanges before non-interchanges on ties.
    - Export popular quick-pick station IDs (`CEN`, `E4`, `N8`, `BL14`, `PP02`, `PP16`, `RN10`, `RN01`, `PK30`, `YL23`, `A1`) for empty-query quick chips.

### 2. `AdvisorMap` (`src/components/map/AdvisorMap.tsx`)
Implements `AdvisorMapProps` from `src/contracts/types.ts`:
- Renders an interactive SVG schematic/geographic map of all **194 operating stations** and **186 rail edges** across the 11 operating lines in their official colors (`line.colorHex`).
- **Route Highlighting**:
  - When `activeRoute` is present, dim non-route lines slightly (`opacity: 0.28`) so the active journey pops vividly, draw animated/glowing route leg paths, highlight transfer walks with dashed connectors, and show clear **ต้นทาง (Start)** / **ปลายทาง (End)** pin badges.
- **17 Official Interchanges Overlay**:
  - Render distinctive interchange ring markers on the 17 official interchange stations (`network.transfers.filter(t => t.isOfficial17Interchange)`).
  - Clicking/tapping an interchange marker (or hovering) shows a compact, non-blocking info chip with the Thai station name first (English secondary), connecting line names, and plain Thai guidance: `"จุดเปลี่ยนสายฟรีค่าแรกเข้า — แตะเปลี่ยนสายภายใน 30 นาที (เดินประมาณ X นาที)"`.
- **Policy Zone Highlight (`highlightedZone`)**:
  - `"all"` / `"cap_17_45"`: show all 8 participating color groups at full clarity with a simple 2-button toggle & badge `"ทั้ง 8 สาย (17–45฿)"`.
  - `"flat_40_day"`: spotlight **สายสีม่วง (Purple)** and **สายสีแดง (Dark/Light Red)** at 100% strength and dim the other 6 color groups (`opacity: 0.22`) with badge `"เฉพาะม่วง–แดง (40฿/วัน)"` so Thai commuters immediately see how small the 40฿/day zone is!
- **Familiar Transit Diagram (No Technical Projection Toggle)**:
  - **Do NOT render a Schematic ↔ Geographic toggle button in the visible map UI** so everyday Thai commuters only see the clean, familiar BTS/MRT-style transit diagram they already recognize on station walls! (Keep `layoutMode` in `AdvisorMapProps` and `buildLayouts` for contract compatibility, defaulting cleanly to `"schematic"`).
- **Mobile Touch & Desktop Pan/Zoom**:
  - Pointer-event drag pan + wheel zoom + pinch-to-zoom (two-pointer gesture) scoped cleanly inside the `.map-viewport` container (`touch-action: none` ONLY on the SVG map viewport, NEVER on the page!).
  - Ultra-simple toolbar controls: `+`, `−`, and `ดูทั้งแผนผัง` (reset/fit), all with ≥44px coarse touch targets — zero technical words.
- **Interactive Station Picking**:
  - When `pickTarget` is `"origin"` or `"destination"`, show a prominent banner over the map (`"แตะสถานีบนแผนผังเพื่อเลือกต้นทาง/ปลายทาง"`) and highlight hoverable stations; clicking any station calls `onPickStation(station.id)`.
  - Even when `pickTarget` is null, tapping a station displays a lightweight floating station card showing the **Thai station name prominently first** (station code tiny/muted), line pills, and `"ตั้งเป็นต้นทาง"` / `"ตั้งเป็นปลายทาง"` buttons if `onPickStation` is provided.

### 3. `StationCombobox` (`src/components/map/StationCombobox.tsx`)
Implements `StationComboboxProps` from `src/contracts/types.ts`:
- Accessible combobox (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `role="listbox"`, `role="option"`) supporting keyboard `ArrowDown` / `ArrowUp` / `Enter` / `Escape`.
- Displays selected station with **Thai station name first** and official line color pill(s) (keep station code like `PP02` tiny & muted as optional helper text, e.g. `ตลาดบางใหญ่ · สายสีม่วง`).
- Clicking/focusing opens a searchable dropdown with:
  - Popular station quick-pick chips when input is empty (using Thai names!).
  - Instant filtering across Thai name, English name, and station code (`N9`, `BL14`, `RN10`, etc. still work seamlessly when typed).
  - Line color pills next to every result.
  - Optional `"จิ้มบนแผนผัง"` / `"Pick on map"` button triggering `onRequestMapPick()` (highlighting active state when `isPickingOnMap === true`).

### 4. Exports & Styling
- Export `AdvisorMap` and `StationCombobox` from `src/components/map/index.tsx`.
- Export `VIEW`, `buildLayouts`, `positionAt`, `searchStations` from `src/map/index.ts`.
- Keep all CSS in `src/components/map/map.css` (imported in `src/components/map/index.tsx`).

---

## Required Tests (`tests/map/`)
1. `buildLayouts` produces finite coordinates within `VIEW` bounds for all 194 stations in both schematic and geographic modes.
2. `searchStations` matches Thai (`อโศก`, `บางใหญ่`), English (`Sukhumvit`), and station codes (`N9`, `BL14`, `PK30`) accurately and excludes `excludeId`.
3. `StationCombobox` renders, filters options when typing Thai/code queries, supports keyboard selection, and invokes `onChange` and `onRequestMapPick`.
4. `AdvisorMap` renders all 11 operating lines, highlights `flat_40_day` zone vs `all`, renders `activeRoute` legs and origin/destination markers, and fires `onPickStation` on station click.

---

## Copy-Paste Kickoff Prompt for Claude Account 2
```text
cd /mnt/data/KMITL/AI/project/.worktrees/w2 && claude
```
> Read `CLAUDE.md` and `orchestration/worker-2-interactive-map.md` carefully. Implement the interactive Bangkok rail map (`AdvisorMap`), schematic/geographic layout & search utilities, and accessible Thai/EN `StationCombobox` inside `src/map/` and `src/components/map/`, exporting everything through `src/map/index.ts` and `src/components/map/index.tsx` matching `src/contracts/types.ts`. Write unit & component tests in `tests/map/`. Do not modify any frozen files outside your ownership. Run `npm run typecheck && npm test && npm run build` until all pass, then commit to `feat/w2-interactive-map`.
