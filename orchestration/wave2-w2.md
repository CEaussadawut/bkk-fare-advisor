# Wave 2 Polish — Worker 2 (`thananan`, Opus High): Collision-Free Labels, Focus-Route Zoom & Landmark Search

## Exclusive Ownership
You may ONLY create/edit files inside:
- `src/map/**`
- `src/components/map/**`
- `tests/map/**`

**DO NOT edit** `src/contracts/**`, `src/App.tsx`, `package.json`, or any other worker's files.

---

## Wave 2 Polish Goals

### 1. Eliminate Label Overlap on Dense Bangkok Hubs (`src/map/labels.ts`, `src/components/map/AdvisorMap.tsx`, `src/components/map/map.css`)
- QA noticed slight text collisions at default zoom on dense interchange clusters (`บางซ่อน`/`บางซื่อ`, `ลาดพร้าว`/`พหลโยธิน`, `อโศก`/`สุขุมวิท`, `เตาปูน`):
  - Add bounding-box collision de-cluttering in `src/map/labels.ts` (prioritizing origin/destination & active route transfer stations first, then major interchanges, skipping/hiding lower-priority overlapping labels until zoomed in, and supporting per-station vertical/side offsets for paired hubs).
  - Add a crisp white halo behind SVG station labels (`paint-order: stroke; stroke: #ffffff; stroke-width: 4px; stroke-linejoin: round;`) in `map.css` so text never clashes with rail lines.

### 2. `"ซูมดูเส้นทางของฉัน"` (Focus Route) & Active Transfer Highlight (`src/components/map/AdvisorMap.tsx`)
- Add a clean toolbar button **`ซูมดูเส้นทางของฉัน`** (EN: `Focus route`) when `activeRoute` has stations: clicking it calculates the bounding box of `activeRoute.stationPath` (plus origin/destination) with comfortable padding and smoothly sets the map zoom/pan transform to frame the user's journey!
- On active route transfer stations (`activeRoute.transfers`), add a subtle animated/highlight ring and concise walking-time badge (`เดิน X นาที`) on hover/tap.

### 3. Everyday Thai Landmark Search Aliases (`src/map/stationSearch.ts`)
- Add an alias map so everyday Thai people typing popular landmarks find the right station immediately (keep Thai station names first in results!):
  - `"สยามพารากอน"` / `"พารากอน"` / `"เซ็นทรัลเวิลด์"` → `CEN` (สยาม) / `E1` (ชิดลม)
  - `"เซ็นทรัลลาดพร้าว"` → `N9` (ห้าแยกลาดพร้าว) / `BL14` (พหลโยธิน)
  - `"ไอคอนสยาม"` → `G2` (เจริญนคร)
  - `"สนามบินดอนเมือง"` / `"ดอนเมือง"` → `RN08` (ดอนเมือง)
  - `"สุวรรณภูมิ"` / `"สนามบินสุวรรณภูมิ"` → `A1` (สุวรรณภูมิ)
  - `"ม.เกษตร"` / `"เกษตรศาสตร์"` → `N13` (มหาวิทยาลัยเกษตรศาสตร์)
  - `"จุฬา"` / `"สามย่าน"` → `BL27` (สามย่าน) / `CEN` (สยาม)
  - `"จตุจักร"` / `"สวนจตุจักร"` → `BL13` (สวนจตุจักร) / `N8` (หมอชิต)
  - `"อิมแพ็ค"` / `"เมืองทอง"` → `MT02` / `PK10`
  - `"เทอร์มินอล 21"` → `E4` (อโศก) / `BL22` (สุขุมวิท)
  - `"เซ็นทรัลเวสต์เกต"` / `"เวสต์เกต"` → `PP02` (ตลาดบางใหญ่)
  - `"บางซื่อ"` / `"สถานีกลาง"` → `BL11` (บางซื่อ) / `RN01` (กลางกรุงเทพอภิวัฒน์)
- Remember: **NO schematic/geographic toggle in the visible UI**, Thai station names always first, zero technical jargon.

### 4. Tests (`tests/map/`)
- Add tests covering bounding-box label collision suppression, landmark alias search (`"ไอคอนสยาม"`, `"เซ็นทรัลเวสต์เกต"`, `"เทอร์มินอล 21"`), and the `ซูมดูเส้นทางของฉัน` button behavior.

---

## Verification & Commit
```bash
npm run typecheck && npm test && npm run build
```
Commit cleanly to `feat/w2-interactive-map` with a concise message.
