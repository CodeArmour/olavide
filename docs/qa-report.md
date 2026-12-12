# Task 13 — Responsive, Accessibility, Failure-State, and Release QA Report

- **Branch:** `codex/task-13-release-qa`
- **Base commit:** `7be1d84` (`Task 12: Complete the repeatable Olavide 12 golden path (#15)`)
- **Date:** 2026-12-12
- **Release status:** Verified release candidate (local MySQL + production build). Production deployment is **not** triggered until explicitly authorized.

---

## 1. Automated Verification Summary

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` (`eslint .`) | Pass (0 errors, 0 warnings) |
| Typecheck | `npm run typecheck` (`tsc --noEmit`) | Pass (0 errors) |
| Production build | `npm run build` (`next build`) | Pass (17/17 static pages, all 19 API routes dynamic `ƒ`) |
| Unit & integration tests | `npm test` (`vitest run`) | Pass — 94 tests across 26 files |
| Browser E2E, responsive, a11y & failure-state suite | `npm run test:e2e` (`playwright test`) | Pass — 17 tests across 4 specs (`golden-path.spec.ts`, `reset-after-demo.spec.ts`, `responsive.spec.ts`, `accessibility.spec.ts`) |

> Note: Vitest excludes the four Playwright browser specs (`vitest.config.ts`), and Playwright runs them serially against the local MySQL test database (`playwright.config.ts` rejects non-localhost `DATABASE_URL` values).

---

## 2. Verified Defects Found and Fixed (RED → GREEN)

1. **`1024px` horizontal overflow on `/ops` (`src/app/globals.css`)**
   - **RED:** `responsive.spec.ts` measured `document.documentElement.scrollWidth = 1102px` against `clientWidth = 1024px` because `.ops-filters` kept a 5-column minimum track width (~797px) beside the 256px desktop sidebar until `900px`, and grid containers lacked `min-width: 0`.
   - **Fix:** Added `min-width: 0` to `.ops-page`, `.ops-workspace`, and `.member-page`, and wrapped `.ops-filters` into 2 columns at `@media (max-width: 1180px)`. Also collapsed `.dibs-opportunity` and page headers at `@media (max-width: 900px)` for `768px` tablet readability.
   - **GREEN:** `scrollWidth <= clientWidth` across all 7 routes at `390px`, `768px`, `1024px`, and `1440px`.

2. **Nested `<main>` landmark on `/` (`src/app/page.tsx`)**
   - **Defect:** `AppShell` renders `<main className="app-content">` while `src/app/page.tsx` also rendered `<main className="landing">`.
   - **Fix:** Changed `src/app/page.tsx` root container to `<section className="landing" aria-labelledby="landing-title">`. Verified `main` count === `1` across all 7 routes.

3. **Mobile navigation drawer keyboard & tab-order defects (`src/components/shell/AppShell.tsx`, `src/app/globals.css`)**
   - **RED:** Closed mobile sidebar links remained reachable in the Tab order (`transform` only, no `visibility: hidden`), `Escape` did not close the drawer, `aria-expanded` / `aria-controls` / `aria-current="page"` were missing, and initial focus into the drawer failed while `visibility` was transitioned. Short viewports could also clip the `Reset demo` button without `overflow-y: auto`.
   - **Fix:** Added `visibility: hidden` when closed on `<= 767px`, removed `visibility` from CSS transition, added `overflow-y: auto`, added `aria-expanded` / `aria-controls` / `aria-current="page"`, added a `Skip to main content` link targeting `#main-content`, moved focus into the drawer on open via `requestAnimationFrame`, and restored focus to `Open navigation` on `Escape` or close.
   - **GREEN:** Verified in `accessibility.spec.ts`.

