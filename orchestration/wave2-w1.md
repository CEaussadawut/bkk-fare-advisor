# Wave 2 Polish — Worker 1 (`sale`, Opus High): Smarter Route Alternatives & Personalized Breakeven

## Exclusive Ownership
You may ONLY create/edit files inside:
- `src/engine/**`
- `src/data/fares-2569.json`
- `src/data/policy-2570.json`
- `tests/engine/**`

**DO NOT edit** `src/contracts/**`, `src/data/network.json`, `src/App.tsx`, `package.json`, or any other worker's files.

---

## Wave 2 Polish Goals

### 1. Genuinely Distinct Route Alternatives in `findRoutes` (`src/engine/router.ts`)
Currently, the 3 weighted Dijkstra passes (`fastest`, `fewest_transfers`, `lowest_normal_fare`) often collapse to the same single path on multi-corridor Bangkok trips.
- Upgrade `findRoutes` (using Yen's k-shortest paths or iterative edge-penalization on used corridor edges/transfers) so multi-corridor pairs genuinely return **2–3 distinct real Bangkok routes** when meaningful alternatives exist (capped at `maxAlternatives`, default 3), while deduplicating identical paths:
  - Example pairs to verify in tests:
    - `PK30` (มีนบุรี) → `E4` (อโศก): e.g. Pink + Sukhumvit vs Pink + ARL/Yellow + Blue vs Pink + Red + Blue.
    - `PP02` (ตลาดบางใหญ่) → `E4` (อโศก): e.g. Purple + Blue (`PP16↔BL10` + `BL22↔E4`) vs Purple + Red/Green.
    - `N8` (หมอชิต) → `S2` (ศาลาแดง): BTS direct (`N8→CEN→S2`) vs MRT Blue (`BL13→BL26`).
- Keep `origin === destination` returning 1 trivial 0-stop route and unknown stations returning `[]`.

### 2. Concrete Personalized `breakevenNoteTh` / `breakevenNoteEn` (`src/engine/policy.ts`)
- Make `breakevenNoteTh` and `breakevenNoteEn` sharper and more concrete for everyday Thai commuters using the commuter's actual trip costs:
  - State the exact **break-even rides/day or days/week** or **exact annual Baht difference** (e.g., for `cap_17_45` vs `flat_40_day`, or how many days/week at current fares make the subsidy pay off, or why mixed Purple+Blue commuters save more with `17–45 บาท` than `40 บาท/วัน`).

### 3. Edge-Case Audit: MRT Blue Loop & BTS Core/Extension Boundaries (`src/engine/fares.ts`)
- Verify and add explicit unit tests for:
  - **MRT Blue loop** shortest-hop routing & fare (`BL32` อิสรภาพ ↔ `BL01` ท่าพระ ↔ `BL38` หลักสอง — clockwise vs counterclockwise shortest path).
  - **BTS Green core vs extension boundaries**: `N24 → N9` (extension-only), `CEN → N24` (core + extension), `E4 → E15` (core + extension), `S7 → S12` (extension-only).

### 4. Plain Everyday Thai Hygiene
- Keep 100% everyday Thai with ZERO technical jargon (no `BTSC`, `BEM`, `SRTET`, `AERA1`, `T+3`, `G-Wallet`) — preserve and run all regex hygiene tests.

---

## Verification & Commit
```bash
npm run typecheck && npm test && npm run build
```
Commit cleanly to `feat/w1-fare-engine` with a concise message.
