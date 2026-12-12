# Cohabs Cascade — Product & Technical Specification (`SPECS.md`)

> **Team:** Olavide · **Hackathon:** Cohabs Hackathon (Brussels, 11–12 Dec 2026)  
> **Code Freeze:** Saturday 12 Dec 2026, 12:00 CET  
> **Stack:** Next.js (App Router, TypeScript) · Tailwind CSS · MySQL 8.4 · Prisma ORM · Zod · Optional OpenAI API (`OPENAI_API_KEY`)

---

## 1. Executive Summary & Problem Statement

**Cohabs Cascade** is an automated, two-stage room attribution and AI matchmaking platform that unifies **same-house priority swaps**, **self-serve cross-house/cross-city retention**, **AI-matched newcomer onboarding**, and **employee vacancy command** on top of Cohabs's live MySQL schema.

### Locked Implementation Decisions

- **Visual source of truth:** [`DESIGN.md`](./DESIGN.md) overrides older palette, typography, radius, spacing, and component suggestions in this specification. The application uses the verified Cohabs Hackathon portal language: `#FEFF77` yellow, square edges, flat bordered panels, Satoshi-style body text, and Geist Mono-style operational text.
- **Database scope:** The 11 supplied Cohabs tables remain structurally unchanged. Cascade adds **9 tables**: the 8 workflow tables plus `demo_baseline_patches`, which makes Reset Demo recoverable.
- **Demo access:** The hackathon prototype has no real authentication. A zero-login persona switcher selects only synthetic mock-data personas; production authentication is explicitly outside the MVP.
- **Golden path personas:** The primary demo is fixed to Cohabs Ops, Ines García, Chiara Dubois, and Emma Dupont in the Olavide 12 notice → House Dibs → domino cascade → newcomer signing story.

### Real Pain Points Proven by `cohabs-mock-data` (Snapshot Date: `2026-12-11`)
| Metric in Mock Data | Business & Member Impact |
|---|---|
| **108 active leases** expire within 90 days — **95 have no signed replacement** | High imminent vacancy risk across all 6 cities |
| **292 historical room turnarounds** sat empty for **>30 days** (median 16d, max 59d) | Direct recurring rent loss from slow attribution |
| **392 residents moved out** to another city/country; **195 left over price**; **0 members** ever signed a 2nd lease | Untapped cross-city & in-city retention across 6 international hubs |
| **1,922 open/nurture leads**; **297 lost** to *"Room not available on time"*; **309** to *"No answer after the call"* | Manual phone calls and spreadsheet lookups create latency and drop-off |
| **Current switch flow requires calling Cohabs** and waiting for manual room availability checks | Poor member experience & high employee operational workload |

### Scoring Rubric Alignment
- **Business Value (15%):** Cuts vacancy gaps (0-day domino swaps + automated Stage 2 matching), reduces manual employee screening/lookup calls, and retains relocating or price-sensitive residents in the Cohabs ecosystem.
- **Member Experience (15%):** Loyal housemates get first dibs (including pre-claiming favorite rooms), self-serve browsing of upcoming rooms across all 24 houses/6 cities, empathetic exit alternatives, and **⚡ 1-Click Express Transfers**; newcomers get instant vibe-matched rooms without waiting on calls.
- **Innovation & Creativity (25%):** **2-Stage Attribution Cascade** (FIFO Pre-Claim & 48h House Dibs → Domino Swap → Simultaneous Live Market where 1-Click Express Transfer competes live against Newcomer Signup) + **Interactive Floor-by-Floor House Blueprint** + **Workplace-Proximity Hybrid AI Matchmaking**.
- **Execution & Feasibility (35%):** Runs live on the exact Cohabs MySQL 8.4 database (`127.0.0.1:3307`) with strictly **additive** Prisma tables (zero breaking changes to existing tables), Zod input validation, and transactional first-to-sign locking.
- **Votes & Pitch (30% Votes + 10% Pitch):** Memorable, unbroken live demo starring **Olavide 12** (*1 notice triggers a housemate priority upgrade, a cross-city retention match, a dynamic newcomer push, and €0 vacancy*).

---

## 2. Core Product Mechanics: The 2-Stage Attribution Cascade

Every empty or soon-to-be-empty room flows through a clean, deterministic two-stage lifecycle:

```
              Resident submits Notice (or room opens up)
                                  │
           ┌──────────────────────┴──────────────────────┐
           ▼                                             ▼
 [EXIT INTERCEPTION]                         [STAGE 1: HOUSE DIBS (48h)]
 Explicit reason selected:                   • Check FIFO Pre-Claim queue first
 • Too expensive → AI proposes               • If pre-claimed: notify #1 watcher
   cheaper rooms in SAME city                • Else: notify ALL current housemates
 • House/roommate issues → AI proposes       • Claimed in 1 click?
   rooms in OTHER houses (same city)           → Instant internal swap!
 • Moving to another city → AI proposes        → Claimer's OLD room enters cascade
   rooms in DESTINATION city (+workplace)        (max 2 hops before Stage 2)
 • Other → complete notice cleanly                       │
                                                         ▼ (unclaimed after 48h,
                                                            or hopCount >= 2,
                                                            or demo "Fast-Forward")
                                             [STAGE 2: LIVE MARKET — FIRST TO SIGN WINS]
                                             Simultaneously open to BOTH:
                                             ┌──────────────────────┬──────────────────────┐
                                             │   Existing Members   │      Newcomers       │
                                             │ • In-app browser     │ • Vibe & prefs form  │
                                             │ • Exit AI matches    │ • Dynamic AI push    │
                                             │ • ⚡ 1-Click Express │   when new rooms hit │
                                             │   Transfer (reuses   │   Stage 2 (>=65%)    │
                                             │   KYC/profile/dep.)  │ • 2-step Sign-Up &   │
                                             │                      │   Lease Confirmation │
                                             └──────────────────────┴──────────────────────┘
                                             Prisma DB transaction guarantees only ONE
                                             signer wins; competing offers auto-expire.
```

### Stage 1 Rules — Same-House Priority ("House Dibs")
1. **Pre-Claim in Advance ("Priority Watch"):**
   - Any active resident can view their house's **Floor-by-Floor Blueprint** and click **Join Priority List** on any *occupied* room they covet (e.g., a balcony or private-bath room).
   - **Privacy-safe:** Occupied rooms do *not* reveal the current occupant's lease end date until notice is formally given; the resident simply sees `"You are #1 in the priority queue if this room opens"`.
2. **Notice Trigger & 48h Window:**
   - When a resident submits notice (during the standard notice / *préavis* window), a `room_cascades` record is created with `stage = 'house_dibs'`, `dibsExpiresAt = now + 48h`, and `hopCount = 0`.
   - If one or more housemates pre-claimed the room, `#1` in FIFO order receives a high-priority `house_dibs_priority` notification. If none pre-claimed it, all other active housemates receive a `house_dibs_open` notification.
   - **Demo helper:** A `"Fast-forward 48h → Open Market"` button (in Ops & cascade banner) immediately promotes any Stage 1 room to Stage 2 so the automatic transition can be demonstrated live.
3. **Domino Swap (Max 2 Hops):**
   - When a housemate clicks **Claim Room (1-Click Swap)** during Stage 1:
     - Inside a Prisma transaction: the room's cascade becomes `attributed`; a new `signed` lease is created for the housemate starting on `availableFrom`; their current active lease is updated with `endType = 'switchRoom'` and `endDate = availableFrom`.
     - Their *old* room automatically spawns a new `room_cascades` entry with `hopCount = parent.hopCount + 1`.
     - If `hopCount < 2`, the old room enters Stage 1 House Dibs; once `hopCount >= 2` (or if unclaimed), it enters **Stage 2 Live Market** directly (preventing infinite chains).

### Exit Interception Rules (Explicit Reason Only — No Ticket Scanning)
When an active resident submits **Give Notice**, they choose a reason:
- **`too_expensive`:** Triggers AI Matchmaking for available/upcoming rooms in the **same city** priced **strictly lower** than their current `lease.rentAmount` (top 3 matches pushed immediately).
- **`house_or_roommate_issues`:** Triggers AI Matchmaking for available/upcoming rooms in **other houses in the same city** (excluding current `houseId`, prioritizing preferred vibe/budget — top 3 matches pushed immediately).
- **`moving_city`:** Resident selects **Destination City** (from the other 5 Cohabs cities) + optional **Workplace Address** → triggers AI Matchmaking for top 3 rooms in the destination city.
- **`other`:** Completes notice cleanly without retention offers; room still enters Stage 1 → Stage 2.

