# Worker 1 Brief — Bangkok 2569/2570 Rail Routing & Fare Engine

## Exclusive Ownership
You may ONLY create/edit files inside:
- `src/engine/**`
- `src/data/fares-2569.json`
- `src/data/policy-2570.json`
- `tests/engine/**`

Do NOT edit `src/contracts/**`, `src/data/network.json`, `src/App.tsx`, `package.json`, or any other worker's directories.

---

## What You Must Build

### 1. Data Files (`src/data/fares-2569.json` and `src/data/policy-2570.json`)
Document the exact 2569–2570 fare tables and 2570 subsidy parameters cleanly in JSON so they are auditable and testable.

#### Real 2569–2570 Normal Fare Rules (All 8 Color Groups / 11 Operating Lines)
1. **MRT Blue (`BLUE`, operator `BEM`)** — updated July 3, 2569 (17–44 THB):
   - By stops traveled `s >= 1`:
     `[17, 20, 22, 25, 27, 29, 32, 34, 37, 39, 42, 44]` (index `min(s, 12) - 1`; 0 stops = 0).
   - Note: MRT Blue loop (`BL01` Tha Phra ↔ `BL32` Itsaraphap) and branch (`BL33`–`BL38`) are one continuous `BLUE` system; shortest stop count on `BLUE` determines the fare.
2. **MRT Purple (`PURPLE`, operator `BEM`)** — (14–42 THB):
   - By stops traveled `s >= 1`:
     `[14, 17, 20, 23, 25, 27, 30, 33, 36, 38, 40, 42]` (index `min(s, 12) - 1`).
   - **MRT Blue ↔ Purple Combined Through-Fare** (normal fare at Tao Poon `PP16 <-> BL10` where `exitRequired === false`):
     When consecutive legs are `PURPLE` and `BLUE` via Tao Poon (`PAID_MULTI`), normal EMV/MRT through-fare waives the second boarding fee! Model this realistically: `min(purpleFare + blueFare - 14, 71)` (so crossing 1 stop on each is ~20–23 THB rather than 31 THB, and long cross-rides cap at 71 THB normal).
