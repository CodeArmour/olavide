# Cohabs Cascade (`Olavide`)

**Cohabs Cascade** turns one resident's departure into a connected chain of community retention and zero-gap room attribution. Built directly on Cohabs's 11-table MySQL 8.4 schema with 9 strictly additive workflow tables, Cascade links **notice exit interception**, **48-hour same-house priority swaps (House Dibs)**, **simultaneous Live Market matching with dynamic newcomer pushes**, and **human-in-the-loop transfer guardrails** inside one portal-native workspace.

---

## What Cohabs Cascade Solves

In the supplied `cohabs-mock-data` snapshot (`2026-12-11`), departures are handled as isolated churn events while switches and newcomer placements rely on manual phone coordination:

- **Imminent vacancy exposure:** **13 empty rooms** and **95 active leases expiring within 90 days** without a signed replacement, against a **24.1-day** average historical room turnaround gap.
- **Missed cross-city & in-city retention:** Residents moving cities or seeking a lower rent leave Cohabs rather than transferring seamlessly across Cohabs's 6 cities and 24 houses.
- **Housemate friction & lead drop-off:** Current housemates have no privacy-safe way to request an upgrade room before it hits the market, and newcomers miss newly freed rooms that match their budget, timing, and house vibe.

### The 2-Stage Attribution Cascade

1. **Pre-Claim ("Priority Watch"):** Active residents browse their house's floor-by-floor blueprint (`/member`) and join a FIFO priority queue on occupied rooms without exposing the current occupant's private lease end date.
2. **Exit Interception (`/notice`):** When a resident gives notice and selects an explicit reason (`too_expensive`, `house_or_roommate_issues`, `moving_city`, or `other`), Cascade immediately proposes up to 3 tailored retention or relocation rooms (with budget, move-in continuity, house atmosphere/shared interests, and optional workplace distance) while opening their current room's cascade.
3. **Stage 1 — House Dibs (48h Same-House Priority):** Number-one priority watchers (or all eligible housemates if unqueued) get a 48-hour window to claim the room via **1-Click Express Transfer** with deposit carry-over. Claiming triggers a **Domino Cascade** on the housemate's vacated room (capped at `hopCount = 2` to prevent infinite chains).
4. **Stage 2 — Simultaneous Live Market & Dynamic Newcomer Push:** Once a room's 48-hour window expires (or Ops clicks **Fast-forward 48h → Open Market**), the room opens simultaneously to existing members (`/market`) and newcomers (`/apply`). Active city newcomers scoring **≥ 65/100** automatically receive a highlighted **`NEWLY FREED`** offer and in-app notification.
5. **Transactional First-to-Sign & Human Guardrails:** Every lease attribution locks the member and target room inside a `ReadCommitted` MySQL transaction (`SELECT ... FOR UPDATE`), preventing double booking and returning a recoverable `409` state to late signers. Autonomous 1-click transfers are automatically gated when a resident has an unresolved conduct write-up or an express switch within the last **180 days (6 months)**, routing exceptions to the Ops **Human Review Queue** (`/transfers`).

---

## Prerequisites

- **Node.js** `20+` (tested on Node `22.24.0`) and **npm** `10+`
- **Docker** with `docker compose` (for the local `cohabs-mock-data` MySQL 8.4.3 instance on `127.0.0.1:3307`)

---

## Clean-Checkout Local Setup

### 1. Start the Local Cohabs Mock MySQL Database

The supplied dataset lives in [`cohabs-mock-data/docker-compose.yml`](./cohabs-mock-data/docker-compose.yml) and binds MySQL 8.4.3 to `127.0.0.1:3307` (plus Adminer at `http://localhost:8089`).

```bash
docker compose -f cohabs-mock-data/docker-compose.yml up -d
```

Wait until the container healthcheck reports `healthy` (initial import loads the 11 supplied Cohabs tables automatically on first boot):

```bash
docker compose -f cohabs-mock-data/docker-compose.yml ps
```

> To wipe the Docker volume and re-import the raw SQL dump from scratch at any time:
> `docker compose -f cohabs-mock-data/docker-compose.yml down -v && docker compose -f cohabs-mock-data/docker-compose.yml up -d`

### 2. Configure Environment Variables

Copy [`.env.example`](./.env.example) to `.env` (using `.env` ensures both Next.js and `npx prisma db push` load `DATABASE_URL` automatically; `.gitignore` ignores `.env` and `.env.*`):

```bash
cp .env.example .env
```

### 3. Install Dependencies, Generate Prisma Client & Push Additive Tables

```bash
npm ci
npx prisma generate
npx prisma db push
```

`npx prisma db push` creates the **9 additive Cascade tables** (`room_priority_claims`, `room_cascades`, `exit_notices`, `applicant_preferences`, `room_proposals`, `member_writeups`, `transfer_requests`, `notifications`, and `demo_baseline_patches`) while leaving all **11 supplied Cohabs tables** structurally untouched.