### Stage 2 Rules — Simultaneous Live Market (First-to-Sign Wins)
- **No artificial internal lockout:** Once a room enters `live_market`, both **Existing Members** (browsing in-app or reviewing exit-interception matches) and **Newcomers** (via their AI-matched room pool) see the room simultaneously.
- **Dynamic Newcomer Push:** The moment a room enters `live_market`, the backend runs the Matchmaker against all active newcomers (`applicant_preferences` / recent open `applications` in that city). Every newcomer scoring **≥ 65%** automatically receives a `room_proposals` record (`source = 'dynamic_push'`, `isNewPush = true`) and a `dynamic_room_push` notification!
- **Full Contrast Signing Flow & Express Transfer Guardrails:**
  - **Existing Member → ⚡ 1-Click Express Transfer (when eligible):** Reuses existing `members` profile, verified identity, and deposit carry-over → single confirmation click creates a `signed` lease immediately.
  - **Guardrail 1 — Write-Up History Requires Human Review:** Before granting 1-click execution (for both Stage 1 swaps and Stage 2 transfers), the backend checks `member_writeups` (e.g., housemate reports for stealing items, failing to keep common areas clean, or house-rule violations). Any member with an unresolved/active write-up is **blocked from autonomous 1-click transfer** and instead submits a **Human Review Request** (`transfer_requests` with `reviewReason = 'writeup_history'`) that surfaces in the Cohabs Ops queue with full write-up context for manual Approve/Reject.
  - **Guardrail 2 — 6-Month Express Transfer Cooldown:** Each member is allowed **at most 1 autonomous ⚡ 1-Click Express Transfer every 6 months** (computed from prior switches/transfers within the last 180 days). If they request an additional switch within 6 months, 1-click is locked and the UI prompts them to **Contact Cohabs & Book a ~15-min Phone Interview** (`transfer_requests` with `reviewReason = 'six_month_cooldown'`), which routes to the Ops Dashboard for employee interview & approval.
  - **Newcomer → 2-Step Sign-Up & Confirmation:**
    - *Step 1:* Confirm contact info, employment status & ID check simulation (Zod-validated).
    - *Step 2:* Review monthly rent, charges, deposit & move-in date → click **Sign Lease**.
- **First-to-Sign Concurrency Guarantee:** Both eligible 1-click transfers, approved human-review transfers, and newcomer sign-ups execute inside `prisma.$transaction`: verify no `signed` lease exists for that `roomId` and `cascade.stage !== 'attributed'` → create `signed` lease, mark cascade `attributed`, update `application.status = 'won'` (if newcomer), and mark all other pending `room_proposals` for that room `expired_taken` (+ notify displaced candidates!).

---

## 3. Hybrid AI Matchmaking & Workplace Proximity Engine

### 3.1 Deterministic Weighted Scoring (`0–100`, `<50ms` in TypeScript)
Every candidate-room pair is scored transparently across **4 weighted factors** (plus compact House Vibe & Club context displayed on every match card):

| Dimension | Default Weight | Weight (No Workplace Given) | Scoring Logic |
|---|---:|---:|---|
| **Budget Fit** | **30%** | **38%** | `100` if `rent` is within `[budgetMin, budgetMax]` (or below current rent on `too_expensive` exit); smoothly decays `-10 pts` per `€50` above `budgetMax`; slight bonus for value below `budgetMax`. |
| **Move-in Date Continuity** | **25%** | **31%** | `gapDays = abs(candidate.moveinDate - room.availableFrom)`: `<=7d` → `100`, `8–21d` → `78`, `22–45d` → `48`, `>45d` → `18`. Directly rewards eliminating Cohabs vacancy periods. |
| **House Vibe & Shared Interests** | **25%** | **31%** | **50%** atmosphere match (`desiredAtmosphere === house.atmosphere` → `100`, compatible vibe → `60`, mismatch → `25`) + **50%** shared interest overlap between candidate's `interests` and current active residents' interests in that house (plus a bonus if matching `clubs` exist in that city!). |
| **Workplace Proximity** | **20%** | *0% (redistributed)* | Haversine distance (`km`) from geocoded workplace `(lat, lng)` to the house's real `(lat, lng)`: `<=2 km` → `100`, `2–5 km` → `82`, `5–10 km` → `55`, `>10 km` → `22`. |

> **Transparency:** Every match returns `{ totalScore, breakdown: { budget, dates, vibe, proximity }, distanceKm, sharedInterests[], matchingClubs[], houseAtmosphere, aiReason }`.

### 3.2 Workplace Geocoding (Zero-Key OpenStreetMap Nominatim + Offline Fallback)
- **Endpoint:** `POST /api/geocode` (Zod-validated `{ address, cityId }`).
- Calls OpenStreetMap Nominatim (`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=<address>, <cityName>`) with a proper `User-Agent` header and an in-memory/DB cache so repeat queries are instant.
- **Graceful Fallback:** If Nominatim is unreachable or returns no match (e.g., poor venue Wi-Fi), falls back to a curated dictionary of city district/hub coordinates (e.g., *Gran Vía / AZCA / Chamberí* in Madrid, *EU Quarter / Louise / Midi* in Brussels, *La Défense / Station F / République* in Paris, *Canary Wharf / Soho* in London, *Midtown / SoHo* in NY, *Porta Nuova / Bocconi* in Milan) so proximity scoring never fails.
- **24 Static Real House Coordinates:** Stored in `src/lib/house-coordinates.ts` mapping all 24 real `houses.id` (`hse_001`–`hse_024`) to their real street/district `(lat, lng)`.

