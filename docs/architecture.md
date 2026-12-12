# Cohabs Cascade — System Architecture (`docs/architecture.md`)

Cohabs Cascade (`Olavide`) is built as a **TypeScript modular monolith** on **Next.js 15 (App Router)**, **Prisma ORM**, **MySQL 8.4**, and **Zod**. Every workflow runs directly against the supplied `cohabs-mock-data` schema without altering any existing Cohabs table structure, without background workers or separate microservices, and without requiring external AI or geocoding API keys.

---

## 1. High-Level Modular Monolith Architecture

```mermaid
flowchart TD
    subgraph Client["Portal-Native Browser UI (Next.js 15 + React 19)"]
        Shell["AppShell: PersonaSwitcher, NotificationInbox, ConnectionStatus, ResetDemoButton"]
        OpsUI["Ops Views (/ops, /transfers)"]
        MemberUI["Member Views (/member, /house-dibs, /market, /notice)"]
        ApplyUI["Newcomer View (/apply)"]
    end

    subgraph API["Next.js App Router Route Handlers (src/app/api/**)"]
        ZodGate["Zod Request & Query Validation (src/lib/validation.ts)"]
        OpsRoutes["Ops & Blueprint APIs (/api/ops/*, /api/houses/*)"]
        MemberRoutes["Member & Market APIs (/api/members/*, /api/priority-claims, /api/notices, /api/transfers/express, /api/market/rooms)"]
        ApplyRoutes["Newcomer APIs (/api/newcomers/profile, /pool, /sign)"]
        UtilRoutes["Utility APIs (/api/health, /api/personas, /api/notifications/*, /api/geocode, /api/demo/reset)"]
    end

    subgraph Engines["Domain Service Layer (src/lib/*)"]
        Cascade["cascade.ts (Stage 1 -> Stage 2, FIFO dibs, dynamic push)"]
        Transfers["transfers.ts (Transactional locking, swaps, newcomer signing)"]
        Eligibility["eligibility.ts (Write-up & 180-day cooldown guardrails)"]
        Matchmaker["matchmaker.ts + notices.ts + newcomers.ts (Deterministic 0-100 scorer)"]
        Candidates["room-candidates.ts + ops-queries.ts + blueprint.ts"]
        Geocode["geocode.ts + house-coordinates.ts (Offline hubs + optional Nominatim)"]
        Reset["demo-reset.ts (Baseline patch capture & idempotent restore)"]
    end

    subgraph Data["MySQL 8.4 (cohabs_mock on 127.0.0.1:3307)"]
        Prisma["Prisma Client Singleton (ReadCommitted + SELECT ... FOR UPDATE)"]
        Supplied["11 Unmodified Supplied Cohabs Tables"]
        Additive["9 Additive Cascade Workflow Tables"]
    end

    External["Optional OpenStreetMap Nominatim (GEOCODE_ONLINE=true, 1 req/s, 2.5s timeout)"]

    Client --> API
    OpsRoutes --> ZodGate
    MemberRoutes --> ZodGate
    ApplyRoutes --> ZodGate
    UtilRoutes --> ZodGate
    ZodGate --> Engines
    Geocode -. "Opt-in online lookup; falls back to curated hubs" .-> External
    Engines --> Prisma
    Prisma --> Supplied
    Prisma --> Additive
```

### Layer Responsibilities

| Layer | Key Files | Responsibilities |
|---|---|---|
| **Portal-Native UI Shell & Pages** | `src/components/shell/*`, `src/app/{ops,house-dibs,market,notice,member,transfers,apply}/page.tsx` | Implements the Cohabs Hackathon portal design language (`DESIGN.md`: `#FEFF77` accent, square `1px` borders, Satoshi + Geist Mono typography), zero-login persona switching, live unread notification drawer, and responsive desktop/390px layouts. |
| **HTTP Route Handlers & Validation** | `src/app/api/**/route.ts`, `src/lib/validation.ts` | Translates HTTP requests/responses, validates path/query/JSON payloads with **Zod 4**, maps domain exceptions (`CascadeError`, `TransferError`, `NoticeError`, `NewcomerError`, `BlueprintError`) to predictable HTTP status codes (`400`, `404`, `409`, `202`, `503`), and strips internal database fields. |
| **Domain Engines** | `src/lib/{matchmaker,geocode,house-coordinates,cascade,transfers,eligibility,room-candidates,notices,newcomers,market,blueprint,ops-queries,demo-reset}.ts` | Owns all business rules, eligibility checks, deterministic scoring, row-locking order, cascade hop limits, privacy filtering, and baseline patch capture. |
| **Persistence** | `src/lib/prisma.ts`, `prisma/schema.prisma` | Single Prisma Client instance over MySQL 8.4 executing `ReadCommitted` transactions with explicit `SELECT ... FOR UPDATE` row locks on contested member, room, and lease rows. |

