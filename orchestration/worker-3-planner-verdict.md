# Worker 3 Brief — Thai Commuter Planner, Verdict Dashboard, Store & i18n

## Exclusive Ownership
You may ONLY create/edit files inside:
- `src/components/planner/**`
- `src/components/verdict/**`
- `src/i18n/**`
- `src/state/**`
- `tests/ui/**`

Do NOT edit `src/contracts/**`, `src/data/network.json`, `src/App.tsx`, `package.json`, or any other worker's directories.
Note: During Wave 1, `src/engine/index.ts` and `src/components/map/index.tsx` in your worktree are typed stubs. Import ONLY from their barrel exports (`../../engine`, `../map`, `../../contracts/types`, `../../contracts/defaults`) so everything swaps seamlessly when the Orchestrator merges Wave 1!

---

## What You Must Build

### 1. Complete Bilingual Dictionary (`src/i18n/`)
- **Thai (`"th"`) is ALWAYS the default**, written in warm, everyday Bangkok commuter Thai with **zero technical jargon** (plus clean English `"en"` support when toggled).
- Use friendly everyday Thai labels:
  - Schemes: `"สิทธิ 17–45 บาท (ใช้ได้ 8 สาย)"`, `"เหมาจ่าย 40 บาทตลอดวัน (ม่วง/แดง)"`, `"ราคาปกติ (ไม่ใช้สิทธิ)"`.
  - Passenger types: `"คนทั่วไป"`, `"นักเรียน / นักศึกษา"`, `"ผู้สูงอายุ 60 ปี+ / ทหารผ่านศึก"`, `"เด็กอายุไม่เกิน 7 ปี"`, `"ผู้พิการ"`.
  - Payment cards: `"บัตรเครดิต/เดบิต แบบแตะจ่าย (มีรูปคลื่น)"`, `"บัตรแมงมุม EMV (แตะจ่าย)"`, `"บัตร MRT แตะจ่าย (EMV)"`, `"บัตร Rabbit รุ่นเดิม (ยังใช้ไม่ได้)"`, `"เงินสด / เหรียญโดยสาร (ใช้ไม่ได้)"`.
  - Cashback: always write `"โอนเงินส่วนต่างคืนเข้าแอปฯ เป๋าตัง ภายใน 3 วันทำการ"` (never `"T+3"`, `"Clearing House"`, or `"G-Wallet"` alone).
  - Station names: show Thai station names prominently first (never lead with codes like `PP02` / `BL22`).

### 2. Full Zustand Store (`src/state/store.ts`)
Must satisfy the frozen `AdvisorState` interface in `src/contracts/types.ts`:
- `locale` starts at `"th"` by default.
- Syncs `verdict = evaluateProfile(profile, NETWORK)` automatically on every profile mutation.
- Supports multi-trip commute profiles (`addTrip`, `updateTrip`, `removeTrip`, `duplicateTrip`, `swapTripStations`, `selectRouteForTrip`).
- Supports `applyPreset(presetId)`, `loadProfile(profile, locale?)`, `setHighlightedZone`, `setLayoutMode`, `setMapPickTarget`, `pickStationFromMap`, `setFaqOpen`, `setShareModalOpen`, `resetToDefault`.
- When `applyPreset` or `selectRouteForTrip` runs, optionally sync `highlightedZone` cleanly if helpful, without breaking manual zone toggles.

### 3. Planner Components (`src/components/planner/`)
Export `PresetBar` and `PlannerPanel` from `src/components/planner/index.tsx`:
- **`PresetBar`**:
  - **Pao Tang Registration Countdown Strip**: compares current date (`new Date()`) to `2026-12-15` (Asia/Bangkok); shows `"เหลืออีก X วัน เปิดลงทะเบียนแอปฯ เป๋าตัง (15 ธ.ค. 2569)"` or `"เปิดลงทะเบียนผ่านแอปฯ เป๋าตังแล้ว!"`, plus `"ไม่ต้องแย่งกดวันแรก ลงทะเบียนได้ตลอดปี — สำคัญที่เลือกสูตรให้ตรงเส้นทางประจำ"` (from the Thairath article!).
  - **5 Quick Persona Chips** (`PRESET_PROFILES` from `src/contracts/defaults.ts`): 1-tap selection with active pill state.
