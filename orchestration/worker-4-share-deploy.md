# Worker 4 Brief — Shareable Verdict Card, URL State & Public Deploy Kit

## Exclusive Ownership
You may ONLY create/edit files inside:
- `src/share/**`
- `src/components/share/**`
- `public/**`
- `deploy/**`
- `tests/share/**`

Do NOT edit `src/contracts/**`, `src/data/network.json`, `src/App.tsx`, `package.json`, or any other worker's directories.

---

## What You Must Build

### 1. Lossless URL State Serializer (`src/share/urlState.ts`)
- Export `encodeProfileToParam(profile: CommuterProfile, locale: Locale = "th"): string` and `decodeProfileFromParam(param: string | null): { profile: CommuterProfile; locale: Locale } | null`.
- Encode `SharePayloadV1` (`{ v: 1, locale, profile }`) into compact URL-safe base64 (`base64url` with UTF-8 `TextEncoder`/`TextDecoder` so Thai trip labels round-trip cleanly!).
- Validate strictly on decode:
  - Must match `v === 1`, valid `locale`, valid `passengerType`, valid `cardType`, non-empty `trips` array where each trip has valid `originId`, `destinationId`, boolean `roundTrip`, clamped `daysPerWeek` (`1..7`).
  - Never throw on corrupted/malformed/truncated `?p=` strings — return `null` safely.
- Also export `buildShareUrl(profile: CommuterProfile, locale: Locale, baseHref?: string): string` so users get a full clickable share URL (`?p=...`).

### 2. LINE / Social Text Summary Formatter (`src/share/shareText.ts`)
- Export `buildShareSummaryText(profile: CommuterProfile, verdict: RecommendationVerdict, network: NetworkData, locale: Locale): string`.
- Default to friendly everyday Thai (`locale = "th"`) with zero technical jargon:
  - Header: `"🚇 ผลเทียบสิทธิรถไฟฟ้า 2570 (เป๋าตัง)"`
  - Commute route(s): Thai station names only (no cluttering codes), round-trip & days/week.
  - Verdict: recommended scheme + monthly & yearly savings vs normal fare and vs runner-up.
  - Cashflow note: `"แตะจ่ายด้วยบัตรก่อน แล้วเป๋าตังโอนส่วนต่างคืนใน 3 วันทำการ"` (never write `"T+3"` or `"G-Wallet"`).
  - Reminder: `"ลงทะเบียนเป๋าตังเริ่ม 15 ธ.ค. 2569 (เปลี่ยนสิทธิได้ 1 ครั้ง/ปี)"`.

### 3. Zero-Dependency Canvas Summary Card Generator (`src/share/cardRenderer.ts`)
- Export `renderVerdictCardCanvas(canvas: HTMLCanvasElement, opts: { profile: CommuterProfile; verdict: RecommendationVerdict; network: NetworkData; locale: Locale; format: "portrait" | "landscape" }): void` and `cardToBlob(canvas: HTMLCanvasElement): Promise<Blob | null>`.
- Two crisp social formats:
  - `"portrait"`: `1080 × 1350` (ideal for LINE, Instagram Stories/Feed, Facebook mobile).
  - `"landscape"`: `1200 × 630` (ideal for Facebook/X link card & presentation).
- Design cleanly using HTML5 Canvas 2D API (no external dependencies!):
  - Clean daylight gradient header (`#0F766E` teal to `#115E59`) with Thai title `"เทียบสิทธิรถไฟฟ้า 2570 · เป๋าตัง"`.
  - Route summary pills showing Thai station names and participating line color dots from `network`.
  - Big Verdict Callout Box highlighting the winning scheme (`17–45 บาท 8 สาย` in royal blue or `40 บาทตลอดวัน ม่วง/แดง` in purple or `อัตราปกติ`) + bold savings number (`ประหยัดปีละ X บาท`).
  - Visual 3-row cost comparison bars (`17–45 บาท` vs `40 บาท/วัน` vs `ราคาปกติ`) with exact THB/month values.
  - Plain-Thai cashback note (`"โอนคืนเป๋าตังใน 3 วันทำการ"`) & card readiness badge (`"ใช้บัตรแตะจ่าย"`).
  - Footer with registration date (`15 ธ.ค. 2569`) and disclaimer.