### Implemented API Surface

| Route | Method(s) | Purpose |
|---|---|---|
| `/api/health` | `GET` | Verifies API readiness and runs `SELECT 1` against MySQL (`connected` vs. `503`). |
| `/api/demo/reset` | `POST` | Runs idempotent `resetDemo()` restoring baseline patches, clearing workflow state, and re-seeding hero context. |
| `/api/personas` | `GET` | Returns the 4 golden-path hero presets plus 3 transfer-guardrail personas. |
| `/api/ops/overview` | `GET` | Portfolio KPIs as of snapshot date `2026-12-11` (`emptyRoomsNow`, `expiringWithin90WithoutReplacement`, `pendingHumanReviews`, `estimatedMonthlyVacancySaved`, `averageHistoricalTurnaroundDays`, `activeCascadesByStage`). |
| `/api/ops/rooms` | `GET` | Filterable vacancy and active-cascade table (`cityId`, `houseId`, `stage`, `search`). |
| `/api/ops/rooms/[roomId]/candidates` | `GET` | Read-only 3-tier ranked candidates (`house_dibs`, `members`, `newcomers`) plus signed winner state. |
| `/api/ops/cascades/[cascadeId]/fast-forward` | `POST` | Promotes a `house_dibs` cascade to `live_market` and triggers Dynamic Newcomer Push (`score >= 65`). |
| `/api/ops/reviews` | `GET` | Lists gated transfer requests with member conduct write-ups, cooldown dates, and preferred call slots. |
| `/api/ops/reviews/[requestId]/decision` | `POST` | Approves (re-running locked transfer & domino cascade) or rejects (preserving current lease with notes) a review request. |
| `/api/houses/[houseId]/blueprint` | `GET` | Floor-by-floor room grid (`F5` → `F0`) + House Chemistry DNA (atmosphere, top interests, nationality count, ambassadors, city clubs). |
| `/api/priority-claims` | `POST`, `DELETE` | Joins or cancels a same-house FIFO Priority Watch on an occupied room. |
| `/api/members/[memberId]/dashboard` | `GET` | Member's active/signed leases, transfer eligibility status, same-house Stage 1 opportunities, notifications, and review history. |
| `/api/notices` | `GET`, `POST` | Loads notice context or submits an exit notice, opening Stage 1 House Dibs and persisting top 3 retention/relocation matches. |
| `/api/market/rooms` | `GET` | Sweeps expired Stage 1 windows and lists all Stage 2 `live_market` rooms across 6 cities / 24 houses. |
| `/api/transfers/express` | `POST` | Executes a 1-click member swap/transfer when eligible (`200`), or creates a human-review / 15-min call request when gated (`202`). |
| `/api/newcomers/profile` | `POST` | Validates and saves newcomer preferences, geocodes optional workplace, and generates ranked city room proposals. |
| `/api/newcomers/[memberId]/pool` | `GET` | Sweeps expired cascades and returns the newcomer's ranked room pool with `isNewPush` highlights. |
| `/api/newcomers/sign` | `POST` | Executes transactional 2-step newcomer lease confirmation (`200` on win, `409` on first-to-sign conflict). |
| `/api/notifications` & `/api/notifications/[id]/read` | `GET`, `PATCH` | Fetches persona notifications and marks items read. |
| `/api/geocode` | `POST` | Resolves `{ address, cityId }` via cache, optional Nominatim, or offline hub dictionary. |

---

## 2. Database Boundaries: 11 Supplied vs. 9 Additive Tables

A hard architectural constraint of Cohabs Cascade is **zero structural modification** to Cohabs's existing 11 MySQL tables. All workflow state lives in 9 additive tables pushed via `prisma db push`.

### 2.1 The 11 Unmodified Supplied Cohabs Tables

