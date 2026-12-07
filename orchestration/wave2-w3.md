# Wave 2 Polish — Worker 3 (`pharnaphat`, Opus High): Visual Hierarchy, Route Switcher & 4-Step Pao Tang Guide

## Exclusive Ownership
You may ONLY create/edit files inside:
- `src/components/planner/**`
- `src/components/verdict/**`
- `src/i18n/**`
- `src/state/**`
- `tests/ui/**`

**DO NOT edit** `src/contracts/**`, `src/App.tsx`, `package.json`, or any other worker's files.

---

## Wave 2 Polish Goals

### 1. Consumer-Friendly Visual Hierarchy & Mobile Polish (`src/components/planner/`, `src/components/verdict/`)
- Add clear numbered step cues in `PlannerPanel` (`1. เลือกสถานีต้นทาง – ปลายทาง`, `2. ความถี่ ประเภทผู้โดยสาร และบัตรที่ใช้`) and a quiet `"เริ่มใหม่"` (Reset) action calling `resetToDefault`.
- Polish `VerdictDashboard` on 390px mobile and desktop:
  - Keep the winning scheme bar & table row clearly highlighted with a subtle crown/check badge (`คุ้มที่สุด`) and clean Baht alignment (`tabular-nums`).
  - Keep exact plain-Thai `headlineCap` text (`"แนะนำให้เลือก: สิทธิ 17–45 บาท"`) intact so existing tests continue passing.

### 2. Interactive Route Switcher (`src/components/verdict/index.tsx`)
- Now that Worker 1 provides 2–3 route alternatives on multi-corridor trips, surface clean route-choice chips right inside `VerdictDashboard` (above the leg-by-leg breakdown whenever `breakdown.routes.length > 1`), showing everyday Thai labels:
  - `"เส้นทางเร็วสุด"` / `"ต่อรถน้อยสุด"` / `"ค่าโดยสารปกติต่ำสุด"` + `XX นาที · ปกติ YY บาท`
  - Clicking a chip calls `selectRouteForTrip(breakdown.tripId, index)` and updates both the verdict and map immediately!

### 3. Visual 4-Step Pao Tang Guide + Persistent Checklist (`src/components/verdict/index.tsx`, `src/i18n/index.ts`)
- Inside `PolicyChecklist`:
  - Add a compact, scannable **4-step everyday guide ("วิธีรับสิทธิบนแอปฯ เป๋าตัง 4 ขั้นตอน")**:
    1. เช็กบัตรแตะจ่ายในกระเป๋า (เครดิต/เดบิตมีรูปคลื่น หรือบัตรแมงมุม/MRT แตะจ่าย)
    2. กดลงทะเบียนเลือก 1 สิทธิในแอปฯ เป๋าตัง (เริ่ม 15 ธ.ค. 2569 — ไม่ต้องรีบวันแรก)
    3. ใช้บัตรใบเดิมแตะเข้า–ออก และเปลี่ยนสายภายใน 30 นาที ณ 17 จุดเชื่อมต่อ
    4. จ่ายเต็มหน้าประตูก่อน แล้วรอรับส่วนต่างคืนเข้าเป๋าตังภายใน 3 วันทำการ
  - Persist checklist checkbox state safely in `localStorage` (guarded with `try/catch` for jsdom/private mode).
- Keep Thai default everywhere and zero technical jargon.

### 4. Tests (`tests/ui/`)
- Add tests covering: interactive route switcher calling `selectRouteForTrip` when multiple routes exist, `resetToDefault` button, and persistent checklist toggling.

---

## Verification & Commit
```bash
npm run typecheck && npm test && npm run build
```
Commit cleanly to `feat/w3-planner-verdict` with a concise message.
