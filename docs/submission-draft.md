# Cohabs Cascade — Hackathon Submission Package (`docs/submission-draft.md`)

> **Submission Gate:** Prepared for Task 14 review. Do **not** call the `cohabs-hackathon` `submit_project` MCP tool until the user replies **`APPROVED TASK 14`**, Task 14 merges into `main`, and the user gives **separate explicit confirmation** to submit (plus final deck / live demo URLs).

---

## 1. Ready-to-Submit `submit_project` Payloads

The hackathon portal accepts four `submit_project` entries (`repo`, `description`, `demo`, `deck`):

### A. Repository (`kind: "repo"`)
- **`url`:** `https://github.com/CodeArmour/olavide`
- **`note`:** `Cohabs Cascade (Olavide) — Next.js 15 + Prisma + MySQL 8.4 modular monolith with 9 additive tables, 94 Vitest tests, and 17 Playwright E2E/responsive/a11y tests.`

### B. Project Description (`kind: "description"`, `< 2000` characters)
- **`note`:**
  > Cohabs Cascade turns an isolated resident move-out notice into a connected, two-stage attribution chain across Cohabs's 6 cities and 24 houses — built directly on the supplied 11-table MySQL 8.4 schema using 9 strictly additive tables (zero structural changes to core tables).
  >
  > 1. **Privacy-Safe Priority Watch:** Residents browse floor-by-floor house blueprints and join a FIFO priority queue on occupied rooms without exposing current occupants' private lease end dates.
  > 2. **Notice Exit Interception:** When Ines (Olavide 12, Room #35) gives notice to relocate to Paris, Cascade immediately proposes top-ranked Paris rooms near her workplace (Station F) via deterministic 4-factor scoring (budget, move-in continuity, house vibe/shared interests, and offline-resilient workplace distance) for a 1-Click Express Transfer with deposit carry-over.
  > 3. **Stage 1 House Dibs & Domino Cascade:** Room #35 opens a 48-hour priority window for #1 watcher Chiara (Room #18). Her 1-click upgrade spawns a bounded child cascade on Room #18 (capped at 2 hops) while honoring Ines's published departure date.
  > 4. **Stage 2 Live Market & Dynamic Newcomer Push:** Once promoted to Live Market, Cascade scores active Madrid newcomers and pushes Room #18 to matches >= 65/100 (Emma Dupont, 88/100), who completes a transparent 2-step lease confirmation.
  > 5. **Transactional Locking & Human Guardrails:** Ordered `SELECT ... FOR UPDATE` row locks prevent double booking (`HTTP 409` recovery + competing-offer expiry). Unresolved conduct write-ups and a 180-day switch cooldown block autonomous transfers (`HTTP 202`), routing exceptions to the Ops Human Review Queue without reserving rooms. Includes a `<200ms` idempotent Reset Demo engine (`demo_baseline_patches`).

### C. Deployed Demo (`kind: "demo"`)
- **`url`:** `https://olavide.vercel.app` *(verify final production deployment after explicit user authorization; see `docs/qa-report.md` §6)*
- **`note`:** `Portal-native Cohabs Cascade live workspace (zero-login persona switcher for Cohabs Ops, Ines, Chiara, Emma, and Transfer Guardrail examples + 1-click Reset Demo).`

### D. Pitch Deck (`kind: "deck"`)
- **`url`:** `<TODO: confirm final presentation deck https:// URL with team before submitting>`
- **`note`:** `Olavide 10-minute pitch deck & live demo companion.`

---

## 2. Key Highlights (Jury Rubric Alignment)

- **Business & Member Impact (30%):** In a single live flow, one Madrid departure retains a relocating resident in Paris (`Saint Maur 55, Room #8`, `€930/mo`), upgrades a housemate with zero vacancy gap (`Olavide 12, Room #35`, `€1,300/mo`), places a matched newcomer (`Olavide 12, Room #18`, `€880/mo`), reduces unfilled expiring leases (`95 → 92`), and protects `€3,110/mo` in illustrative monthly rent across the three attributed rooms.
- **Innovation & Creativity (25%):** Connects privacy-safe floor-by-floor blueprints, FIFO Priority Watch, bounded Domino Cascades (`hopCount <= 2`), and thresholded Dynamic Newcomer Pushes (`≥ 65/100`) into one synchronous state machine.
- **Execution & Demonstration (20%):** Backed by **94 Vitest unit/integration tests** across 26 files and **17 Playwright browser tests** across 4 specs (`golden-path`, `reset-after-demo`, `responsive` across `390px`/`768px`/`1024px`/`1440px`, and `accessibility`/failure-states).
- **Feasibility & Scalability (15%):** Zero breaking changes to the 11 supplied Cohabs tables, 9 additive workflow tables, ordered MySQL row locking, deterministic offline matching/geocoding fallbacks (zero external API keys required), and `<200ms` idempotent demo reset.
- **Pitch & Storytelling (10%):** Rehearsed 10-minute narrative (`docs/demo-script.md`) following Ines, Chiara, Emma, and Cohabs Ops with 8 verified production-build screenshots (`docs/screenshots/final/*`).
