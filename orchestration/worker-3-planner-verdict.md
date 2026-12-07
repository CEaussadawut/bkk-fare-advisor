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
- Thai-first (`"th"` default) with natural, crystal-clear everyday Bangkok commuter Thai, plus full English (`"en"`) support.
- Cover all labels for:
  - Schemes (`"สิทธิ 17–45 บาท (8 สาย)"`, `"เหมาจ่าย 40 บาทตลอดวัน (ม่วง/แดง)"`, `"อัตราปกติ"`).
  - Passenger types (`บุคคลทั่วไป`, `นักเรียน/นักศึกษา`, `ผู้สูงอายุ 60 ปี+ / ทหารผ่านศึก`, `เด็กอายุไม่เกิน 7 ปี`, `ผู้พิการ`).
  - Payment cards (`บัตรเครดิต/เดบิต EMV Contactless`, `บัตรแมงมุม EMV`, `บัตร MRT EMV`, `บัตร Rabbit รุ่นเดิม (ไม่รองรับ)`, `เงินสด / เหรียญโดยสาร (ไม่รองรับ)`).
  - Rule warnings, cashflow terms, Pao Tang Dec 15 countdown, FAQ modal content, and checklist items.

### 2. Full Zustand Store (`src/state/store.ts`)
Must satisfy the frozen `AdvisorState` interface in `src/contracts/types.ts`:
- Syncs `verdict = evaluateProfile(profile, NETWORK)` automatically on every profile mutation.
- Supports multi-trip commute profiles (`addTrip`, `updateTrip`, `removeTrip`, `duplicateTrip`, `swapTripStations`, `selectRouteForTrip`).
- Supports `applyPreset(presetId)`, `loadProfile(profile, locale?)`, `setHighlightedZone`, `setLayoutMode`, `setMapPickTarget`, `pickStationFromMap`, `setFaqOpen`, `setShareModalOpen`, `resetToDefault`.
- When `applyPreset` or `selectRouteForTrip` runs, optionally sync `highlightedZone` cleanly if helpful, without breaking manual zone toggles.

### 3. Planner Components (`src/components/planner/`)
Export `PresetBar` and `PlannerPanel` from `src/components/planner/index.tsx`:
- **`PresetBar`**:
  - **Pao Tang Registration Countdown Strip**: compares current date (`new Date()`) to `2026-12-15` (Asia/Bangkok); shows `"เหลืออีก X วัน เปิดลงทะเบียนเป๋าตัง (15 ธ.ค. 2569)"` or `"เปิดลงทะเบียนผ่านแอปฯ เป๋าตังแล้ว!"`, plus a concise reminder `"ไม่ต้องแย่งกดวันแรก ลงทะเบียนได้ตลอดปี — สำคัญที่เลือกสูตรให้ตรงเส้นทาง"` (directly from the Thairath article!).
  - **5 Quick Persona Chips** (`PRESET_PROFILES` from `src/contracts/defaults.ts`): 1-tap selection with active pill state.
- **`PlannerPanel`**:
  - **Passenger Type Selector**: pill/radio group for `general`, `student`, `senior`, `child_under_7`, `disabled` (with concise badge showing discount rule, e.g. `30฿/วัน` for student on Purple/Red, `ลด 50%` for senior, `ฟรี` for child ≤7/disabled).
  - **Payment Card Selector**: radio cards for the 5 `CardType`s; immediately shows a crisp red alert banner when `rabbit_legacy` or `cash_token` is chosen (`"บัตรแรบบิทแบบเดิม / เงินสด ใช้สิทธิคืนเงินเป๋าตังไม่ได้ ต้องใช้บัตร EMV Contactless"`).
  - **Multi-Trip Commute List**:
    - Each trip card shows trip number/label, `StationCombobox` (from `../map`) for **ต้นทาง (Origin)** and **ปลายทาง (Destination)** with `onRequestMapPick` wired to `setMapPickTarget`, a quick **สลับ (Swap)** button, **ไป-กลับ (Round Trip)** toggle, **ความถี่ (1–7 วัน/สัปดาห์)** stepper, and an expandable/clear toggle **"แวะทำธุระระหว่างเปลี่ยนสายเกิน 30 นาที"** (`viaTransferBreakOver30Min`).
    - If `verdict.tripBreakdowns` has multiple route options for that trip, show compact route-strategy chips (`เร็วที่สุด` / `ต่อรถน้อยสุด` / `ค่าโดยสารปกติต่ำสุด`) calling `selectRouteForTrip`.
    - Buttons to **+ เพิ่มเส้นทางประจำ** (e.g. weekday office + weekend trip), Duplicate, and Remove (disabled when only 1 trip remains).