- **`PlannerPanel`** (3-tap simplicity for everyday commuters + progressive disclosure):
  - **Main card (visible immediately)**:
    - `StationCombobox` (from `../map`) for **สถานีต้นทาง** and **สถานีปลายทาง** with `onRequestMapPick` wired to `setMapPickTarget`, plus a quick **สลับต้นทาง-ปลายทาง** button.
    - **ไป-กลับ** / **เที่ยวเดียว** toggle + quick frequency buttons (`5 วัน (จ.–ศ.)`, `6 วัน`, `7 วัน`, and custom `1–7 วัน`).
    - **ประเภทผู้โดยสาร**: compact pills (`คนทั่วไป`, `นักเรียน/นักศึกษา`, `ผู้สูงอายุ 60+`, `เด็ก ≤7 ปี`, `ผู้พิการ`) with short badge (`30฿/วัน`, `ลด 50%`, `ฟรี`).
    - **บัตรที่ใช้แตะขึ้นรถ**: friendly card picker; immediately shows a clear red alert banner when `rabbit_legacy` or `cash_token` is chosen (`"บัตร Rabbit รุ่นเดิม / เงินสด ใช้สิทธิคืนเงินเป๋าตังไม่ได้ ต้องใช้บัตรเครดิต/เดบิต หรือบัตรแมงมุม/MRT แบบแตะจ่าย"`).
  - **Collapsible `"ปรับแต่งเพิ่มเติม (ไม่บังคับ)"` (`<details>`)** so general users aren't overwhelmed on first load:
    - **"+ เพิ่มเส้นทางอื่น (เช่น วันเสาร์-อาทิตย์)"** + Duplicate / Remove trip buttons.
    - **"แวะทำธุระระหว่างเปลี่ยนสายเกิน 30 นาที"** (`viaTransferBreakOver30Min`).
    - Alternative route choices if `verdict.tripBreakdowns` has multiple routes (`เร็วที่สุด` / `ต่อรถน้อยสุด` / `ค่าโดยสารปกติต่ำสุด` — no algorithm jargon!).

### 4. Verdict, Checklist & FAQ Components (`src/components/verdict/`)
Export `VerdictDashboard`, `PolicyChecklist`, and `PolicyFaqDialog` from `src/components/verdict/index.tsx`:
- **`VerdictDashboard`** (designed for 5-second scanning by everyday people):
  - **Verdict Hero Card**: huge clear banner (**"แนะนำให้เลือก: สิทธิ 17–45 บาท"** / **"แนะนำให้เลือก: 40 บาทตลอดวัน"** / **"แนะนำ: ใช้สิทธิเดิมคุ้มกว่า"**), big green savings callout (**"ประหยัดประมาณ X บาท/เดือน (ปีละ Y บาท)"**), and plain-Thai `reasonTh`.
  - **Quick Map Zone Buttons**: `"ทั้ง 8 สาย (17–45฿)"` and `"เฉพาะม่วง–แดง (40฿/วัน)"` wired to `setHighlightedZone`.
  - **Plain-Thai Cashflow Card ("จ่ายหน้าประตู vs เงินคืนเป๋าตัง")**:
    - `"1. แตะบัตรจ่ายเต็มหน้าประตูไปก่อน: เฉลี่ยเดือนละ X บาท"`
    - `"2. แอปฯ เป๋าตังโอนส่วนต่างคืนให้ใน 3 วันทำการ: เดือนละ Y บาท"`
    - `"3. สรุปจ่ายจริงสุทธิ: เฉลี่ยเดือนละ Z บาท"`
  - **Side-by-Side Comparison Bars + Clean Accessible Table (`<table>` with `<th scope="col|row">`)**:
    - Compares `ราคาปกติ` vs `สิทธิ 17–45 บาท` vs `40 บาท/วัน` across: เฉลี่ย/วัน, ต่อสัปดาห์, ต่อเดือน, ต่อปี, ประหยัด/ปี.
  - **Per-Trip Step-by-Step Summary**:
    - Shows each leg in Thai line colors (e.g. `สายสีม่วง 14 สถานี`), transfer station in Thai + walk minutes, and a green badge if it is one of the 17 official interchanges.
  - **Breakeven & 1×/Year Switch Note**:
    - Plain-Thai `verdict.breakevenNoteTh` + reminder that 1 National ID picks 1 scheme and can switch **1 ครั้ง/ปี** if moving home/job.