### 3.3 Optional OpenAI Layer (`OPENAI_API_KEY`)
- **Feature 1 — Free-Text Preference / Exit Parsing:** When a newcomer writes free-text notes (e.g., *"Looking for a social creative house near Gran Vía where people cook together"*), OpenAI (`gpt-4o-mini`, 2.5s timeout) extracts structured `{ desiredAtmosphere, extractedInterests[], quietPreference }` to enrich the deterministic scorer.
- **Feature 2 — Personalized Match Rationale:** Generates a natural 1–2 sentence *"Why this room fits you"* blurb referencing shared resident interests, commute distance, house atmosphere, and city clubs.
- **Automatic Smart-Template Fallback:** If `OPENAI_API_KEY` is unset, rate-limited, or exceeds 2.5s, deterministic keyword extraction + rich dynamic templates run instantaneously with zero errors.

---

## 4. Database & Prisma Architecture

- **Database Connection:** `mysql://hackathon:hackathon@127.0.0.1:3307/cohabs_mock` (Docker container `cohabs-mock-data-mysql-1`, already running and healthy; Adminer at `http://localhost:8089`).
- **Rule:** Keep all **11 existing Cohabs tables** (`cities`, `houses`, `rooms`, `members`, `leases`, `applications`, `tickets`, `clubs`, `club_members`, `events`, `event_attendees`) structurally untouched (introspected via `prisma db pull` or mapped 1:1 in `prisma/schema.prisma`).
- **Real Mutations on Existing Tables:**
  - Creating a new `signed` lease in `leases` (IDs prefixed `les_demo_...` so Reset Demo cleans them cleanly!).
  - Updating `rooms.availabilityDate` when a notice is given or a room is attributed.
  - Creating/updating newcomer `members` (`usr_demo_...`) & `applications` (`app_demo_...`).

### 9 Additive Tables (Created via Prisma `db push` / SQL)

| Table | Purpose | Key Columns |
|---|---|---|
| `room_priority_claims` | Stage 1 pre-claims / FIFO watchlist | `id`, `roomId`, `houseId`, `memberId`, `status` (`watching` \| `notified` \| `claimed` \| `expired` \| `cancelled`), `notifiedAt`, `expiresAt`, `createdAt` |
| `room_cascades` | Active attribution pipeline state per room | `id`, `roomId`, `houseId`, `sourceLeaseId`, `parentCascadeId`, `stage` (`house_dibs` \| `live_market` \| `attributed`), `hopCount` (default `0`, max `2`), `dibsExpiresAt`, `availableFrom`, `attributedToMemberId`, `newLeaseId`, `createdAt`, `updatedAt` |
| `exit_notices` | Explicit move-out notices & interception state | `id`, `leaseId`, `memberId`, `roomId`, `houseId`, `reason` (`too_expensive` \| `house_or_roommate_issues` \| `moving_city` \| `other`), `targetCityId`, `workplaceAddress`, `workplaceLat`, `workplaceLng`, `notes`, `moveoutDate`, `status` (`submitted` \| `retained_switch` \| `retained_transfer` \| `completed`), `createdAt` |
| `applicant_preferences` | Extended newcomer vibe & workplace preferences | `id`, `memberId`, `applicationId`, `cityId`, `desiredAtmosphere`, `interests`, `workplaceAddress`, `workplaceLat`, `workplaceLng`, `freeTextVibe`, `preferredBathroom`, `wantsBalcony`, `createdAt`, `updatedAt` |
| `room_proposals` | AI-matched / pushed offers for newcomers & switchers | `id`, `roomId`, `memberId`, `applicationId`, `cascadeId`, `source` (`newcomer_form` \| `dynamic_push` \| `exit_retention` \| `employee_manual`), `matchScore`, `scoreBreakdown` (JSON), `distanceKm`, `aiReason`, `status` (`proposed` \| `viewed` \| `accepted` \| `signed` \| `expired_taken`), `isNewPush`, `createdAt` |
| `member_writeups` | Housemate incident / conduct history gating 1-click transfers | `id`, `memberId`, `houseId`, `category` (`theft` \| `cleanliness` \| `noise` \| `house_rules` \| `other`), `severity` (`warning` \| `serious`), `summary`, `reportedAt`, `resolved` |
| `transfer_requests` | Gated transfer requests requiring human review or 15-min interview | `id`, `memberId`, `fromRoomId`, `fromLeaseId`, `toRoomId`, `cascadeId`, `reviewReason` (`writeup_history` \| `six_month_cooldown`), `status` (`pending_review` \| `call_scheduled` \| `approved` \| `rejected`), `preferredCallSlot`, `reviewNotes`, `createdAt`, `updatedAt` |
| `notifications` | In-app notifications per persona | `id`, `memberId`, `type` (`house_dibs_priority` \| `house_dibs_open` \| `exit_match` \| `dynamic_room_push` \| `transfer_confirmed` \| `review_required` \| `room_taken`), `title`, `body`, `roomId`, `cascadeId`, `read`, `createdAt` |
| `demo_baseline_patches` | Original supplied-row values required for an idempotent demo reset | `id`, `tableName`, `recordId`, `field`, `originalValue`, `createdAt` |