### 4. Verdict, Checklist & FAQ Components (`src/components/verdict/`)
Export `VerdictDashboard`, `PolicyChecklist`, and `PolicyFaqDialog` from `src/components/verdict/index.tsx`:
- **`VerdictDashboard`**:
  - **Verdict Hero Card**: bold recommendation badge (`"แนะนำ: สิทธิ 17–45 บาท (8 สาย)"` / `"แนะนำ: เหมาจ่าย 40 บาทตลอดวัน"` / `"แนะนำ: ใช้สิทธิเดิม/ราคาปกติ"`), confidence pill, big headline savings (`ประหยัดกว่าตัวเลือกถัดไปเดือนละ X บาท / ปีละ Y บาท`), and plain-Thai `reasonTh`.
  - **Quick Zone Filter Buttons**: let user toggle map highlight (`"ทั้ง 8 สาย"`, `"โซน 17–45 บาท"`, `"โซน 40 บาท (ม่วง/แดง)"`) directly via `setHighlightedZone`.
  - **Cashflow Transparency Card ("สำรองจ่าย vs ได้คืนเข้าเป๋าตัง")**:
    - Clearly explains the T+3 business days cashback reality from the Thairath article:
      1. แตะบัตร EMV จ่ายเต็มหน้าประตูเฉลี่ยเดือนละ `upfrontEmvMonthlyThb` บาท
      2. รัฐโอนเงินส่วนต่างคืนเข้า G-Wallet (เป๋าตัง) ภายใน **3 วันทำการ (T+3)** เดือนละ `cashbackMonthlyThb` บาท
      3. จ่ายสุทธิจริงเหลือเดือนละ `monthlyThb` บาท
  - **Side-by-Side Comparison Cards / Accessible Table (`<table>` with `<th scope="col|row">`)**:
    - Compares `normal` vs `cap_17_45` vs `flat_40_day` across: เฉลี่ย/วัน, รายสัปดาห์, รายเดือน, รายปี, ประหยัดเทียบปกติ/ปี, with horizontal comparison bars.
  - **Per-Trip Leg-by-Leg Breakdown**:
    - Shows each leg with official line color chip, stops, normal fare, transfer station + walk time, and whether the transfer is one of the 17 official interchanges.
  - **Breakeven & 1×/Year Switch Note**:
    - Displays `verdict.breakevenNoteTh` + reminder that 1 National ID can pick 1 scheme and switch **1 ครั้ง/ปี** if moving home/job.
- **`PolicyChecklist`**:
  - Interactive checklist driven by `verdict.ruleChecks` + user pre-registration readiness checks:
    1. มีบัตร EMV Contactless (Credit / Debit / แมงมุม EMV / MRT EMV) และผูกในเป๋าตังแล้ว
    2. จุดเปลี่ยนสายอยู่ใน 17 จุดเชื่อมต่อที่กำหนด (ตรวจสอบจากเส้นทางอัตโนมัติ!)
    3. แตะเปลี่ยนสายภายใน **30 นาที** และเดินทางรวมไม่เกิน **3 ชั่วโมง**
    4. เตรียมเงินสำรองในบัตร EMV สำหรับหักเต็มราคาก่อนรอรับเงินคืน T+3 วันทำการ
- **`PolicyFaqDialog`**:
  - Native `<dialog>` opened via `ref.current.showModal()` when `open === true` (and closed via `close()` on Esc/backdrop/button — implement light-dismiss pointerdown/pointerup backdrop guard for Safari compatibility per modern web guidance; NEVER put `role="dialog"` or `aria-modal`).
  - Contains:
    - Full summary of the Thairath Money / MOT 2570 rules (Dec 15 registration, Jan 1–Dec 31 2027 active period, 17–45 THB 8 lines vs 40 THB/day Purple/Red, 1x/year switch, 30-min/3-hr rules, T+3 cashback, concessions for seniors/students/children/disabled).
    - **Normal Fare Reference Table** rendered from `getNormalFareTableSummary()` (8 color groups / operators).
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