- Handle JSDOM / headless test environments gracefully if `canvas.getContext("2d")` returns `null`.

### 4. Share UI Components (`src/components/share/`)
Export `ShareBar` and `ShareCardModal` from `src/components/share/index.tsx` (with CSS in `src/components/share/share.css`):
- **`ShareBar`** (`ShareBarProps`) — keep it super clean and approachable for general people:
  - **สร้างรูปสรุปส่ง LINE / เฟซบุ๊ก** (primary button): calls `onOpenCardModal()`.
  - **คัดลอกลิงก์** (secondary button): copies `buildShareUrl(...)` to clipboard and shows accessible `aria-live="polite"` confirmation toast (`"คัดลอกลิงก์แล้ว"`).
  - **คัดลอกข้อความสรุป** (subtle button): copies `buildShareSummaryText(...)` to clipboard.
  - If `navigator.share` is available, show a **แชร์ด่วน** button as well.
- **`ShareCardModal`** (`ShareModalProps`):
  - Native `<dialog>` (`showModal()` when `open === true`, Esc & backdrop light-dismiss + visible Close button, `overscroll-behavior: contain`, NO `role="dialog"` or `aria-modal`).
  - Toggle between **รูปแนวตั้ง (ส่ง LINE / IG)** and **รูปแนวนอน (ส่ง Facebook / X)**.
  - Live `<canvas>` preview scaled responsively via CSS `aspect-ratio` and `max-width: 100%`.
  - **บันทึกรูปภาพ** button + **ส่งรูปให้เพื่อน** via `navigator.share({ files })` when supported by browser.

### 5. Public PWA Assets & Deploy Kit (`public/` & `deploy/`)
- `public/favicon.svg` & `public/icon-192.svg` & `public/icon-512.svg`: clean, crisp vector Bangkok transit + THB badge icons.
- `public/manifest.webmanifest`: Thai name, short_name, `theme_color: "#0F766E"`, `background_color: "#F8FAFC"`, `display: "standalone"`, icons.
- `public/_headers`: security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`) + immutable cache for `/assets/*` (Cloudflare Pages / Netlify compatible).
- `public/_redirects`: `/* /index.html 200` SPA fallback.
- `deploy/vercel.json`: clean static SPA rewrites & asset cache headers.
- `deploy/cloudflare-pages.md`: step-by-step instructions to deploy `bkk-fare-advisor` to Cloudflare Pages (`npm run build`, output `dist/`) or preview via `cloudflared` tunnel.
- `deploy/deploy-check.sh`: executable bash script verifying `dist/index.html`, `dist/manifest.webmanifest`, `dist/_headers`, `dist/_redirects`, `dist/favicon.svg`, and checking bundle size sanity.

---

## Required Tests (`tests/share/`)
1. `urlState` round-trip tests: Thai trip labels + multi-trip profiles + `locale` encode and decode identically; malformed/empty/corrupt `?p=` inputs return `null` without throwing.
2. `shareText` tests: Thai & English outputs include station names, recommended scheme name, savings figures, and Dec 15 Pao Tang date.
3. `ShareBar` & `ShareCardModal` tests: Copy Link & Copy Summary buttons invoke clipboard API and announce status; ShareCardModal opens `<dialog>`, switches format, and closes cleanly.

---

## Copy-Paste Kickoff Prompt for Claude Account 4
```text
cd /mnt/data/KMITL/AI/project/.worktrees/w4 && claude
```
> Read `CLAUDE.md` and `orchestration/worker-4-share-deploy.md` carefully. Implement lossless URL state (`src/share/urlState.ts`), LINE/social summary text (`src/share/shareText.ts`), Canvas verdict card renderer (`src/share/cardRenderer.ts`), `ShareBar` & `ShareCardModal` (`src/components/share/`), PWA/Cloudflare assets (`public/`), and deploy kit (`deploy/`), matching `src/contracts/types.ts`. Write tests in `tests/share/`. Do not modify any frozen files outside your ownership. Run `npm run typecheck && npm test && npm run build` until all pass, then commit to `feat/w4-share-deploy`.