### 1-Click Reset Demo (`POST /api/demo/reset`)
- Deletes all rows in the additive tables + any `les_demo_*`, `app_demo_*`, `usr_demo_*` records.
- Restores modified baseline fields on existing leases/rooms from a tiny `demo_baseline_patches` table (which records `{ tableName, recordId, field, originalValue }` before mutating any pre-existing row!).
- Re-seeds baseline demo records: Emma Dupont's `applicant_preferences` in Madrid (for immediate dynamic pushes) + 2 realistic `member_writeups` examples (e.g., common-area cleanliness / missing-items reports on sample residents so the Ops Human Review guardrail is immediately demonstrable). Runs in `<200ms` with zero Docker restarts!

---

## 5. API Routes & Zod Validation Contracts

All `POST`/`PATCH` routes validate payloads with **Zod** (`src/lib/validation.ts`) and return typed JSON errors (`400` on validation failure, `409` on first-to-sign conflict).

### Ops & Portfolio APIs
- `GET /api/ops/overview` — Portfolio KPIs (empty rooms, expiring ≤90d without replacement, active cascades by stage, estimated monthly €/$ vacancy saved from demo attributions, average historical turnaround gap).
- `GET /api/ops/rooms?cityId=&houseId=&stage=&search=` — Filterable list of all empty & soon-to-be-empty rooms (plus active cascades) with current occupant, `availableFrom`, stage, countdown, and top candidate count.
- `GET /api/ops/rooms/[roomId]/candidates` — Ranked matching candidates for the room dropdown:
  - Tier 1: Same-House Priority Claims (`watching` / `notified`)
  - Tier 2: Internal Existing Members (exit-retention / transfer matches, tagged `⚡ 1-Click Eligible`)
  - Tier 3: AI-Matched Newcomers (from `applications` + `applicant_preferences` with live status: `pending`, `call`, `sent`, `booked`, `proposed`)
- `GET /api/houses/[houseId]/blueprint` — Full floor-by-floor room grid for any of the 24 houses (`floor`, `number`, `surface`, `category`, `rent`, `bathroom`, `hasBalcony`, status, active cascade, priority claim count) + **House Chemistry DNA** (atmosphere, top resident interests, nationality count, ambassador count, city clubs).
- `POST /api/ops/cascades/[cascadeId]/fast-forward` — Fast-forwards a `house_dibs` cascade to `live_market` and triggers **Dynamic Newcomer Push**.
- `POST /api/ops/proposals` — Employee manually pushes a room proposal to a selected candidate from the dropdown (`Zod: { roomId, memberId, applicationId? }`).
- `GET /api/ops/reviews` — Lists pending `transfer_requests` flagged for **Human Review (Write-Up History)** or **15-min Phone Interview (6-Month Cooldown)** along with full `member_writeups` and recent transfer timestamps.
- `POST /api/ops/reviews/[requestId]/decision` — Employee approves or rejects a gated transfer request (`Zod: { decision: 'approve' | 'reject', reviewNotes? }`); on `approve`, runs the transactional lease swap + Domino Cascade!

### Member (Existing Resident) APIs
- `GET /api/members/[memberId]/dashboard` — Resident's active lease, **Express Transfer Eligibility status** (`eligible` \| `blocked_writeup` \| `blocked_cooldown` + next eligible date + write-up summary), house blueprint (with their priority claims & active house dibs), unread notifications, and active exit-interception matches.
- `POST /api/priority-claims` — Place or cancel a Same-House Priority Claim (`Zod: { memberId, roomId }`). Enforces same-house membership and prevents duplicate active claims.
- `POST /api/notices` — Submit **Give Notice** (`Zod: { memberId, leaseId, moveoutDate, reason, targetCityId?, workplaceAddress?, notes? }`):
  - Triggers Stage 1 House Dibs (checking FIFO pre-claims → notifications).
  - Runs Exit Interception AI Matchmaking for `too_expensive`, `house_or_roommate_issues`, or `moving_city` and persists top 3 `room_proposals` + notifications.
- `GET /api/market/rooms?cityId=&maxRent=&atmosphere=&workplaceAddress=&memberId=` — Self-serve availability browser across all houses & cities (eliminating phone calls!), enriched with personalized match scores + compact House Vibe & Club cards.
- `POST /api/transfers/express` — **⚡ 1-Click Express Transfer / Guardrail Router** (works for both Stage 1 House Dibs claim AND Stage 2 cross-house/cross-city transfer! `Zod: { memberId, roomId, preferredCallSlot? }`):
  - **Checks both guardrails first:**
    1. Active `member_writeups` present? → Returns `202` and creates a `transfer_requests` record (`reviewReason = 'writeup_history'`, `status = 'pending_review'`) instead of auto-signing.
    2. Prior transfer/switch within last **6 months (180 days)**? → Returns `202` and creates a `transfer_requests` record (`reviewReason = 'six_month_cooldown'`, `status = 'call_scheduled'`, `preferredCallSlot`) requiring a ~15-min phone interview with a Cohabs employee.
  - **If eligible:** Transactional first-to-sign lock → creates `signed` lease → marks old lease `switchRoom` → triggers **Domino Cascade** on the member's old room (respecting max 2 hops & pushing Stage 2 rooms dynamically to newcomers!).

