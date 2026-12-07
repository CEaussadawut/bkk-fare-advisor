# CLAUDE.md — `bkk-fare-advisor` (2570 Bangkok Rail Subsidy Advisor)

You are working in a 4-worker parallel build orchestrated across isolated git worktrees (`.worktrees/w1`..`w4`).
Read your assigned brief in `orchestration/worker-<N>-*.md` BEFORE writing any code.

## Project Mission
Build a Thai-first, mobile-friendly web advisor helping Bangkok & perimeter rail commuters choose the optimal 2570 (2027) government subsidy before Pao Tang registration opens on **15 ธ.ค. 2569** (active **1 ม.ค. – 31 ธ.ค. 2570**, source: Thairath Money #2975050 / Ministry of Transport):
1. **สิทธิ 17–45 บาท (8 สาย)**:
   - Covers all 8 color groups (11 operating lines: BTS Sukhumvit/Silom/Gold, MRT Blue/Purple/Yellow/Pink+MT, SRT Dark/Light Red, Airport Rail Link).
   - Waives duplicate entry fees when transferring across systems via the **17 official interchanges** within **30 minutes**, and caps total trip fare at **45 THB/trip** (initial entry ≤ 17 THB; total trip duration ≤ 3 hours).
   - Paid upfront at normal fare via **EMV Contactless** (credit/debit/Mangmoom EMV/MRT EMV; legacy Rabbit card is NOT eligible), with the difference refunded to **เป๋าตัง G-Wallet within 3 business days (T+3)**.
2. **เหมาจ่าย 40 บาทตลอดวัน (สายสีม่วง + สายสีแดง)**:
   - Covers **MRT Purple** (`PURPLE`) and **SRT Red** (`DARKRED`, `LIGHTRED`) ONLY.
   - Daily cap **40 THB/day** for general passengers (**30 THB/day** for students), unlimited rides within Purple + Red on that day.
   - Any rides on other lines (BTS Green/Gold, MRT Blue/Yellow/Pink, ARL) on the same day are charged at **full normal fare** with no cross-system entry-fee waiver.
3. **1 คน 1 สิทธิ (เปลี่ยนสิทธิได้ 1 ครั้ง/ปี)**:
   - Thai nationals pick ONE scheme per National ID card (can switch 1×/year).
   - Seniors 60+ & veterans get 50% off; children ≤ 7 & disabled ride free; students keep operator concessions.

## STRICT File Ownership Rules (Wave 1)
To guarantee zero merge conflicts across all 4 Claude Code accounts:
- **NEVER modify** any of these frozen shared files during Wave 1:
  - `src/contracts/**`
  - `src/data/network.json`
  - `src/App.tsx`, `src/main.tsx`, `index.html`, `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`
  - `src/styles/tokens.css`, `src/styles/global.css`
  - `tests/smoke.test.ts`
  - Anything inside `../Trains/`
- **ONLY touch files in your assigned worker directories**:
  - **Worker 1**: `src/engine/**`, `src/data/fares-2569.json`, `src/data/policy-2570.json`, `tests/engine/**`
  - **Worker 2**: `src/map/**`, `src/components/map/**`, `tests/map/**`
  - **Worker 3**: `src/components/planner/**`, `src/components/verdict/**`, `src/i18n/**`, `src/state/**`, `tests/ui/**`
  - **Worker 4**: `src/share/**`, `src/components/share/**`, `public/**`, `deploy/**`, `tests/share/**`
- Put component-specific CSS inside your own directory (e.g., `src/components/map/map.css`) and import it from your component barrel.
- Preserve every exported symbol signature declared in `src/contracts/types.ts` and the existing barrel files (`src/engine/index.ts`, `src/map/index.ts`, `src/components/map/index.tsx`, `src/state/store.ts`, `src/i18n/index.ts`, `src/components/planner/index.tsx`, `src/components/verdict/index.tsx`, `src/share/index.ts`, `src/components/share/index.tsx`).

## Modern Web & Accessibility Standards
- Thai-first (`lang="th"`), clean English support via `locale` prop.
- Mobile-first: never block small screens; all touch targets ≥ 44px under `@media (pointer: coarse)`; use `@container` queries and `dvh` units.
- Native `<dialog>` for modals (`showModal()`), include `overscroll-behavior: contain` and light-dismiss support, never manually trap focus or add redundant `role="dialog"` / `aria-modal`.
- Use semantic HTML (`<button>`, `<label for>`, `<table>` with `scope`, `aria-live="polite"` for dynamic status messages).
- Keep all code clean, modular, strictly typed (`strict: true`, `noUnusedLocals`, `noUnusedParameters`), with no external runtime dependencies added to `package.json`.

## General-Public Thai UX Rules (MANDATORY)
This app is built for **everyday Thai commuters** (students, office workers, seniors, families) — NOT developers or transit engineers:
- **Thai (`"th"`) is ALWAYS the default language everywhere** (`index.html`, initial store state, map labels, share cards, URL defaults). Keep English only as a quiet `"EN"` switch in the header corner.
- **Forbidden user-facing jargon → Friendly everyday Thai replacements**:
  - NEVER show `"EMV Contactless"` alone → use **"บัตรเครดิต/เดบิตแบบแตะจ่าย (มีรูปคลื่น)"** or **"บัตรแตะจ่าย"** (mention `EMV` only in tiny parentheses if needed for card-type clarity, e.g. `"บัตรแมงมุม EMV"`).
  - NEVER show `"T+3"`, `"Clearing House"`, or `"G-Wallet"` alone → use **"โอนเงินส่วนต่างคืนเข้าแอปฯ เป๋าตังภายใน 3 วันทำการ"**.
  - NEVER show operator acronyms (`BTSC`, `BEM`, `EBM`, `NBM`, `SRTET`, `AERA1`, `BTSC_GOLD`, `PAID_MULTI`) → always use Thai line names (**"BTS สายสีเขียว"**, **"สายสีทอง"**, **"MRT สายสีน้ำเงิน"**, **"สายสีม่วง"**, **"สายสีเหลือง"**, **"สายสีชมพู"**, **"สายสีแดง"**, **"แอร์พอร์ต เรล ลิงก์"**).
  - NEVER lead with station codes (`PP02`, `BL22`, `N24`) ahead of Thai station names → show **"ตลาดบางใหญ่"**, **"สุขุมวิท"**, **"คูคต"** prominently first (station codes may appear tiny & muted as helper text and remain searchable).
  - NEVER show map projection or algorithm jargon (`Schematic`, `Geographic`, `Dijkstra`, `nodes`, `hops`, `strategy`, `heuristic`, `stub`, `Worker`).
- **Progressive disclosure for everyday commuters**:
  - Main flow must feel effortless in **3 quick taps**: (1) pick a preset or Origin → Destination, (2) round-trip / days per week + passenger & card type, (3) read clear big verdict & Baht savings.
  - Hide secondary power-user controls (adding a 2nd trip, ">30 min transfer break" toggle, alternative route strategies) behind a clean collapsible **"ปรับแต่งเพิ่มเติม"** disclosure so general people aren't overwhelmed on first load.

## Mandatory Verification Gate (Before Reporting Done)
Run in your worktree and confirm all 3 exit with code 0:
```bash
npm run typecheck && npm test && npm run build
```
Commit your work cleanly on your feature branch (`feat/w<N>-...`) with a clear commit message. Leave zero untracked or unstaged files so the orchestrator's `orchestration/watch-wave-commits.py` inotify watcher immediately detects your commit. Do NOT touch other branches or merge into `main`.