- **`PolicyChecklist`**:
  - Friendly readiness checklist before tapping Pao Tang on Dec 15:
    1. มีบัตรเครดิต/เดบิต หรือบัตรแมงมุม/MRT แบบแตะจ่าย (มีรูปคลื่น) และผูกในเป๋าตังแล้ว
    2. จุดเปลี่ยนสายอยู่ใน 17 จุดเชื่อมต่อที่กำหนด (ระบบเช็กให้อัตโนมัติ!)
    3. แตะเปลี่ยนสายภายใน **30 นาที** และเดินทางรวมไม่เกิน **3 ชั่วโมง**
    4. เผื่อเงินในบัตรไว้จ่ายราคาเต็มหน้าประตูก่อน แล้วรอรับส่วนต่างคืนเข้าเป๋าตังภายใน 3 วันทำการ
- **`PolicyFaqDialog`**:
  - Native `<dialog>` opened via `ref.current.showModal()` when `open === true` (and closed via `close()` on Esc/backdrop/button — implement light-dismiss pointerdown/pointerup backdrop guard for Safari compatibility per modern web guidance; NEVER put `role="dialog"` or `aria-modal`).
  - Plain-Thai **6-Question FAQ** for everyday commuters:
    1. *ต้องรีบกดลงทะเบียนวันแรก (15 ธ.ค. 2569) ไหม?* (ไม่จำเป็น ลงทะเบียนได้ตลอดปี — สำคัญที่เลือกให้ตรงเส้นทาง)
    2. *บัตร Rabbit เดิมใช้ได้ไหม? ต้องใช้บัตรอะไร?* (ใช้ไม่ได้ ต้องใช้บัตรเครดิต/เดบิต หรือบัตรแมงมุม/MRT แบบแตะจ่าย)
    3. *ได้เงินคืนตอนไหน เข้าที่ไหน?* (จ่ายเต็มก่อน แล้วรัฐโอนส่วนต่างคืนเข้าแอปฯ เป๋าตัง ภายใน 3 วันทำการ)
    4. *เปลี่ยนสายต้องเดินภายในกี่นาที?* (แตะเข้าระบบถัดไปใน 30 นาที ณ 17 จุดเชื่อมต่อ และเดินทางรวมไม่เกิน 3 ชั่วโมง)
    5. *เลือกผิดหรือย้ายบ้าน/ย้ายที่ทำงาน เปลี่ยนสิทธิได้ไหม?* (เปลี่ยนสลับสิทธิได้ 1 ครั้งในรอบ 1 ปี)
    6. *ผู้สูงอายุ 60+ / เด็ก / ผู้พิการ / นักเรียน ใช้สิทธิยังไง?* (ผู้สูงอายุลด 50%, เด็ก ≤7 ปีและผู้พิการขึ้นฟรี, นักเรียนใช้เรต 30฿/วัน บนม่วง/แดงได้)
  - **Simple 8-Line Color Fare Reference Table** rendered from `getNormalFareTableSummary()` (Thai line names, no operator acronyms).
  - Clickable source link to `POLICY_2570.sourceUrl`.

### 5. Styling
Keep all CSS inside `src/components/planner/planner.css` and `src/components/verdict/verdict.css` (imported by your barrels). Use `@container` queries and fluid CSS tokens from `src/styles/tokens.css`.

---

## Required Tests (`tests/ui/`)
1. `useAdvisorStore` tests: preset switching (`applyPreset`), adding/removing/swapping trips, changing passenger type & card type, map-pick flow (`setMapPickTarget` -> `pickStationFromMap`), locale toggle.
2. `PresetBar` & `PlannerPanel` tests: renders 5 presets, switching card to `rabbit_legacy` shows Rabbit warning, toggling Thai/English updates labels.
3. `VerdictDashboard` & `PolicyFaqDialog` tests: renders verdict headline, cashflow breakdown, comparison table, and opens/closes `<dialog>` FAQ cleanly.

---

## Copy-Paste Kickoff Prompt for Claude Account 3
```text
cd /mnt/data/KMITL/AI/project/.worktrees/w3 && claude
```
> Read `CLAUDE.md` and `orchestration/worker-3-planner-verdict.md` carefully. Implement the bilingual Thai/English dictionary (`src/i18n/`), full Zustand store (`src/state/store.ts`), commute planner (`src/components/planner/`), and verdict dashboard + checklist + native `<dialog>` FAQ (`src/components/verdict/`), matching `src/contracts/types.ts`. Write unit & component tests in `tests/ui/`. Do not modify any frozen files outside your ownership. Run `npm run typecheck && npm test && npm run build` until all pass, then commit to `feat/w3-planner-verdict`.