| Table | Prisma Model | Usage in Cascade | Demo Mutation Policy |
|---|---|---|---|
| `cities` | `City` | City metadata, currency (`EUR`, `USD`, `GBP`), and timezone scope across 6 hubs | Read-only |
| `houses` | `House` | 24 houses, atmosphere, district, and `monthlyCharges` | Read-only |
| `rooms` | `Room` | Floor, room number, surface, rent, deposit, bath/balcony, `availabilityDate`, `isOffMarket` | `availabilityDate` updated on notice/cascade after capturing `demo_baseline_patches` |
| `members` | `Member` | Resident & applicant profiles, `interests`, `nationality`, `isHouseAmbassador`, `employment` | New demo applicants use `usr_demo_*`; `employment` updates captured in `demo_baseline_patches` |
| `leases` | `Lease` | Active, finished, and signed leases (`status`, `startDate`, `endDate`, `moveoutDate`, `endType`, `rentAmount`, `depositAmount`) | New leases use `les_demo_*`; source lease `status`/`endType`/`endDate`/`moveoutDate` patched before update |
| `applications` | `Application` | Lead pipeline (`pending`, `open`, `nurture`, `won`, etc.), budget range, `moveinDate`, `durationMonths` | New/edited demo applications use `app_demo_*`; `status = 'won'` patched before update |
| `clubs` | `Club` | City community clubs surfaced in House Chemistry DNA & matchmaker club bonus | Read-only |
| `club_members` | `ClubMember` | Club membership counts in House Chemistry DNA | Read-only |
| `tickets` | `Ticket` | Mapped 1:1 in Prisma to preserve complete schema parity (explicitly not scanned for exit reasons) | Read-only |
| `events` | `Event` | Mapped 1:1 in Prisma to preserve complete schema parity | Read-only |
| `event_attendees` | `EventAttendee` | Mapped 1:1 in Prisma to preserve complete schema parity | Read-only |

### 2.2 The 9 Additive Cascade Tables

| Additive Table | Primary Key Prefix | Purpose & Key Lifecycle States |
|---|---|---|
| `room_priority_claims` | `claim_demo_*` | FIFO same-house watchlist on occupied rooms (`watching` → `notified` → `claimed` \| `expired` \| `cancelled`). |
| `room_cascades` | `cascade_demo_*` | Two-stage room attribution state machine (`house_dibs` → `live_market` → `attributed`), tracking `sourceLeaseId`, `parentCascadeId`, `hopCount` (`0..2`), `dibsExpiresAt`, `availableFrom`, `attributedToMemberId`, and `newLeaseId`. |
| `exit_notices` | `notice_demo_*` | Explicit resident departure notices (`too_expensive`, `house_or_roommate_issues`, `moving_city`, `other`), geocoded target workplace, and retention outcome (`submitted` → `retained_transfer`). |
| `applicant_preferences` | `pref_demo_*` | Extended vibe, JSON `interests`, workplace coordinates, bath/balcony preferences, and `freeTextVibe` linked to `memberId` + `applicationId`. |
| `room_proposals` | `offer_demo_*` / `proposal_demo_*` | Persisted match snapshots (`newcomer_form`, `dynamic_push`, `exit_retention`) with `matchScore`, JSON `scoreBreakdown`, `distanceKm`, `aiReason`, `isNewPush`, and `status` (`proposed`, `viewed`, `accepted`, `signed`, `expired_taken`). |
| `member_writeups` | `writeup_demo_*` | Unresolved/resolved conduct reports (`cleanliness`, `house_rules`, `theft`, `noise`, `other`; `warning` \| `serious`) gating autonomous transfers. |
| `transfer_requests` | `review_demo_*` | Human-in-the-loop queue entries (`writeup_history` → `pending_review`; `six_month_cooldown` → `call_scheduled` → `approved` \| `rejected`). |
| `notifications` | `notif_demo_*` | Persona-scoped inbox alerts (`house_dibs_priority`, `house_dibs_open`, `dynamic_room_push`, `transfer_confirmed`, `lease_signed`, `review_required`, `review_approved`, `review_rejected`, `room_taken`). |
| `demo_baseline_patches` | `patch_demo_*` | Stores `{ tableName, recordId, field, originalValue }` before any pre-existing supplied row is mutated so `resetDemo()` can restore the database verbatim. |

---

## 3. Core Domain Engines

### 3.1 `matchmaker` (`src/lib/matchmaker.ts`, `notices.ts`, `newcomers.ts`)
- **Hard constraints run first:** Rooms must be on-market (`!isOffMarket`), have a valid rent, have no `signed` replacement lease, not be locked in another house's `house_dibs`, and become available within 90 days of the candidate's target date. For exit notices, `eligibleForNotice()` enforces strict reason filters:
  - `too_expensive`: same city and `room.rent < current.rent`
  - `house_or_roommate_issues`: same city and `room.houseId !== current.houseId`
  - `moving_city`: `room.cityId === targetCityId` (must differ from current city)