4. **Modal dialog keyboard, StrictMode, and header styling defects (`PriorityClaimDialog.tsx`, `HouseBlueprint.tsx`, `ReviewDecisionDialog.tsx`, `ReviewQueue.tsx`, `SigningDialog.tsx`, `src/app/globals.css`)**
   - **Defects:**
     - `PriorityClaimDialog` used a non-modal `<div>/<section>` with no `Escape` close, no focus trapping, and no focus return.
     - `ReviewDecisionDialog` called `dialog.current?.showModal()` without cleanup or an `!open` guard (prone to React StrictMode `InvalidStateError`) and did not restore focus on close.
     - `.blueprint-dialog__header` and `.blueprint-dialog__close` lacked CSS definitions, causing close buttons in `PriorityClaimDialog` and `SigningDialog` to stack below headings instead of aligning at top-right.
     - `.ops-action-button` lacked `display: inline-flex; align-items: center; justify-content: center; text-decoration: none;`, leaving `<Link className="ops-action-button">` on `/market` without a 42px touch target.
     - Global `:focus-visible` omitted `input`, `textarea`, and `[tabindex]`.
     - `.notification-badge` had a fixed `13px` width that clipped multi-digit counts (`99+`).
   - **Fix:** Converted `PriorityClaimDialog` to native `<dialog>` with focus return; guarded `showModal()` and added cleanup + focus restoration in `ReviewDecisionDialog` and `SigningDialog`; styled `.blueprint-dialog__header`, `.blueprint-dialog__close`, `.ops-action-button`, `.notification-badge`, and global `:focus-visible`.
   - **GREEN:** Verified zero `pageerror` events, `Escape` dismissal, and focus restoration across all 3 dialogs and `NotificationInbox` in `accessibility.spec.ts`.

5. **Unhandled DB error in `/api/personas` (`src/app/api/personas/route.ts`)**
   - **Defect:** Missing `try/catch` and `export const dynamic = "force-dynamic"` caused an unhandled 500 if MySQL was disconnected.
   - **Fix:** Added `force-dynamic` (also aligned `health/route.ts` and `ops/reviews/route.ts`) and `try/catch` returning HTTP `503` with `{ error, personas: HERO_PERSONAS }`.

---

## 3. Matrix Coverage

### Responsive Viewports (`tests/e2e/responsive.spec.ts`)
- Tested widths: **`390px`**, **`768px`**, **`1024px`**, **`1440px`**.
- Routes verified at every width: `/`, `/ops`, `/member`, `/notice`, `/market`, `/apply`, `/transfers`.
- Verified interactive overlays at `390px`: mobile navigation drawer (`Reset demo` visible inside viewport), expanded Ops `CandidatePanel`, `PriorityClaimDialog`, and `SigningDialog`.

### Keyboard & Accessibility (`tests/e2e/accessibility.spec.ts`)
- Single `<main>` and single `<h1>` per route; active navigation link marked `aria-current="page"`.
- `Skip to main content` link visible on `:focus-visible` and moves focus to `#main-content`.
- Non-empty visible focus outlines on links, buttons, selects, and inputs.
- Mobile drawer removes offscreen links from Tab order when closed and restores focus to `Open navigation` on `Escape`.
- `PriorityClaimDialog`, `SigningDialog`, `ReviewDecisionDialog`, and `NotificationInbox` all support keyboard activation, `Escape` dismissal, and focus restoration.

### Failure & Edge States (`tests/e2e/accessibility.spec.ts` + Vitest)
- **Loading:** Delayed `/api/ops/overview` and `/api/ops/rooms` display `role="status"` loading messages before settling.
- **Empty:** Filtered Ops search (`No rooms match these filters.` + working `Reset filters` button) and clean `/transfers` (`No transfer requests yet.` + `/market` link).
- **Validation:** Client-side constraint validation on `/apply` (invalid email blocks step progression) plus Zod HTTP `400` rejections on `/api/notices` (past date / missing destination city) and `/api/geocode` (invalid city).
- **Disconnected DB:** Simulated `503` on `/api/health`, `/api/ops/overview`, and `/api/ops/rooms` switches topbar status to `Offline mode`, renders `role="alert"` (`Operations data is unavailable.`), and recovers cleanly on `Retry query`.
- **Geocode failure / offline fallback:** Unrecognized address falls back cleanly to `city_hub` (`200` on `/api/geocode`, `201` on `/api/notices`) and surfaces the transparent fallback notice (`Address not located: distances use the city centre.`).
- **409 Conflict:** Rival applicant signs the same room before Emma confirms in `SigningDialog`; Emma receives `409 ROOM_TAKEN` and sees `Room was just claimed` with `Return to room pool →` recovery and zero duplicate leases.

