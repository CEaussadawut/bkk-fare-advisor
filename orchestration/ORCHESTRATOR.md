# Orchestrator Playbook — 4-Account Parallel Build (`bkk-fare-advisor`)

## Architecture & Data Flow

```
  ../Trains/datasets/*.csv (READ-ONLY)
           │  scripts/sync_from_trains.py
           ▼
   src/data/network.json  ──▶  src/contracts/types.ts & defaults.ts (FROZEN)
                                      │
        ┌─────────────────────────────┼─────────────────────────────┬──────────────────────────┐
        ▼                             ▼                             ▼                          ▼
  [W1: Fare Engine]           [W2: Interactive Map]         [W3: Planner & Verdict]    [W4: Share & Deploy]
  src/engine/**               src/map/**                    src/state/store.ts         src/share/**
  src/data/fares-2569.json    src/components/map/**         src/i18n/**                src/components/share/**
  src/data/policy-2570.json                                 src/components/planner/**  public/** & deploy/**
                                                            src/components/verdict/**
```

## Wave 1: Launch Your 4 Claude Code Accounts in Parallel

> **Default UX Rule:** Thai (`"th"`) is the default language, and all user-facing copy across all 4 workers must use warm, everyday Thai with **zero technical jargon** (see `CLAUDE.md` → *General-Public Thai UX Rules*).

Open 4 separate terminals (one per Claude account) and run:

### Terminal 1 (Claude Account 1 — Fare & Policy Engine)
```bash
cd /mnt/data/KMITL/AI/project/.worktrees/w1 && claude
```
Paste:
> Read `CLAUDE.md` and `orchestration/worker-1-fare-engine.md` carefully, then implement your full module and unit tests in `tests/engine/`. Run `npm run typecheck && npm test && npm run build` until everything passes, and commit your work to `feat/w1-fare-engine`.

### Terminal 2 (Claude Account 2 — Interactive Map & Station Combobox)
```bash
cd /mnt/data/KMITL/AI/project/.worktrees/w2 && claude
```
Paste:
> Read `CLAUDE.md` and `orchestration/worker-2-interactive-map.md` carefully, then implement your full module and unit tests in `tests/map/`. Run `npm run typecheck && npm test && npm run build` until everything passes, and commit your work to `feat/w2-interactive-map`.

### Terminal 3 (Claude Account 3 — Thai Planner, Verdict Dashboard & Store)
```bash
cd /mnt/data/KMITL/AI/project/.worktrees/w3 && claude
```
Paste:
> Read `CLAUDE.md` and `orchestration/worker-3-planner-verdict.md` carefully, then implement your full module and unit tests in `tests/ui/`. Run `npm run typecheck && npm test && npm run build` until everything passes, and commit your work to `feat/w3-planner-verdict`.

### Terminal 4 (Claude Account 4 — Share Card, URL State & Deploy Config)
```bash
cd /mnt/data/KMITL/AI/project/.worktrees/w4 && claude
```
Paste:
> Read `CLAUDE.md` and `orchestration/worker-4-share-deploy.md` carefully, then implement your full module and unit tests in `tests/share/`. Run `npm run typecheck && npm test && npm run build` until everything passes, and commit your work to `feat/w4-share-deploy`.

---

## Wave 2+: Orchestrator Review, Merge & Auto-Detection Watcher

**Mandatory rule when launching visible interactive CLI windows (`ptyxis`):**
Interactive terminal windows do not notify Antigravity on exit the way `claude -p` does. Always start the zero-polling Linux `inotify` watcher in the background alongside visible windows so Antigravity wakes up the exact second all 4 branches commit with clean worktrees:
```bash
python3 orchestration/watch-wave-commits.py <BASE_SHA> feat/w1-fare-engine feat/w2-interactive-map feat/w3-planner-verdict feat/w4-share-deploy
```

Once all 4 terminals report green and committed:
1. Inspect diffs on `feat/w1-fare-engine`, `feat/w2-interactive-map`, `feat/w3-planner-verdict`, `feat/w4-share-deploy` — verify no frozen files were touched.
2. Merge sequentially into `main`:
   `w1` -> `w2` -> `w3` -> `w4`.
3. Refine `src/App.tsx`, `index.html`, and responsive polish so `PlannerPanel`, `VerdictDashboard`, `AdvisorMap`, `ShareBar`, `PolicyChecklist`, `PolicyFaqDialog`, and `ShareCardModal` work seamlessly together.
4. Run full `npm run typecheck && npm test && npm run build`, start `vite preview`, and run a live browser visual + interactive QA pass (testing all 5 presets, mobile 390px viewport, Thai/EN toggle, FAQ modal, PNG share card, URL deep-link reload).

## Wave 3: Deploy
Use `deploy/cloudflare-pages.md` or `deploy/vercel.json` + `bash deploy/deploy-check.sh` to publish live for Thai commuters.
