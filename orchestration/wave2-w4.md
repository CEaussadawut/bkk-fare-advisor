# Wave 2 Polish — Worker 4 (`somsak`, Opus High): Publication-Grade Share Card, One-Tap LINE Share & OG Asset

## Exclusive Ownership
You may ONLY create/edit files inside:
- `src/share/**`
- `src/components/share/**`
- `public/**`
- `deploy/**`
- `tests/share/**`

**DO NOT edit** `src/contracts/**`, `src/App.tsx`, `package.json`, or any other worker's files.

---

## Wave 2 Polish Goals

### 1. Publication-Grade Canvas Verdict Card (`src/share/cardRenderer.ts`, `src/components/share/index.tsx`)
- In `ShareCardModal`, trigger a clean re-render after `(document as { fonts?: { ready?: Promise<unknown> } }).fonts?.ready` resolves (safely guarded for jsdom/older browsers) so `IBM Plex Sans Thai` / `Noto Sans Thai` renders sharply in the downloaded PNG!
- Elevate `renderVerdictCardCanvas`:
  - Subtle soft card shadows & crisp borders on route pills, winner highlight box, and comparison section.
  - Generous spacing between comparison bars and the right-aligned `X บาท/เดือน` labels in both portrait (`1080×1350`) and landscape (`1200×630`).
  - Clear Thai cashflow strip (`"จ่ายเต็มหน้าประตู → เป๋าตังโอนคืนใน 3 วันทำการ"`) and line color dots next to origin/destination station names.

### 2. One-Tap LINE Share + Text Preview (`src/components/share/index.tsx`, `src/components/share/share.css`)
- Add a clean green **"แชร์เข้า LINE"** button (`<a href="https://social-plugins.line.me/lineit/share?url=..." target="_blank" rel="noreferrer">`) inside `ShareBar` (and/or `ShareCardModal`) using the live encoded share URL.
- Inside `ShareCardModal`, add a neat collapsible/compact preview box showing the exact plain-Thai summary text (`buildShareSummaryText`) with a 1-tap **"คัดลอกข้อความ"** button so users see what they'll paste into LINE/Facebook.

### 3. Static Social Preview Graphic & Deploy Check (`public/og-card.svg`, `deploy/deploy-check.sh`)
- Create a clean, crisp `1200×630` vector SVG social preview graphic at `public/og-card.svg` (Thai title `"เทียบค่ารถไฟฟ้า 17–45 บาท vs 40 บาทตลอดวัน"`, 8-color transit line accent bar, Pao Tang Dec 15 badge).
- Update `deploy/deploy-check.sh` to verify `dist/og-card.svg` exists alongside `index.html`, `manifest.webmanifest`, `_headers`, `_redirects`, and `favicon.svg`.

### 4. Plain Everyday Thai Hygiene & Tests (`tests/share/`)
- Keep 100% everyday Thai with ZERO technical jargon (`T+3`, `G-Wallet`, `EMV`, `BTSC`, `BEM`).
- Add tests in `tests/share/` verifying the `"แชร์เข้า LINE"` link encodes the `?p=` share URL cleanly, `ShareCardModal` shows the Thai summary preview, and `cardRenderer` handles `fonts.ready` / missing context gracefully.

---

## Verification & Commit
```bash
npm run typecheck && npm test && npm run build && bash deploy/deploy-check.sh
```
Commit cleanly to `feat/w4-share-deploy` with a concise message.
