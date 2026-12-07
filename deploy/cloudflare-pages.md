# Deploy `bkk-fare-advisor` to Cloudflare Pages

## Option A — Git integration (recommended)
1. Push the repo to GitHub/GitLab.
2. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → connect the repo.
3. Build settings:
   - Framework preset: `Vite` (or None)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variable: `NODE_VERSION=20`
4. Save and deploy. `public/_headers` and `public/_redirects` are copied into `dist/` and applied automatically (SPA fallback, security headers, immutable asset cache).

## Option B — Direct upload with Wrangler
```bash
npm ci
npm run build
bash deploy/deploy-check.sh
npx wrangler pages deploy dist --project-name bkk-fare-advisor
```

## Option C — Quick preview via `cloudflared` tunnel
```bash
npm run build && npm run preview -- --port 4173 &
cloudflared tunnel --url http://localhost:4173
```
Share the printed `https://*.trycloudflare.com` URL (temporary; stops when you close the tunnel).

## After deploy
- Open the site on a phone, tap "สร้างรูปสรุปส่ง LINE / เฟซบุ๊ก" and check the image.
- Open a shared `?p=...` link and confirm the same route and result appear.
- Netlify also works with the same `_headers` / `_redirects`. For Vercel use `deploy/vercel.json`.