### Newcomer APIs
- `POST /api/newcomers/profile` — Submit/update **Vibe & Preferences Form** (`Zod: { firstName, lastName, email, cityId, budgetMin, budgetMax, moveinDate, durationMonths, interests[], desiredAtmosphere, preferredRoomType?, workplaceAddress?, freeTextVibe? }`):
  - Geocodes optional workplace, runs optional OpenAI note parsing, creates/updates `member` + `application` + `applicant_preferences`, immediately runs Hybrid AI Matchmaking across all `live_market` & open rooms in that city, and returns the ranked **My Room Pool**.
- `GET /api/newcomers/[memberId]/pool` — Fetches the newcomer's AI-matched room pool, highlighting dynamically pushed rooms (`isNewPush = true`) + House Vibe & Community cards + status (`proposed`, `expired_taken`, `signed`).
- `POST /api/newcomers/sign` — **2-Step Sign-Up & Lease Confirmation** (`Zod: { memberId, roomId, applicationId, employment, idDocumentNumber, acceptedTerms }`):
  - Transactional first-to-sign lock (`409 Conflict` if an existing member beat them via 1-Click Transfer!) → creates `signed` lease, marks `application.status = 'won'`, expires competing proposals.

### Shared Utility APIs
- `GET /api/personas` — Returns the 4 hero demo presets + searchable list of active residents & open applicants.
- `GET /api/notifications?memberId=` & `PATCH /api/notifications/[id]/read`
- `POST /api/geocode` — Nominatim geocoder with cache + offline fallback.
- `POST /api/demo/reset` — Instant baseline reset.

---

## 6. Frontend Structure, UX Flows & Design System

### Visual Identity — Cohabs Hackathon Portal Native

[`DESIGN.md`](./DESIGN.md) is authoritative for implementation. The compact contract is:

- **Palette:** white `#FFFFFF` canvas, black `#000000` ink, electric yellow `#FEFF77` emphasis, linen `#FAF0E6` and cream `#FCF6F0` warm surfaces, border `#E5DED8`, and muted text `#6F6A63`.
- **Typography:** Satoshi-style sans-serif for body and interface text; Geist Mono-style monospace for headings, labels, dates, scores, KPIs, and countdowns. Use the licensed font only when supplied; otherwise use the fallbacks defined in `DESIGN.md`.
- **Geometry:** square controls and panels, `1px` rules, no normal card shadows, and no pill-shaped primary controls.
- **Emphasis:** use yellow for one priority item per screen. Status always includes text or an icon and never relies on color alone.
- **Responsive shell:** approximately `256px` desktop sidebar, compact mobile top bar, `24px` desktop content padding, and `16px` mobile content padding.