**Existing installations upgrading from the timestamp-based priority queue:** stop the app and run `npx prisma db execute --schema prisma/schema.prisma --file prisma/upgrades/priority-queue.sql` once before `npx prisma generate` and `npx prisma db push`. This adds the `queueOrder` sequence and its index together (required by MySQL), preserving existing claims in their previous timestamp/ID order. Skip the upgrade script for a clean database or if `queueOrder` already exists. New claims use insertion order even when their timestamps are identical; historical ties cannot be reconstructed more precisely than the old data.

### 4. Run the Application

For local development (`http://localhost:3000`):

```bash
npm run dev
```

Or for a production build verification (`http://localhost:3000`):

```bash
npm run build
npm run start
```

### 5. Seed / Reset the Baseline Demo State

Click **Reset demo** in the bottom-left sidebar (or run `curl -X POST http://localhost:3000/api/demo/reset`) once before starting a walkthrough, and check `http://localhost:3000/api/health` to confirm `{"app":"ok","database":"connected",...}`.

---

## Environment Variables

See [`.env.example`](./.env.example) for the complete template:

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes (falls back in local dev) | `mysql://hackathon:hackathon@127.0.0.1:3307/cohabs_mock` | MySQL 8.4 connection string used by Prisma (`src/lib/env.ts`) and local Playwright suites (`playwright.config.ts`). |
| `GEOCODE_ONLINE` | No | `"false"` | Set to `"true"` to enable live OpenStreetMap Nominatim workplace lookups (serialized at 1 req/sec with 2.5s timeout and LRU caching). When `"false"` or omitted, Cascade resolves workplaces deterministically via curated offline district/city hubs (`src/lib/geocode.ts`) with zero network dependency. |
| `GEOCODE_URL` | No | `https://nominatim.openstreetmap.org/search` | Custom Nominatim-compatible search endpoint when `GEOCODE_ONLINE="true"`. |
| `PLAYWRIGHT_CHANNEL` | No | unset (bundled Chromium) | Optional installed browser channel for `npm run test:e2e` (e.g., `msedge` or `chrome`). |

> **Zero-key offline reliability:** All candidate scoring, score breakdowns, match explanations, and offline workplace distance estimates run deterministically in TypeScript without requiring an OpenAI API key or third-party credentials.

---

## How `Reset Demo` Works

Clicking **Reset demo** in the sidebar (or calling `POST /api/demo/reset`) executes `resetDemo()` (`src/lib/demo-reset.ts`) inside a single Prisma transaction:

1. **Restores Supplied-Table Mutations:** Before any workflow modifies an existing supplied row (such as `rooms.availabilityDate`, `leases.status` / `endType` / `endDate` / `moveoutDate`, `applications.status`, or `members.employment`), `captureBaselinePatch()` records the original field value in `demo_baseline_patches`. On reset, those patches are replayed in reverse chronological order so supplied rows return to their exact snapshot values.
2. **Clears Additive & Demo-Prefixed Records:** Deletes all rows across the 9 additive tables plus any demo-created `leases` (`les_demo_*`), `applications` (`app_demo_*`), and `members` (`usr_demo_*`).
3. **Re-Seeds Hero Demo Context:** Upserts baseline `applicant_preferences` for Ines, Chiara, and Emma (`pref_demo_*`), two unresolved conduct `member_writeups` (`writeup_demo_cleanliness` on `usr_00003` and `writeup_demo_missing_items` on `usr_00006`), and one reset-safe historical room switch (`les_demo_cool`, 30 days ago on `usr_00010`) so both transfer guardrails are immediately demonstrable.
4. **Refreshes Active UI State:** Increments the shell's `demoRevision` key (`AppShell.tsx`), immediately remounting the active workflow view and notification inbox without requiring a manual browser reload.

Reset is **idempotent** — running it twice or from any intermediate demo step produces the exact same baseline state in milliseconds with zero Docker restarts (verified via SHA-256 row-hash checks across all 11 supplied tables in `tests/e2e/reset-after-demo.spec.ts`).

---

## Test & Verification Suite

```bash
# TypeScript static type checking (0 errors)
npm run typecheck

# ESLint checks across Next.js & TypeScript sources (0 errors, 0 warnings)
npm run lint

# Vitest unit, domain engine, and API route-handler integration suites (94 tests across 26 files)
npm test

# Playwright E2E, reset-idempotency, responsive (390/768/1024/1440px), a11y & failure-state suite (17 tests across 4 specs)
npm run test:e2e

# Production Next.js build check (17/17 static pages + 19 dynamic API routes)
npm run build
```

### Important Testing Notes