3. **BTS Green Line (`SUKHUMVIT` + `SILOM`, operator `BTSC`)**:
   - Check each station on a contiguous BTS Green run against `BTS_CORE_STATIONS` from `src/contracts/defaults.ts` (`N8..N1`, `CEN`, `E1..E9`, `W1`, `S1..S6`):
   - **Core-only stations**: by core stops `c >= 0`: `[17, 17, 25, 28, 32, 35, 40, 43, 47]` (0–1 stop = 17, 2 = 25, 3 = 28, 4 = 32, 5 = 35, 6 = 40, 7 = 43, ≥8 = 47).
   - **Extension-only run** (e.g. `N9..N24`, `E10..E23`, or `S7..S12`, never entering `BTS_CORE_STATIONS`):
     Starts at 17 THB and steps +3 THB per stop capped at 45 THB: `min(17 + 3 * max(0, extStops - 1), 45)`. (Note: `S7..S12` or `N9..N24` 1-stop = 17 THB; long N24→N9 ~45 THB).
   - **Core + Extension combined** (the classic suburb-to-CBD ride, e.g. `N24` Khu Khot → `E4` Asok):
     Core fare (based on core stops entered, minimum 17 if touching core) + extension surcharge `min(15 + 3 * max(0, extStops - 1), 45)` capped at **65 THB** normal maximum (`min(..., 65)`). Double-check: `N24 -> E4` has 15 extension stops (`N24..N9`) + 13 core stops (`N8..E4`) -> hits the **65 THB** cap! (Matches Thairath article's 62–65+ THB figure!)
   - Siam (`CEN`) transfer between `SUKHUMVIT` and `SILOM` is paid-area (`PAID`, same operator `BTSC`), so merge consecutive `SUKHUMVIT`/`SILOM` legs into one BTS Green fare run!
4. **BTS Gold Line (`GOLD`, operator `BTSC_GOLD`)**:
   - Flat **16 THB** per ride (`G1..G3`). Separate gate at `S7 <-> G1` (`EXIT`).
5. **MRT Yellow (`YELLOW`, operator `EBM`) & MRT Pink (`PINK` / `PINK_MT`, operator `NBM`)**:
   - Merge `PINK` and `PINK_MT` at `PK10` (`PAID`, same operator `NBM`).
   - Fare by stops `s >= 1`: `min(15 + 3 * max(0, s - 1), 45)` (15–45 THB).
6. **SRT Red Line (`DARKRED` + `LIGHTRED`, operator `SRTET`)**:
   - Merge `DARKRED` and `LIGHTRED` at `RN01 <-> RW01` (`PAID`, same operator `SRTET`).
   - Fare by stops `s >= 1`: `[12, 14, 17, 20, 24, 28, 33, 38, 42]` (index `min(s, 9) - 1`, 12–42 THB).
7. **Airport Rail Link (`ARL`, operator `AERA1`)**:
   - Fare by stops `s >= 1`: `min(15 + 5 * max(0, s - 1), 45)` -> `[15, 20, 25, 30, 35, 40, 45]` (matches real ARL 15–45 THB!).

---

### 2. Routing Engine (`src/engine/router.ts`)
Implement `findRoutes(originId, destinationId, network = NETWORK, options = {})`:
- Edge cases:
  - Unknown station -> throw clear Error or return `[]` safely (document & test!).
  - `originId === destinationId` -> return 1 trivial 0-stop route (`normalFareOneWayThb = 0`, `cap17To45OneWayThb = 0`, `totalDurationMin = 0`).
- Graph representation: state is `(stationId, lineId)`.
  - Rail edges stay on the same `lineId` (`travelSec` from `network.edges`).
  - Transfer edges switch `(fromId, lineA) -> (toId, lineB)` (`walkSec` from `network.transfers` + implicit `180s` if a station serves multiple operating lines without an explicit transfer row).
  - Remember `network.edges` and `network.transfers` are bidirectional!
- Generate up to `maxAlternatives` (default 3) **meaningfully distinct** `ComputedRoute`s using weighted Dijkstra runs:
  1. `"fastest"`: minimize `travelSec + transferWalkSec` (with tiny transfer tie-breaker e.g. `+30s`).
  2. `"fewest_transfers"`: penalize each cross-line transfer heavily (`+900s` per transfer, `+1500s` if `exitRequired`).
  3. `"lowest_normal_fare"`: penalize cross-operator transfers by estimated entry fee (`+20` fare weight) + time.
- Deduplicate routes with identical `(line sequence + stationPath)` so UI never shows duplicate identical options.
- Collapse consecutive rail edges on the same `lineId` into `RouteLeg[]`, and transitions between different `lineId`s (or `BL01`/`CEN`/`PK10` line-branch switches if any) into `TransferStep[]`.

---

### 3. 2570 Policy Calculator (`src/engine/policy.ts`)
Implement `evaluateRoute(...)` and `evaluateProfile(profile, network = NETWORK)`:

#### Passenger Concessions (`PassengerType`)
- `"child_under_7"` or `"disabled"`: free (**0 THB**) across all schemes; emit `SPECIAL_CONCESSION` (`info`).
- `"senior"` (60+): 50% discount (`Math.ceil(fare * 0.5)` or `Math.round(fare * 0.5)` — be consistent & document) on normal operator fares. Note in `SPECIAL_CONCESSION` that 50% senior discount is often already cheaper than or equal to 45 THB/trip or 40 THB/day unless crossing many lines!
- `"student"`:
  - Normal fare: ~30% discount on BTS Green (`Math.round(fare * 0.7)`), ~10% discount on MRT Blue (`Math.round(fare * 0.9)`), standard on others.
  - On `flat_40_day`: **30 THB/day cap** on Purple/Red!
  - On `cap_17_45`: adult 17–45 THB cap applies on EMV; if student concession normal fare is already lower than 45 THB, effective fare is `min(studentNormal, 45)`!
- `"general"`: full normal fares; `flat_40_day` cap = **40 THB/day**; `cap_17_45` cap = **45 THB/trip**.

#### Scheme A: `"cap_17_45"` (17–45 THB across 8 lines)
For a single one-way route:
1. Check eligibility conditions:
   - Every transfer in `route.transfers` must satisfy `t.isOfficial17Interchange || !t.exitRequired`. (If any transfer fails, emit `NON_OFFICIAL_TRANSFER` and split segment calculation at that transfer!).
   - `route.totalDurationMin <= 180` (3 hours). If `> 180`, emit `TIME_3HR` warning.
   - `trip.viaTransferBreakOver30Min`: if `true` AND `route.transfers.some(t => t.exitRequired)`, split the route into separate trips at exit-required transfers (each sub-trip capped separately at 45 THB, losing the merged cap!) and emit `TIME_30MIN` (`warn`).
2. When merged continuously (normal case):
   - First operator charges its normal segment fare (or base ≤ 17 THB; note BTS/MRT/Yellow/Pink/SRT/ARL all start at 12–17 THB, so initial entry is already ≤ 17 THB!).
   - Subsequent operators entered via official 17 interchanges waive their duplicate boarding fee (charge incremental per-stop marginal cost without duplicate `base_fare`, or apply continuous distance progression).
   - Cap total one-way merged fare at **45 THB**: `Math.min(mergedFare, 45)`.
   - Never charge MORE than the passenger's own normal fare (`Math.min(capped, oneWayNormal)`).
3. Cashflow calculation:
   - **Upfront EMV charge** = `oneWayNormal` (multiplied by trips).
   - **Pao Tang G-Wallet cashback (T+3 business days)** = `Math.max(0, upfront - effective)`.

#### Scheme B: `"flat_40_day"` (40 THB/day general, 30 THB/day student — Purple & Red ONLY)
Crucial accuracy rule — DO NOT oversimplify this!
- A route can contain BOTH Purple/Red legs (`isPurpleOrRed === true`) AND non-Purple/Red legs (`isPurpleOrRed === false`, e.g., `PP02 -> PP16` then `BL10 -> BL22`).
- For each trip on a given day:
  - `purpleRedNormal` = normal fare of the Purple/Red portion.
  - `nonEligibleExtra` = normal fare of all non-Purple/Red legs (with **NO** cross-operator entry waiver from 17–45, because the user chose `flat_40_day` instead of `cap_17_45`!). Notice on `PP02 -> BL22` (`mixed-purple-blue`), under `flat_40_day`, the Purple+Blue combination still has to pay Blue line's normal fare while Purple caps at 40 THB/day — so two trips a day cost `40 + 2 * blueFare` which is MUCH MORE EXPENSIVE than `2 * 45 = 90 THB` under `cap_17_45`!
- **Multi-trip daily aggregation across `profile.trips`**:
  - Model realistic commute days per week (1..7):
    - Each `TripPattern` has `ridesPerDay = trip.roundTrip ? 2 : 1` and `daysPerWeek` (`1..7`).
    - On the days the commuter rides, sort trips or distribute across the week by `daysPerWeek` (specifically, for each day `d = 1..7`, include every trip where `trip.daysPerWeek >= d`! That gives an exact 7-day weekly schedule without guesswork!).
    - For each active day `d`:
      - `dayPurpleRedNormal = sum(ridesPerDay * trip.purpleRedNormal)`
      - `dayPurpleRedEffective = min(dayPurpleRedNormal, dailyCap)` where `dailyCap = (passengerType === "student" ? 30 : 40)` (or 0 for child/disabled).
      - `dayTotalEffective = dayPurpleRedEffective + sum(ridesPerDay * trip.nonEligibleExtra)`
      - `dayUpfront = sum(ridesPerDay * trip.oneWayNormal)`
    - Sum over the 7-day week -> `weeklyThb`!
    - Then `monthlyThb = Math.round(weeklyThb * POLICY_2570.weeksPerMonth)`, `yearlyThb = Math.round(weeklyThb * POLICY_2570.weeksPerYear)`.
    - Compute `normal` and `cap_17_45` using the exact same 7-day weekly schedule so all 3 schemes are 100% apples-to-apples!

#### Card Readiness & Rule Checks
- Check `profile.cardType`:
  - `emv_credit_debit`, `mangmoom_emv`, `mrt_emv` -> `emvReady = true`. Emit `EMV_REQUIRED` (`info`) + `CASHBACK_T_PLUS_3` (`info`).
  - `rabbit_legacy` -> `emvReady = false`. Emit `RABBIT_NOT_ELIGIBLE` (`blocker`) explaining clearly in everyday Thai/English that legacy Rabbit card does NOT support Pao Tang 2570 cashback; must switch to a contactless bank card (`บัตรเครดิต/เดบิตแบบแตะจ่าย` or `บัตรแมงมุม/MRT แตะจ่าย`)!
  - `cash_token` -> `emvReady = false`. Emit `EMV_REQUIRED` (`blocker`).
- Always emit `ONE_SWITCH_PER_YEAR` (`info`) reminding users they can switch schemes once per year if they move home/job.
- Compute `breakevenNoteTh` / `breakevenNoteEn` (e.g., for `cap_17_45` vs `flat_40_day`, or how many days/week or extra rides/day flip the verdict).
- **Everyday Thai Copy Rule (MANDATORY)**:
  - Every user-facing Thai string returned by `evaluateProfile`, `evaluateRoute`, and `getNormalFareTableSummary` (`headlineTh`, `reasonTh`, `breakevenNoteTh`, `RuleCheckItem.titleTh/detailTh`, `SchemeCostSummary.nameTh`, `OperatorFareSummary.nameTh/noteTh`) MUST be written in warm, crystal-clear everyday Thai for general commuters:
    - NEVER expose operator codes (`BTSC`, `BEM`, `EBM`, `NBM`, `SRTET`, `AERA1`, `BTSC_GOLD`) in Thai text — use Thai line names (e.g. `"BTS สายสีเขียว"`, `"สายสีทอง"`, `"MRT สายสีน้ำเงิน"`, `"สายสีม่วง"`, `"สายสีเหลือง"`, `"สายสีชมพู"`, `"สายสีแดง"`, `"แอร์พอร์ต เรล ลิงก์"`).
    - NEVER use `"T+3"`, `"Clearing House"`, or `"G-Wallet"` alone — write `"โอนเงินส่วนต่างคืนเข้าแอปฯ เป๋าตังภายใน 3 วันทำการ"`.
    - Refer to EMV cards plainly as `"บัตรเครดิต/เดบิตแบบแตะจ่าย (มีรูปคลื่น)"` / `"บัตรแตะจ่าย"`.
- Return complete `RecommendationVerdict` matching `src/contracts/types.ts`.

---

## Required Tests (`tests/engine/`)
Write thorough tests covering at least 25 assertions:
1. Normal fare tables for all 8 color groups (MRT Blue 1..12+ stops max 44฿, MRT Purple 14–42฿, BTS Green core max 47฿, BTS Green core+ext max 65฿, BTS Gold flat 16฿, Yellow/Pink 15–45฿, SRT Red 12–42฿, ARL 15–45฿).
2. `findRoutes` connectivity: `N24 -> E4`, `PK30 -> E4`, `PP02 -> BL22`, `PP02 -> PP16`, `RN10 -> RN01`, `S7 -> G3`, `N9 -> BL14` transfer, `origin === destination`.
3. All 5 `PRESET_PROFILES` produce the expected `recommendedScheme` (`nonthaburi-purple` -> `flat_40_day`, `rangsit-red-only` -> `flat_40_day`, `suburb-bts-office` -> `cap_17_45`, `minburi-multi-line` -> `cap_17_45`, `mixed-purple-blue` -> `cap_17_45`).
4. `viaTransferBreakOver30Min: true` triggers `TIME_30MIN` warning and increases `cap_17_45` cost on multi-operator trips.
5. `rabbit_legacy` sets `emvReady: false` and emits `RABBIT_NOT_ELIGIBLE` blocker.
6. Passenger concessions: `student` uses 30 THB/day cap on `flat_40_day`; `senior` gets 50% discount; `child_under_7` and `disabled` pay 0 THB.
7. Multi-trip weekly schedule aggregation (e.g. Purple commute + weekend BTS/ARL shopping trip).
8. `getNormalFareTableSummary()` returns all operators cleanly.

---

## Copy-Paste Kickoff Prompt for Claude Account 1
```text
cd /mnt/data/KMITL/AI/project/.worktrees/w1 && claude
```
> Read `CLAUDE.md` and `orchestration/worker-1-fare-engine.md` carefully. Implement the complete Bangkok 2569/2570 rail routing & fare subsidy engine inside `src/engine/`, `src/data/fares-2569.json`, and `src/data/policy-2570.json`, exporting every symbol in `src/engine/index.ts` matching `src/contracts/types.ts`. Write comprehensive unit tests in `tests/engine/`. Do not modify any frozen files outside your ownership. Run `npm run typecheck && npm test && npm run build` until all pass, then commit to `feat/w1-fare-engine`.