- **Transparent 4-factor deterministic scoring (`0–100`):**
  - **Budget Fit (30%, or 38% without workplace):** `100` when `rent <= budgetMax`, decaying smoothly by `1 pt` per `€5` (`-10 pts` per `€50`) above `budgetMax`.
  - **Move-in Date Continuity (25%, or 31% without workplace):** `<= 7d` gap → `100`, `8–21d` → `78`, `22–45d` → `48`, `> 45d` → `18`.
  - **House Vibe & Shared Interests (25%, or 31% without workplace):** `50%` atmosphere compatibility (`100` exact, `60` compatible pair across `calm/cosy`, `creative/lively`, `professional/calm`, `25` mismatch) + `50%` interest overlap with active house residents, plus a `+10` bonus (capped at `100`) when city clubs match the candidate's interests.
  - **Workplace Proximity (20%, redistributed when omitted):** Haversine distance from workplace to house coordinates (`<= 2 km` → `100`, `<= 5 km` → `82`, `<= 10 km` → `55`, `> 10 km` → `22`).
- **Explainable output:** Every scored room returns `{ totalScore, breakdown, distanceKm, sharedInterests, matchingClubs, houseAtmosphere, aiReason }` using deterministic human-readable templates without sensitive demographic inputs (nationality, age, birthdate, and employment are never used for ranking).

### 3.2 `geocode` (`src/lib/geocode.ts`, `house-coordinates.ts`)
- Maps all 24 real Cohabs houses (`hse_001`–`hse_024`) to static street-level coordinates (`HOUSE_COORDINATES`), alongside curated district/workplace hubs (`WORKPLACE_HUBS`, e.g., *Station F*, *La Défense*, *Gran Vía*, *Castellana*, *EU Quarter*, *Canary Wharf*, *Midtown*, *Porta Nuova*) and city centers (`CITY_HUBS`).
- **Offline-first by default:** Unless `GEOCODE_ONLINE="true"` is explicitly set, `geocodeWorkplace()` resolves instantly from `WORKPLACE_HUBS` (`source: "offline_hub"`) or `CITY_HUBS` (`source: "city_hub"`).
- **Rate-limited online opt-in:** When `GEOCODE_ONLINE="true"`, requests to OpenStreetMap Nominatim are serialized through a promise queue enforcing a 1-request/second floor, a 2.5-second `AbortSignal.timeout`, an in-memory 500-entry cache, and automatic fallback to offline hubs on any network or parse failure.

### 3.3 `cascade` (`src/lib/cascade.ts`)
- **Departure-filtered FIFO Priority (`priorityMembers`):** Filters active housemates to exclude the departing resident, anyone who has already submitted an `exit_notices` departure, and anyone who already holds a `signed` upcoming lease — ensuring departing or already-placed watchers never block the next resident in line.
- **Stage 1 Notifications (`notifyHouseDibs`):** Notifies `#1` in the filtered FIFO queue (`house_dibs_priority`) and marks their claim `notified`; if no active claims exist, notifies all eligible active housemates (`house_dibs_open`).
- **Stage 2 Promotion & Dynamic Newcomer Push (`promoteToLiveMarket`, `pushLiveMarketRoom`):** Acquires `lockTargetRoom()`, verifies the cascade wasn't concurrently attributed, transitions `house_dibs` → `live_market`, expires remaining priority claims, and scores every active city newcomer without an active/signed lease. Every newcomer scoring **≥ 65** receives an idempotent `dynamic_push` proposal (`isNewPush = true`, upgrading any existing form proposal in place rather than duplicating cards) and a `dynamic_room_push` notification.
- **On-read expiry sweeping (`promoteExpiredCascades`):** Public reads of the Live Market and Newcomer Pool sweep any expired `house_dibs` cascades automatically without requiring a separate cron daemon.

### 3.4 `transfers` (`src/lib/transfers.ts`)
- Centralizes all lease creation and room attribution in `attributeRoom()`, shared across Stage 1 swaps (`claimHouseDibs`), Stage 2 / exit-retention transfers (`expressTransfer`), Ops review approvals (`decideTransferRequest`), and newcomer sign-ups (`signAsNewcomer`).
- Carries forward `old.depositAmount` on member switches, marks the old lease `finished` (`endType = 'switchRoom'`, `endDate = available`), updates `exit_notices.status = 'retained_transfer'` when retaining a departing resident, and spawns a child cascade on the vacated room (`hopCount = Math.min(2, parent.hopCount + 1)`) when no outgoing cascade exists yet.
- Enforces **published departure integrity**: if Ines already gave notice for `2027-01-10` (and Chiara claimed Room 35 for `2027-01-10`), Ines can autonomously transfer into a Paris room available on or before `2027-01-10` without reopening Room 35 or altering Chiara's move-in date; destinations available after `2027-01-10` raise `DATE_COORDINATION_REQUIRED`.