- **Sequential database access:** Both `npm test` and `npm run test:e2e` execute `resetDemo()` against the local `cohabs_mock` database on `127.0.0.1:3307`. Run one database test command at a time, and never point `DATABASE_URL` at a shared hosted pitch database (`playwright.config.ts` explicitly rejects non-localhost `DATABASE_URL` hosts and spins up its own isolated local server on `127.0.0.1:3212`).
- **Browser installation:** Run `npx playwright install chromium` once if Chromium is not yet installed, or pass `PLAYWRIGHT_CHANNEL=chrome` / `PLAYWRIGHT_CHANNEL=msedge`.
- **Full QA matrix:** See [`docs/qa-report.md`](./docs/qa-report.md) for the complete responsive, keyboard-accessibility, failure-state, and dependency audit report.

---

## Demo Personas

The zero-login **View as** persona switcher in the top utility bar (`src/lib/hero-personas.ts`) provides instant switching across synthetic mock-data personas:

### Golden Path Personas (Olavide 12, Madrid — `hse_022`)

| Persona Label | Picker ID | Role / Workspace | Member ID | Starting Context | Demo Role |
|---|---|---|---|---|---|
| **Cohabs Ops** | `ops` | Operations (`/ops`, `/transfers`) | — | Portfolio-wide (6 cities, 24 houses) | Inspect vacancy KPIs, tiered room candidates, fast-forward Stage 1 → Stage 2, and decide human reviews |
| **Ines García** | `ines` | Existing Member (`/notice`, `/member`) | `usr_01598` | Olavide 12 · Room #35 (`rom_0490`, €1,300/mo) | Submit move-out notice (`2027-01-10`, Moving to Paris), review relocation matches, and 1-click transfer into Paris |
| **Chiara Dubois** | `chiara` | Existing Member (`/member`, `/house-dibs`) | `usr_01553` | Olavide 12 · Room #18 (`rom_0473`, €880/mo) | Pre-claim Room #35 (#1 in Priority Watch), claim Room #35 via Stage 1 House Dibs, triggering Room #18's domino cascade & 6-month cooldown |
| **Emma Dupont** | `emma` | Newcomer (`/apply`) | `usr_02196` | Madrid applicant (`app_02196`, warm/creative preferences) | Receive dynamic Stage 2 push + notification when Room #18 enters Live Market, inspect `88/100` score breakdown, and complete 2-step lease signing |

### Transfer Guardrail Personas (Brussels — `hse_001`)

| Persona Label | Picker ID | Underlying Member | Guardrail Triggered | Starting Room | Expected Behavior |
|---|---|---|---|---|---|
| **Conduct example 01** | `review-cleanliness` | `usr_00003` (*Leon Wagner*) | Unresolved warning write-up (`cleanliness`) | `rom_0001` (`hse_001`) | Autonomous 1-click transfer blocked (`HTTP 202`); routes **Request Human Review** (`pending_review`) to Ops queue |
| **Conduct example 02** | `review-house-rules` | `usr_00006` | Unresolved serious write-up (`house_rules`) | `rom_0002` (`hse_001`) | Autonomous 1-click transfer blocked (`HTTP 202`); surfaces serious incident context in Ops review queue |
| **Cooldown example** | `review-cooldown` | `usr_00010` (*Mia Haddad*) | Prior room switch 30 days ago (`< 180d`) | `rom_0003` (`hse_001`) | Autonomous 1-click transfer locked (`HTTP 202`); prompts **Book 15-min Switch Call** (`call_scheduled`) for Ops review |

---

## Documentation Map

- [**Architecture & Domain Engines (`docs/architecture.md`)**](./docs/architecture.md) — Modular monolith design, 11 supplied vs. 9 additive MySQL tables, concurrency locking, guardrails, offline fallbacks, and Mermaid system/cascade diagrams.
- [**10-Minute Live Demo Script (`docs/demo-script.md`)**](./docs/demo-script.md) — Rehearsed pitch timeline, exact clicks and inputs for the Olavide 12 golden path (`€3,110/mo` rent-protected KPI payoff), optional guardrail beat, recovery playbook, and verified release screenshots (`docs/screenshots/final/*`).
- [**Release QA Report (`docs/qa-report.md`)**](./docs/qa-report.md) — Responsive (`390px`–`1440px`), accessibility, failure-state, security/audit, and build verification report.
- [**Submission Package Draft (`docs/submission-draft.md`)**](./docs/submission-draft.md) — Ready-to-confirm hackathon submission metadata, concise pitch copy, and rubric highlights.
- [**Product Specification (`SPECS.md`)**](./SPECS.md) — Product contract, scoring weights, database design, and rubric alignment.
- [**System Design (`SYSTEM_DESIGN.md`)**](./SYSTEM_DESIGN.md) & [**Portal Design System (`DESIGN.md`)**](./DESIGN.md) — Architectural boundaries and Cohabs Hackathon portal visual tokens (`#FEFF77`, square geometry, Satoshi + Geist Mono).
- [**Team User Journey Guide (`USER_JOURNEY.md`)**](./USER_JOURNEY.md) — Presenter notes, Q&A guidance, and honest prototype scope boundaries.