### Persistent Top Navigation Bar (Zero-Login Persona Switcher)
- **Left:** Cohabs Cascade logo + View tabs (`Ops Command` | `Member Hub` | `Newcomer Portal`)
- **Center — Instant Demo Persona Pills:**
  1. `🏢 Cohabs Ops` (Employee)
  2. `👤 Ines García` (*Olavide 12 · Rm #35 · Leaving*)
  3. `👤 Chiara Dubois` (*Olavide 12 · Rm #18 · Housemate*)
  4. `✨ Emma Dupont` (*Madrid Newcomer* — or *"New Applicant"*)
  - Plus a **🔍 Impersonate Any Member** search popover querying real MySQL members.
- **Right:** **🔔 Notification Bell** (live unread count + slide-out inbox showing House Dibs alerts, Exit Matches & Dynamic Room Pushes) + **↺ Reset Demo** button.

### View 1 — Cohabs Employee Command Center (`/ops`)
1. **Top KPI Strip:** Empty Rooms Now · Expiring ≤90d (Unfilled) · Pending Human Reviews (Write-ups / 15-min Calls) · **Estimated Vacancy €/$ Saved (Live Counter)**.
2. **Mode Switcher:** `Vacancy List & Candidate Dropdown` | `Floor-by-Floor House Blueprint` (all 24 houses, default **Olavide 12**) | `Human Review Queue` (flagged write-ups & 6-month cooldown 15-min interview requests with 1-click Approve/Reject).
3. **Vacancy List & Expandable Candidate Dropdown:**
   - Filters: City (6 cities), House, Stage (`All`, `House Dibs`, `Live Market`, `Empty Now`, `Attributed`).
   - Clicking any room row smoothly opens the **Matching Candidates Dropdown**:
     - Shows ranked candidates with **Wave/Priority Badge** (`House Dibs #1`, `⚡ 1-Click Member`, `⚠️ Review Req.`, `📞 15m Call`, `Newcomer`), **AI Match Score %** (hover/expand for 4-bar breakdown + commute km), **Current Status** (`watching`, `notified`, `pending_review`, `call_scheduled`, `call`, `sent`, `nurture`, `proposed`), and **1-click actions** (`Send Offer`, `Review / Approve`, `Fast-Forward 48h`, `Inspect House Blueprint`).
4. **Floor-by-Floor House Blueprint View:**
   - Displays all floors of the selected house (`F5` down to `F0`) as interactive architectural room tiles showing room `#`, `m²`, `rent`, balcony/bath icons, occupant, status color, priority-watcher count, and cascade hop badge.
   - Right sidebar shows live **House Chemistry DNA** (atmosphere, top interests, nationality count, matching clubs) + click any room to open its candidate list.

### View 2 — Existing Member Hub (`/member`)
- **Eligibility Status Pill (Top of Hub):** Clearly indicates either **`⚡ 1-Click Express Transfer Ready`**, **`⚠️ Human Review Required (Conduct Write-Up on File)`**, or **`📞 6-Month Cooldown Active (15-min Employee Call Required for Next Switch)`**.
- **Tab 1 — My House & Priority Dibs:**
  - Interactive **Floor-by-Floor Blueprint** of the member's own house (e.g., Olavide 12).
  - Click any occupied room → **"Join Priority Queue"** (shows queue position `#1`).
  - If any room in the house is in **Stage 1 House Dibs**, displays a highlighted banner with the `48h` countdown and **⚡ 1-Click Swap into Room #XX** button (or routes to Human Review / 15-min Call Booking if gated by a guardrail!).
- **Tab 2 — Explore All Houses (Self-Serve Switch):**
  - Browse upcoming & available rooms across all 6 cities/24 houses with City, Max Rent, Vibe, and **Optional Workplace Address** filters.
  - Every card displays **AI Match Score**, **distance to workplace**, compact **House Vibe & Community Card** (atmosphere, shared interests with current residents, matching clubs), and **⚡ 1-Click Express Transfer** (or **Request Human Review** / **Book 15-min Switch Call** when gated).
- **Tab 3 — Give Notice (Smart Exit Flow):**
  - Choose move-out date + explicit reason (`Too expensive`, `Issues in the house / roommates`, `Moving to another city`, `Other`) + conditional destination city & workplace input.
  - Submitting triggers Stage 1 House Dibs on their current room AND immediately reveals **Personalized Retention / Relocation Matches** right on the confirmation screen!

### View 3 — Newcomer Portal (`/apply`)
- **Left / Step 1 — Vibe & Preferences Form** (Zod-validated): City, Budget slider/inputs, Move-in Date, Duration, Desired House Atmosphere (`Lively`, `Cosy`, `Creative`, `Professional`, `Calm`), Multi-select Interests, Optional Workplace Address (Nominatim-geocoded!), and Free-text Vibe Note.
- **Right / Step 2 — My AI-Matched Room Pool:**
  - Instant ranked room cards with **Match Score Breakdown** (Budget · Dates · Vibe · Workplace km), **AI "Why it fits you"** summary, compact **House Vibe & Clubs Card**, and highlighted **`⚡ NEWLY FREED MATCH`** badges for dynamically pushed rooms.
  - Clicking **Apply & Sign** opens a crisp **2-Step Onboarding Modal** (Step 1: ID/Employment details → Step 2: Review & Sign Lease) that runs the first-to-sign transaction (showing a realistic `"Room was just claimed"` notice if an existing member beat them via 1-Click Express Transfer!).

---

## 7. Hero Live Demo Script (10-Minute Pitch, Verified Real DB Records)

1. **The Hook (1.5 min):** Show `/ops` KPI banner with real numbers from `cohabs-mock-data` (*95 unfilled expiring rooms, 16–59d vacancy gaps, 392 city movers with 0 transfers*).
2. **Pre-Claim Setup (1 min):** Switch to **Chiara Dubois** (`usr_01553`, Olavide 12, Room #18 €880). Open *My House Blueprint* → click Room #35 (`rom_0490`, AffinityPlus private bath €1,300) → click **Join Priority Queue (#1)**.
3. **Give Notice + Exit Interception (2 min):** Switch to **Ines García** (`usr_01598`, Olavide 12, Room #35). Open *Give Notice* → pick **"Moving to another city → Paris"**, type workplace *"Station F, Paris"* → submit!
   - Instantly shows AI-matched Paris rooms (e.g., Charonne 27 / Belleville 56 with commute distance, house vibe & matching clubs) → Ines clicks **⚡ 1-Click Express Transfer** to stay in Cohabs!
4. **Stage 1 House Dibs + Domino Swap + Guardrail Proof (2 min):** Switch back to **Chiara Dubois** → 🔔 Notification pops: *"Room #35 just opened — You're #1 in Priority Queue (47h 59m left)!"* → Chiara clicks **⚡ 1-Click Swap**!
   - Room #35 locks with **0 vacancy days**, and Chiara's old **Room #18 (€880)** automatically cascades!
   - *Bonus 15-sec proof of guardrails:* Chiara's eligibility badge immediately updates to **`📞 6-Month Cooldown Active`** (next switch requires a 15-min Cohabs interview), and in `/ops` → **Human Review Queue** we show how residents with a housemate **write-up history** (cleanliness/theft reports) are automatically held for human review!
5. **Stage 2 Dynamic Newcomer Push + First-to-Sign (2 min):** Fast-forward Room #18 to **Live Market** → switch to **Emma Dupont** (`usr_02196`, Madrid Newcomer, €750–€950, *Climbing, Art, Cooking*) → 🔔 **`NEW MATCH: Olavide 12 Room #18 (92% Match)`** dynamically pushed into her pool! Run the 2-step **Apply & Sign** flow!
6. **Cohabs Ops Payoff (1.5 min):** Switch to **Cohabs Ops** → view Olavide 12 Blueprint (Room #35 swapped, Room #18 signed, **0 vacancy days**), open another expiring room's **Candidate Dropdown**, and highlight the live **€ Vacancy Saved** counter & zero-migration MySQL architecture.

---

## 8. Project Structure & Build Sprint Plan (~10 Hours to 12:00 Freeze)

### Repository Layout (Workspace Root)
```
/var/home/acoque/Projects/CohabsHackathon/
├── SPECS.md
├── cohabs-mock-data/            # Provided mock data + Docker MySQL (running on :3307)
├── package.json                 # Next.js 15, Tailwind, Prisma, Zod, Lucide, OpenAI
├── prisma/
│   └── schema.prisma            # 11 existing tables + 9 additive tables (including demo_baseline_patches)
└── src/
    ├── app/
    │   ├── layout.tsx           # Persistent Top-Bar Role Switcher + Notification Bell
    │   ├── page.tsx             # Redirects to /ops (or quick role landing)
    │   ├── ops/page.tsx         # Employee Command Center + Floor Blueprint
    │   ├── member/page.tsx      # Existing Member Hub (My House, Explore, Give Notice)
    │   ├── apply/page.tsx       # Newcomer Vibe Form + Dynamic AI Room Pool
    │   └── api/                 # Typed Next.js Route Handlers (Zod-validated)
    ├── components/              # Blueprint grid, Candidate dropdown, Vibe cards, Modals
    └── lib/
        ├── prisma.ts            # Prisma singleton
        ├── validation.ts        # Shared Zod schemas
        ├── house-coordinates.ts # Real lat/lng for all 24 Cohabs houses + hub fallbacks
        ├── geocode.ts           # Nominatim client + cache + offline fallback
        ├── matchmaker.ts        # Hybrid deterministic scorer + optional OpenAI layer
        ├── cascade.ts           # 2-stage state machine, Domino swaps & dynamic pushes
        └── demo-reset.ts        # Baseline restore + demo seed helper
```

### Time-Boxed Execution Milestones (01:50 → 12:00)
| Window | Milestone | Deliverable |
|---|---|---|
| **01:50 – 02:45** | **1. Foundation & Prisma** | Init Next.js + Tailwind + Prisma + Zod at root, pull/map MySQL schema, push 9 additive tables, verify live DB queries + Reset Demo endpoint. |
| **02:45 – 04:15** | **2. Core Engines & APIs** | Build `house-coordinates.ts`, `geocode.ts`, `matchmaker.ts` (Hybrid + OpenAI fallback), `cascade.ts` (2-stage state machine + transactional first-to-sign), and all API routes. |
| **04:15 – 06:30** | **3. Ops Command Center** | Top-Bar Persona Switcher + Notification Bell + `/ops` KPI bar, Vacancy List with expandable Candidate Dropdown, and Floor-by-Floor House Blueprint + Chemistry DNA. |
| **06:30 – 08:30** | **4. Member & Newcomer Flows** | `/member` (My House Priority Dibs, Self-Serve Explorer, Give Notice + Exit Interception, ⚡ 1-Click Express Transfer) + `/apply` (Zod Vibe Form, Dynamic AI Pool, 2-Step Sign-Up). |
| **08:30 – 10:00** | **5. End-to-End Integration & Polish** | Run full Olavide 12 Domino Cascade loop end-to-end, polish Cohabs editorial styling, verify Reset Demo & edge cases (first-to-sign race, offline geocode). |
| **10:00 – 12:00** | **6. Freeze Prep & Deliverables** | Complete all 5 hackathon portal deliverables, record backup screenshots/video, rehearse 10-minute pitch! |