### 3.5 `eligibility` (`src/lib/eligibility.ts`)
- Evaluates two autonomous-transfer guardrails before any member transfer signs:
  1. **Unresolved Conduct Write-Ups (`blocked_writeup`):** Any `member_writeups` row with `resolved = false` blocks 1-click execution and takes precedence over cooldown checks.
  2. **180-Day Express Switch Cooldown (`blocked_cooldown`):** Computes elapsed time since the member's most recent room-switch attribution event (`room_cascades.updatedAt` / child `createdAt`, falling back to `signatureDate` or historical `endDate` for imported switches — never using a future move-out date as the decision timestamp). Elapsed `< 180 days` (`<= 179d`) blocks autonomous switching; `>= 180 days` restores `eligible` status.

### 3.6 `room-candidates` (`src/lib/room-candidates.ts`, `ops-queries.ts`, `blueprint.ts`)
- Builds the Ops expandable candidate panel across three deterministic tiers:
  1. **Tier 1 (`house_dibs`):** Same-house priority watchers ordered by `priorityMembers()`, annotated with live transfer eligibility.
  2. **Tier 2 (`members`):** Existing members with recorded intent (saved exit-retention proposals or active transfer review requests), ranked by score.
  3. **Tier 3 (`newcomers`):** Open/nurtured city applicants scored via `getNewcomerPool()` inside a read-only transaction wrapper (which skips expiry sweeping so inspecting candidates never mutates database state).
- Once a room is attributed, the panel displays the signed winner instead of actionable tiers.

### 3.7 `demo-reset` (`src/lib/demo-reset.ts`)
- Provides `captureBaselinePatch()` and `resetDemo()` so every mutation on the 11 supplied tables is non-destructive and repeatable in `<200ms`.

---

## 4. Key Engineering Guarantees

| Guarantee | Concrete Implementation Mechanism |
|---|---|
| **Transactional First-to-Sign Locking & HTTP 409 Recovery** | Every signing and promotion flow runs inside `prisma.$transaction(..., { isolationLevel: ReadCommitted })` and acquires row locks in strict order: `SELECT id FROM members WHERE id = ? FOR UPDATE` → `SELECT id FROM rooms WHERE id = ? FOR UPDATE` (`lockTargetRoom`) → `SELECT id FROM leases WHERE id = ? FOR UPDATE`. After locking, the transaction re-verifies `cascade.stage !== 'attributed'` and zero `signed` leases on the target room. Exactly one concurrent signer commits; `attributeRoom()` marks all competing proposals `expired_taken` and sends `room_taken` notifications, while late signers receive `HTTP 409` (`ROOM_TAKEN`) and a recoverable **Room was just claimed** UI state (`RoomTakenState.tsx`). |
| **Non-Reserving Human Review Guardrails** | When `checkTransferEligibility()` returns `blocked_writeup` or `blocked_cooldown`, `POST /api/transfers/express` returns `HTTP 202` and creates a `transfer_requests` row (`pending_review` or `call_scheduled`) **without reserving the room or ending the current lease**. When Ops approves a request (`decideTransferRequest`), the backend re-acquires the member/room/lease locks and re-runs every availability check — preventing stale approvals from double-booking a room claimed in the meantime. |
| **Privacy & Synthetic Identity Safety** | `queryHouseBlueprint()` hides `leaseEnd` on occupied rooms until a formal notice opens a cascade (`noticeGiven`). Newcomer onboarding validates `idDocumentNumber` against `/^SIMULATED-[A-Z0-9]{4,16}$/` and immediately discards the code without storing any ID number. Newcomer profile forms require `@example.com` synthetic emails. |
| **Offline Deterministic Execution** | Neither OpenAI nor internet access is required. Matching, explanations, and offline workplace/city-hub geocoding run locally in `<50ms` with identical response DTOs online and offline. |
| **Idempotent Reset Verification** | `resetDemo()` replays `demo_baseline_patches` in reverse order, deletes all additive and `*_demo_*` rows, and upserts the exact hero preferences, write-ups, and `les_demo_cool` fixture. Automated Playwright reset specs verify row-level hash equality across all 11 supplied tables after intermediate and full golden-path runs. |