---

## 4. Security, Environment & Dependency Audit

### Environment Configuration
- Added [`.env.example`](../.env.example) documenting `DATABASE_URL`, `GEOCODE_ONLINE`, `GEOCODE_URL`, optional `OPENAI_API_KEY`, and test-only `PLAYWRIGHT_CHANNEL`.
- Verified `.gitignore` ignores `.env` and `.env.*` while tracking `.env.example`. No secrets or real credentials are committed.
- All 11 supplied Cohabs tables remain structurally unchanged; demo mutations use `demo`-prefixed IDs and reset idempotently.

### `npm audit` Findings (Recorded, Non-Blocking)
Running `npm audit` reports **9 vulnerabilities** (2 moderate, 5 high, 2 critical), all requiring breaking major-version upgrades outside this QA task:
- `vitest` / `@vitest/mocker` / `tinypool` (2 moderate, 2 critical — fix requires `vitest@5.1.2`, dev-only test runner, never deployed to production runtime).
- `prisma` CLI / `@prisma/config` / `deepmerge-ts` / `effect` (2 high — fix requires `prisma@7.10.1`, dev/CLI dependency).
- `next` → `postcss` (3 high — fix requires `next@16.5.1`; PostCSS only runs at build time on local static `src/app/globals.css`, not on untrusted user CSS).

No user-controlled runtime attack surface is exposed by these advisories in the hackathon prototype. Major framework upgrades (`next@16`, `prisma@7`, `vitest@5`) are intentionally deferred so stability of the verified golden path is preserved.

---

## 5. Remaining Non-Blocking Limitations

- **Synthetic demo identity & signing:** Persona switching uses client-side selection (no production SSO/OAuth), ID check codes (`SIMULATED-*`) are discarded, and lease signing/calls are simulated against the synthetic dataset.
- **Offline-first geocoding & copy:** Online Nominatim geocoding is opt-in (`GEOCODE_ONLINE="true"`), and match explanations currently use deterministic templates (OpenAI enrichment remains optional/unwired by design).
- **Wide vacancy table on `390px`:** The Ops vacancy table scrolls horizontally inside `.ops-table-wrap` (with zero page-level horizontal overflow), while expanded `CandidatePanel` details render below the table at full mobile width.
- **Hosted deployment pending authorization:** Production environment variables are documented in `.env.example`, and the production build passes cleanly, but deployment to Vercel/hosted MySQL is held until explicitly authorized by the user.

---

## 6. Deployment Readiness Checklist (Run Only After Explicit User Authorization)

1. Provision hosted MySQL 8.4 in the same region as the hosting runtime and load the 11 supplied Cohabs tables plus the 9 additive Cohabs Cascade tables (`prisma db push` or SQL init).
2. Configure environment variables in the hosting provider (never commit secrets):
   - `DATABASE_URL` → hosted MySQL connection string (separate from preview/local DBs).
   - `GEOCODE_ONLINE="false"` (recommended for reliable venue demos; `"true"` optional).
3. Deploy from `main`, verify `GET /api/health` returns `{"app":"ok","database":"connected",...}`, and run `POST /api/demo/reset` once to initialize the baseline before rehearsal.
4. Keep Playwright E2E runs strictly against local MySQL (`playwright.config.ts` enforces localhost-only `DATABASE_URL`).

---

## 7. Manual Acceptance Steps

1. Start the production build locally (`npm run build && npm run start -- -p 3113`) against local MySQL on port `3307`.
2. Inspect desktop (`1440px` / `1024px`) and mobile (`390px`) layouts across `/ops`, `/member`, `/notice`, `/market`, `/apply`, and `/transfers`; confirm no clipped buttons or page-level horizontal scroll.
3. Navigate using keyboard (`Tab`, `Enter`, `Escape`): test `Skip to main content`, mobile drawer open/`Escape`, `PriorityClaimDialog` open/`Escape`, `NotificationInbox` open/`Escape`, and `SigningDialog` completion.
4. Review this QA report and `.env.example`.
5. Authorize production deployment separately if desired, and reply **APPROVED TASK 13** when satisfied.