---

## 5. Olavide 12 End-to-End Cascade Data Flow

### Stage Lifecycle Overview

```mermaid
flowchart LR
    Watch["Priority Watch (Room 35 occupied, private lease hidden)"] --> Notice["Ines Gives Notice (2027-01-10, Moving to Paris)"]
    Notice --> Retention["Exit Interception (Top 3 Paris matches -> Saint Maur 55 Rm 8)"]
    Notice --> Dibs35["Room 35: Stage 1 House Dibs (48h, hop 0)"]
    Dibs35 --> Swap35["Chiara 1-Click Swap (Room 35 attributed, deposit carried over)"]
    Swap35 --> Dibs18["Domino Child Cascade: Room 18 Stage 1 House Dibs (hop 1)"]
    Dibs18 --> Promote18["Ops Fast-Forward 48h -> Room 18 Stage 2 Live Market"]
    Promote18 --> PushEmma["Dynamic Newcomer Push (Score >= 65 -> Emma Dupont)"]
    PushEmma --> Sign18["Emma 2-Step First-to-Sign (Room 18 attributed)"]
    Retention --> RetainInes["Ines 1-Click Paris Transfer (retained_transfer, €3,110/mo KPI)"]
```

### Transactional Sequence Across Personas & Tables

```mermaid
sequenceDiagram
    autonumber
    actor Chiara as Chiara (Rm 18)
    actor Ines as Ines (Rm 35)
    actor Ops as Cohabs Ops
    actor Emma as Emma (Newcomer)
    participant API as Next.js Route Handlers
    participant Engine as Cascade & Transfer Engines
    participant DB as MySQL 8.4 (cohabs_mock)

    Chiara->>API: POST /api/priority-claims (rom_0490)
    API->>DB: Insert room_priority_claims (watching, #1 FIFO)

    Ines->>API: POST /api/notices (2027-01-10, moving_city -> cty_par, Station F)
    API->>Engine: submitNotice() + geocodeWorkplace() + scoreRoom()
    Engine->>DB: Lock lease FOR UPDATE, capture baseline patches
    Engine->>DB: Insert exit_notices + room_cascades (rom_0490, house_dibs, hop=0)
    Engine->>DB: Notify Chiara (house_dibs_priority) + save 3 Paris room_proposals
    API-->>Ines: 201 Created (Ranked Paris relocation matches)

    Chiara->>API: POST /api/transfers/express (rom_0490)
    API->>Engine: executeMemberTransfer()
    Engine->>DB: Lock member + rom_0490 + old lease FOR UPDATE
    Engine->>DB: attributeRoom(rom_0490 -> Chiara, les_demo_*, stage=attributed)
    Engine->>DB: Finish Chiara old lease (switchRoom) -> activates 180d cooldown
    Engine->>DB: Spawn child room_cascades (rom_0473 / Rm 18, house_dibs, hop=1)

    Ines->>API: POST /api/transfers/express (Saint Maur 55 Rm 8, Paris)
    API->>Engine: executeMemberTransfer() (honors 2027-01-10 departure)
    Engine->>DB: Lock member + Paris room + old lease FOR UPDATE
    Engine->>DB: attributeRoom(Paris Rm 8 -> Ines) + exit_notices.status = retained_transfer
    Note over Engine,DB: Room 35 stays attributed to Chiara; no duplicate Room 35 cascade

    Ops->>API: POST /api/ops/cascades/[rm18CascadeId]/fast-forward
    API->>Engine: promoteToLiveMarket(force=true) + pushLiveMarketRoom()
    Engine->>DB: Lock rom_0473 FOR UPDATE, update stage = live_market
    Engine->>DB: Score Madrid newcomers -> Emma >= 65 -> upsert dynamic_push + notification

    Emma->>API: POST /api/newcomers/sign (rom_0473, SIMULATED-DEMO1234)
    API->>Engine: signAsNewcomer() (validate & discard SIMULATED code)
    Engine->>DB: Lock Emma + rom_0473 FOR UPDATE, attributeRoom(rom_0473 -> Emma)
    Engine->>DB: Mark application won, expire competing proposals (expired_taken)

    Ops->>API: GET /api/ops/overview & /api/ops/rooms/rom_0473/candidates
    DB-->>Ops: Rm 35 (€1,300) + Rm 18 (€880) + Paris Rm 8 (€930) = €3,110/mo rent protected
```
