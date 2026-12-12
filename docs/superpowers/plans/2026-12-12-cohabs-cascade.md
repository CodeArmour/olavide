# Cohabs Cascade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILLS: Use superpowers:executing-plans task-by-task, superpowers:using-git-worktrees before each task, and superpowers:finishing-a-development-branch after verification. Steps use checkbox (- [ ]) syntax for tracking. Do not use parallel implementation because the human approval and PR gates are sequential.

**Goal:** Build the Cohabs Cascade hackathon prototype as a sequence of independently testable vertical slices, stopping after every task until the user manually tests and explicitly approves it.

**Architecture:** Use a Next.js App Router modular monolith with typed Route Handlers, Prisma over the supplied MySQL database, deterministic business engines, and optional external enrichment behind fallbacks. Each task delivers visible behavior, automated tests, and a short manual acceptance script rather than leaving untestable infrastructure behind.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, MySQL 8.4, Prisma ORM, Zod, Vitest, Playwright, optional OpenAI API, OpenStreetMap Nominatim with offline fallback.

**Spec:** SPECS.md

**Design:** DESIGN.md

**System design:** SYSTEM_DESIGN.md

## Global Constraints

- Keep all 11 supplied Cohabs tables structurally unchanged.
- Add the 8 product tables listed in SPECS.md plus demo_baseline_patches, for 9 additive tables in total.
- Use only synthetic Cohabs mock data; keep example.com emails for created demo members.
- Use DESIGN.md as the visual source of truth: portal yellow #FEFF77, square edges, Satoshi-style body text, and Geist Mono-style operational text.
- Every POST and PATCH payload is validated with Zod.
- Every room attribution is transactional and returns 409 when another signer already won.
- OpenAI must remain optional; deterministic matching and copy fallbacks must always work.
- Geocoding must use a cache and a curated offline fallback.
- Demo mutations use demo-prefixed IDs and are recoverable through Reset Demo.
- The application must work at 390px mobile width and at desktop width.
- Every task uses its own codex/task-NN-clear-slug branch created from the latest merged main.
- Every task is implemented in an isolated worktree under C:\Users\omars\.codex\worktrees\task-NN-clear-slug\olavide and attached to the active chat.
- Every task is pushed and opened as a draft pull request targeting main.
- Pull requests use clear titles, complete descriptions, manual-test instructions, and verification comments.
- Code comments explain only non-obvious domain rules, concurrency, privacy, and fallback behavior; avoid comments that restate the code.
- The next task branch is not created until the current pull request is manually approved and merged.
- Deploy only with the user's explicit request.

## Branch, Pull Request, and Human Approval Protocol

This protocol overrides normal continuous implementation:

1. Confirm the previous task PR is merged and local main matches origin/main.
2. Create the task's named branch from the latest main in its own worktree.
3. Run the existing baseline tests before editing. Stop and report unexpected failures.
4. Work only on that task; do not include opportunistic changes from later tasks.
5. Add focused code comments for non-obvious business rules, transaction boundaries, privacy choices, and external-service fallbacks.
6. Run the task's automated checks and inspect the complete diff.
7. Commit with a clear imperative message that names the user-visible outcome.
8. Push the task branch and create a draft pull request targeting main.
9. The opening PR description must include summary, scope, screenshots when visual, database/API changes, automated verification, manual test steps, known limitations, and rollback notes.
10. Add a PR comment with the exact local or preview URL, manual test steps, expected results, and the commit SHA tested.
11. Stop for the user's manual test. Approval may be given in chat or as a PR review/comment using APPROVED TASK N.
12. If the user reports a problem, fix only the current branch, push the fix, update the PR description if scope changed, and add a new verification comment. Return the manual test again.
13. After explicit approval, rerun the full relevant suite, add a final evidence comment, mark the PR ready, and squash-merge it into main unless the user requests another merge method.
14. Confirm remote main contains the merged task and its checks pass.
15. Remove the worktree and branch only when they are clean and contain no uncommitted files. Never force-delete user files.
16. Create the next task branch only after the current PR is merged.

The phrase APPROVED TASK N authorizes the current task PR to move from draft to final verification and merge. It does not authorize later tasks.

Status legend:

- [ ] Not started
- [~] Draft PR open and waiting for manual approval
- [x] Manually approved

## Pull Request Content Standard

Every task PR uses this structure:

1. Summary — what user-visible outcome this task adds.
2. Scope — included and explicitly excluded work.
3. Branch and base — exact task branch and main base commit.
4. Implementation notes — important architecture and non-obvious decisions.
5. Database/API changes — migrations, tables, endpoints, payloads, and compatibility.
6. Automated verification — commands, pass counts, and commit SHA.
7. Manual test — numbered steps, expected results, and test persona/data.
8. Visual evidence — desktop/mobile screenshots for UI tasks.
9. Known limitations — deferred work belonging to later tasks.
10. Rollback — how the task can be reverted safely.

PR comments must be concise and chronological:

- Opening test-ready comment after the draft PR is created.
- One comment per review fix summarizing the problem, fix, tests, and new SHA.
- Final verification comment after approval and before merge.

Commit messages use the pattern task(NN): clear imperative outcome.

## Branch and Pull Request Matrix

| Task | Branch | Pull request title |
|---:|---|---|
| 00 | codex/task-00-contract-alignment | Task 00: Align the product contract and design sources |
| 01 | codex/task-01-foundation-db-health | Task 01: Add the runnable foundation and database health check |
| 02 | codex/task-02-demo-reset-personas | Task 02: Add idempotent demo reset and hero personas |
| 03 | codex/task-03-app-shell-personas | Task 03: Build the portal-native shell and persona switching |
| 04 | codex/task-04-ops-overview | Task 04: Add the operations overview and vacancy list |
| 05 | codex/task-05-blueprint-priority | Task 05: Add house blueprints and priority claims |
| 06 | codex/task-06-notice-matching | Task 06: Add notice interception and relocation matching |
| 07 | codex/task-07-house-dibs-cascade | Task 07: Add House Dibs swaps and domino cascades |
| 08 | codex/task-08-newcomer-room-pool | Task 08: Add newcomer profiles and the matched room pool |
| 09 | codex/task-09-live-market-push | Task 09: Add the Live Market and dynamic newcomer pushes |
| 10 | codex/task-10-first-to-sign | Task 10: Add transactional first-to-sign lease confirmation |
| 11 | codex/task-11-transfer-review | Task 11: Add transfer guardrails and human review |
| 12 | codex/task-12-golden-path | Task 12: Complete the repeatable Olavide 12 golden path |
| 13 | codex/task-13-release-qa | Task 13: Complete responsive, accessibility, and release QA |
| 14 | codex/task-14-submission-docs | Task 14: Complete documentation and the submission package |

## Review Focus

- Two people attempt to sign the same room: exactly one succeeds and the other receives a clear 409 recovery state. Covered in Task 10.
- External geocoding or OpenAI is unavailable: matching still returns useful deterministic results. Covered in Task 6.
- A member has an active write-up or recent transfer: autonomous signing is blocked and a review request is created. Covered in Task 11.
- Reset is run repeatedly after partial and complete demo flows: it remains idempotent and restores the baseline. Covered in Tasks 2 and 12.
- Mobile widths and keyboard-only use: no hidden primary action, clipped content, or inaccessible dialog. Covered in Tasks 3 and 13.

---

## Planned File Map

Foundation:

- package.json — scripts and dependencies.
- src/app/layout.tsx — application shell.
- src/app/page.tsx — redirect or role landing.
- src/app/globals.css — portal-native tokens and base styles.
- src/lib/env.ts — validated server environment.
- src/lib/prisma.ts — Prisma singleton.
- prisma/schema.prisma — supplied and additive models.

Domain engines:

- src/lib/matchmaker.ts — deterministic scoring and explanations.
- src/lib/geocode.ts — Nominatim cache and offline fallback.
- src/lib/house-coordinates.ts — house and city hub coordinates.
- src/lib/cascade.ts — Stage 1, Stage 2, swaps, and dynamic push.
- src/lib/transfers.ts — eligibility and transactional signing.
- src/lib/demo-reset.ts — baseline restore and demo seed.

UI areas:

- src/app/ops/page.tsx — operations workspace.
- src/app/member/page.tsx — existing-member workspace.
- src/app/apply/page.tsx — newcomer workspace.
- src/components/shell/* — navigation, persona picker, notifications.
- src/components/ops/* — KPIs, vacancy table, candidates, review queue.
- src/components/blueprint/* — floor and room grid.
- src/components/member/* — priority, notice, market, transfer flows.
- src/components/apply/* — preferences, pool, signing dialog.

Tests:

- src/**/*.test.ts — unit and service tests.
- tests/e2e/*.spec.ts — browser acceptance tests.
- tests/fixtures/* — stable synthetic scenarios.

---

## Master Checklist

- [x] Task 0 — Contract and design alignment
- [~] Task 1 — Runnable foundation and verified MySQL connection
- [~] Task 2 — Idempotent demo reset and hero personas
- [ ] Task 3 — Portal-native shell and persona switching
- [ ] Task 4 — Operations overview and vacancy list
- [ ] Task 5 — House blueprint and priority claims
- [ ] Task 6 — Give Notice and retention/relocation matching
- [ ] Task 7 — Stage 1 House Dibs swap and domino cascade
- [ ] Task 8 — Newcomer profile and matched room pool
- [ ] Task 9 — Stage 2 Live Market and dynamic newcomer push
- [ ] Task 10 — Newcomer signing and first-to-sign conflict
- [ ] Task 11 — Transfer guardrails and human review queue
- [ ] Task 12 — Full Olavide 12 demo reset and golden path
- [ ] Task 13 — Responsive, accessibility, failure-state, and deployment QA
- [ ] Task 14 — README, pitch evidence, and submission package

---

### Task 0: Contract and Design Alignment

**Branch / PR:** codex/task-00-contract-alignment → Task 00: Align the product contract and design sources

**Files:**

- Modify: SPECS.md
- Verify: DESIGN.md
- Verify: SYSTEM_DESIGN.md
- Create: .github/pull_request_template.md
- Modify: this plan

**Interfaces:**

- Consumes: the three source documents.
- Produces: one unambiguous product contract used by every later task.

- [x] Confirm DESIGN.md is the visual authority over the older palette in SPECS.md.
- [x] Confirm 9 additive tables, including demo_baseline_patches.
- [x] Confirm the MVP golden path uses Olavide 12, Ines García, Chiara Dubois, and Emma Dupont.
- [x] Confirm no real authentication is required; personas are selected from synthetic data.
- [x] Add the repository pull-request template using the required summary, scope, verification, manual-test, evidence, limitations, and rollback sections.
- [x] Record any user corrections directly in the source documents.
- [x] Run document consistency checks with rg and git diff --check.

**Manual acceptance:**

1. Read the resolved decisions in SPECS.md.
2. Confirm the colors, typography, table count, personas, and demo path.
3. Review the pull-request template and branch/PR matrix.
4. Reply APPROVED TASK 0.

Approved by the user in chat on 2026-12-12 and recorded on pull request #1.

**Gate:** Do not scaffold the application before approval.

---

### Task 1: Runnable Foundation and MySQL Connection

**Branch / PR:** codex/task-01-foundation-db-health → Task 01: Add the runnable foundation and database health check

**Files:**

- Create: package.json, tsconfig.json, next.config.ts, postcss.config.mjs
- Create: src/app/layout.tsx, src/app/page.tsx, src/app/globals.css
- Create: src/app/api/health/route.ts
- Create: src/lib/env.ts, src/lib/prisma.ts
- Create: prisma/schema.prisma
- Create: src/app/api/health/route.test.ts

**Interfaces:**

- Produces: prisma, GET /api/health, base layout, and test/build scripts.

- [x] Write a failing health-route test for app, database, and timestamp fields.
- [x] Scaffold the minimal Next.js application.
- [x] Introspect or map the 11 supplied tables without altering them.
- [x] Add the 9 empty additive models.
- [x] Implement validated DATABASE_URL loading.
- [x] Implement GET /api/health with a SELECT 1 database check.
- [x] Run unit tests, typecheck, lint, build, and Prisma validation.

**Manual acceptance:**

1. Open the home page and confirm it renders.
2. Open /api/health.
3. Confirm app is ok and database is connected.
4. Stop MySQL temporarily and confirm health reports the database failure clearly, then restart it.
5. Reply APPROVED TASK 1.

---

### Task 2: Idempotent Demo Reset and Hero Personas

**Branch / PR:** codex/task-02-demo-reset-personas → Task 02: Add idempotent demo reset and hero personas

**Files:**

- Create: src/lib/demo-reset.ts
- Create: src/app/api/demo/reset/route.ts
- Create: src/app/api/personas/route.ts
- Create: src/lib/demo-reset.test.ts
- Create: tests/fixtures/hero-personas.ts

**Interfaces:**

- Consumes: prisma.
- Produces: resetDemo(), POST /api/demo/reset, and GET /api/personas.

- [x] Write failing tests proving reset can run twice and produces the same database state.
- [x] Record baseline values before modifying supplied rows.
- [x] Remove all demo-prefixed rows and clear additive workflow rows.
- [x] Seed Ines, Chiara, Emma preferences, and two synthetic write-up examples.
- [x] Return the four hero persona presets from GET /api/personas.
- [x] Run tests twice against the local MySQL database.

**Manual acceptance:**

1. Call Reset Demo twice.
2. Confirm both calls succeed.
3. Open /api/personas and confirm Ops, Ines, Chiara, and Emma appear.
4. Verify no duplicate demo records are created.
5. Reply APPROVED TASK 2.

---

### Task 3: Portal-Native Shell and Persona Switching

**Branch / PR:** codex/task-03-app-shell-personas → Task 03: Build the portal-native shell and persona switching

**Files:**

- Modify: src/app/layout.tsx, src/app/globals.css
- Create: src/components/shell/AppShell.tsx
- Create: src/components/shell/PersonaSwitcher.tsx
- Create: src/components/shell/NotificationButton.tsx
- Create: src/components/shell/ConnectionStatus.tsx
- Create: src/components/shell/ResetDemoButton.tsx
- Create: src/lib/persona-context.tsx
- Create: tests/e2e/shell.spec.ts

**Interfaces:**

- Consumes: GET /api/personas, GET /api/health, POST /api/demo/reset.
- Produces: selected persona context shared by all pages.

- [ ] Write failing browser tests for navigation, persona persistence, and mobile sidebar behavior.
- [ ] Build the portal-native desktop sidebar and mobile top bar.
- [ ] Add Ops, Member, and Newcomer navigation.
- [ ] Implement persona selection and local persistence.
- [ ] Display connection status, notifications placeholder, and Reset Demo.
- [ ] Verify desktop and 390px layouts.

**Manual acceptance:**

1. Compare the shell visually with the Cohabs hackathon portal.
2. Switch between all four personas.
3. Refresh and confirm the selected persona remains.
4. Test desktop and narrow mobile widths.
5. Run Reset Demo from the shell.
6. Reply APPROVED TASK 3.

---

### Task 4: Operations Overview and Vacancy List

**Branch / PR:** codex/task-04-ops-overview → Task 04: Add the operations overview and vacancy list

**Files:**

- Create: src/app/ops/page.tsx
- Create: src/app/api/ops/overview/route.ts
- Create: src/app/api/ops/rooms/route.ts
- Create: src/lib/ops-queries.ts
- Create: src/components/ops/KpiStrip.tsx
- Create: src/components/ops/VacancyFilters.tsx
- Create: src/components/ops/VacancyTable.tsx
- Create: src/lib/ops-queries.test.ts
- Create: tests/e2e/ops-overview.spec.ts

**Interfaces:**

- Produces: portfolio KPIs and filterable room rows used by later candidate panels.

- [ ] Write failing query tests for supplied baseline counts and filters.
- [ ] Implement overview aggregation from real mock data.
- [ ] Implement city, house, stage, and search filters.
- [ ] Display the KPI strip and vacancy table.
- [ ] Add loading, empty, query-error, and disconnected states.
- [ ] Run unit and browser tests.

**Manual acceptance:**

1. Open /ops.
2. Compare at least three KPI values with Adminer.
3. Filter by city and house.
4. Search by room or house.
5. Confirm empty and reset-filter states are understandable.
6. Reply APPROVED TASK 4.

---

### Task 5: House Blueprint and Priority Claims

**Branch / PR:** codex/task-05-blueprint-priority → Task 05: Add house blueprints and priority claims

**Files:**

- Create: src/app/api/houses/[houseId]/blueprint/route.ts
- Create: src/app/api/priority-claims/route.ts
- Create: src/lib/blueprint.ts
- Create: src/components/blueprint/HouseBlueprint.tsx
- Create: src/components/blueprint/FloorRow.tsx
- Create: src/components/blueprint/RoomTile.tsx
- Create: src/components/member/PriorityClaimDialog.tsx
- Create: src/lib/blueprint.test.ts
- Create: tests/e2e/priority-claim.spec.ts

**Interfaces:**

- Produces: house chemistry, floor-room data, and place/cancel priority claim behavior.

- [ ] Write failing tests for floor ordering, privacy, same-house enforcement, and duplicate prevention.
- [ ] Implement the blueprint query and House Chemistry DNA.
- [ ] Render Olavide 12 floor by floor.
- [ ] Allow Chiara to join and cancel Room 35's priority queue.
- [ ] Hide current occupant lease-end information before notice.
- [ ] Run unit and browser tests.

**Manual acceptance:**

1. Open Chiara's Member Hub.
2. Inspect Olavide 12 by floor.
3. Claim Room 35 and confirm queue position #1.
4. Refresh and confirm the claim remains.
5. Cancel and rejoin the queue.
6. Confirm private lease timing is not shown.
7. Reply APPROVED TASK 5.

---

### Task 6: Give Notice and Retention/Relocation Matching

**Branch / PR:** codex/task-06-notice-matching → Task 06: Add notice interception and relocation matching

**Files:**

- Create: src/app/member/page.tsx
- Create: src/app/api/notices/route.ts
- Create: src/app/api/geocode/route.ts
- Create: src/lib/validation.ts
- Create: src/lib/geocode.ts
- Create: src/lib/house-coordinates.ts
- Create: src/lib/matchmaker.ts
- Create: src/components/member/NoticeForm.tsx
- Create: src/components/member/MatchCard.tsx
- Create: src/lib/matchmaker.test.ts
- Create: src/lib/geocode.test.ts
- Create: tests/e2e/give-notice.spec.ts

**Interfaces:**

- Produces: submitNotice(), geocodeWorkplace(), scoreRoom(), exit notices, top-three proposals, and Stage 1 cascade creation.

- [ ] Write failing tests for all four notice reasons and their candidate restrictions.
- [ ] Write exact scoring-boundary tests for budget, dates, vibe, and distance.
- [ ] Implement cached geocoding and offline city-hub fallback.
- [ ] Implement deterministic scoring and template explanations.
- [ ] Implement Zod notice validation.
- [ ] Submit notice transactionally and create the initial House Dibs cascade.
- [ ] Display Ines's Paris relocation matches immediately.
- [ ] Test with OpenAI and network access disabled.

**Manual acceptance:**

1. Reset the demo.
2. Select Ines and submit Moving City to Paris with Station F.
3. Confirm a House Dibs cascade is created for Room 35.
4. Confirm exactly three Paris matches with score breakdown and distance.
5. Disconnect or disable the API key and repeat.
6. Test validation for missing destination city.
7. Reply APPROVED TASK 6.

---

### Task 7: Stage 1 House Dibs Swap and Domino Cascade

**Branch / PR:** codex/task-07-house-dibs-cascade → Task 07: Add House Dibs swaps and domino cascades

**Files:**

- Create: src/lib/cascade.ts
- Create: src/lib/transfers.ts
- Create: src/app/api/transfers/express/route.ts
- Create: src/app/api/members/[memberId]/dashboard/route.ts
- Create: src/components/member/HouseDibsBanner.tsx
- Create: src/components/member/ExpressTransferButton.tsx
- Create: src/lib/cascade.test.ts
- Create: tests/e2e/house-dibs-swap.spec.ts

**Interfaces:**

- Consumes: priority claims and notice cascade.
- Produces: claimHouseDibs(), signed lease, old-lease switch, and child cascade.

- [ ] Write failing transaction tests for FIFO priority, wrong member, expired window, and duplicate claim.
- [ ] Implement House Dibs notifications.
- [ ] Implement the eligible Stage 1 swap transaction.
- [ ] End the old lease with switchRoom.
- [ ] Create the child cascade for the member's old room.
- [ ] Enforce the maximum of two cascade hops.
- [ ] Display the 48-hour banner and updated room states.

**Manual acceptance:**

1. Complete Tasks 5 and 6's scenario.
2. Switch to Chiara and inspect the Room 35 notification.
3. Claim Room 35.
4. Confirm Room 35 is attributed to Chiara.
5. Confirm Room 18 enters a new cascade with hop count 1.
6. Attempt the claim a second time and confirm it is rejected safely.
7. Reply APPROVED TASK 7.

---

### Task 8: Newcomer Profile and Matched Room Pool

**Branch / PR:** codex/task-08-newcomer-room-pool → Task 08: Add newcomer profiles and the matched room pool

**Files:**

- Create: src/app/apply/page.tsx
- Create: src/app/api/newcomers/profile/route.ts
- Create: src/app/api/newcomers/[memberId]/pool/route.ts
- Create: src/components/apply/PreferencesForm.tsx
- Create: src/components/apply/RoomPool.tsx
- Create: src/components/apply/RoomMatchCard.tsx
- Create: src/lib/newcomers.ts
- Create: src/lib/newcomers.test.ts
- Create: tests/e2e/newcomer-pool.spec.ts

**Interfaces:**

- Produces: newcomer profile persistence and ranked room proposals.

- [ ] Write failing validation and ranking tests.
- [ ] Implement the multi-step preferences form.
- [ ] Persist member, application, and applicant preferences.
- [ ] Return only eligible rooms in the selected city.
- [ ] Render score breakdown, explanation, vibe, clubs, and distance.
- [ ] Add loading, no-match, invalid-input, and geocode-fallback states.

**Manual acceptance:**

1. Select Emma or New Applicant.
2. Submit Madrid preferences.
3. Confirm the pool is ranked and explanations match the breakdown.
4. Change budget and atmosphere and confirm ranking changes.
5. Submit invalid budget and confirm helpful validation.
6. Reply APPROVED TASK 8.

---

### Task 9: Stage 2 Live Market and Dynamic Newcomer Push

**Branch / PR:** codex/task-09-live-market-push → Task 09: Add the Live Market and dynamic newcomer pushes

**Files:**

- Create: src/app/api/ops/cascades/[cascadeId]/fast-forward/route.ts
- Create: src/app/api/notifications/route.ts
- Create: src/app/api/notifications/[id]/read/route.ts
- Modify: src/lib/cascade.ts
- Create: src/lib/notifications.ts
- Modify: src/components/shell/NotificationButton.tsx
- Create: src/components/shell/NotificationInbox.tsx
- Create: src/lib/dynamic-push.test.ts
- Create: tests/e2e/dynamic-push.spec.ts

**Interfaces:**

- Produces: promoteToLiveMarket(), dynamic proposals at 65% or higher, and notification inbox data.

- [ ] Write failing tests for expiry, fast-forward, threshold boundaries, and duplicate push prevention.
- [ ] Promote Room 18 from House Dibs to Live Market.
- [ ] Score all active Madrid newcomers.
- [ ] Persist proposals and notifications for scores of at least 65%.
- [ ] Mark pushed proposals as new.
- [ ] Display the notification and newly freed badge in Emma's pool.

**Manual acceptance:**

1. Reset and replay through Room 18's child cascade.
2. Fast-forward Room 18 from Ops.
3. Switch to Emma.
4. Confirm a new notification and highlighted room appear without duplicate proposals.
5. Mark the notification read and refresh.
6. Reply APPROVED TASK 9.

---

### Task 10: Newcomer Signing and First-to-Sign Conflict

**Branch / PR:** codex/task-10-first-to-sign → Task 10: Add transactional first-to-sign lease confirmation

**Files:**

- Create: src/app/api/newcomers/sign/route.ts
- Create: src/components/apply/SigningDialog.tsx
- Create: src/components/apply/RoomTakenState.tsx
- Modify: src/lib/transfers.ts
- Create: src/lib/signing.test.ts
- Create: tests/e2e/signing.spec.ts

**Interfaces:**

- Produces: signAsNewcomer() with a transactional room lock and competing-proposal expiry.

- [ ] Write failing tests that launch two concurrent signing attempts.
- [ ] Validate employment, simulated document number, terms, and IDs.
- [ ] Implement the two-step confirmation dialog.
- [ ] Create the signed lease and mark the application won.
- [ ] Mark the cascade attributed and expire competing proposals.
- [ ] Return 409 with a recoverable Room Taken state to the loser.

**Manual acceptance:**

1. Open the same room as two personas or browser tabs.
2. Complete signing in the first tab.
3. Attempt signing in the second tab.
4. Confirm only one lease exists.
5. Confirm the second tab shows Room was just claimed and returns to the pool.
6. Reply APPROVED TASK 10.

---

### Task 11: Transfer Guardrails and Human Review Queue

**Branch / PR:** codex/task-11-transfer-review → Task 11: Add transfer guardrails and human review

**Files:**

- Create: src/app/api/ops/reviews/route.ts
- Create: src/app/api/ops/reviews/[requestId]/decision/route.ts
- Create: src/components/ops/ReviewQueue.tsx
- Create: src/components/ops/ReviewDecisionDialog.tsx
- Modify: src/lib/transfers.ts
- Create: src/lib/eligibility.ts
- Create: src/lib/eligibility.test.ts
- Create: tests/e2e/transfer-review.spec.ts

**Interfaces:**

- Produces: checkTransferEligibility(), review requests, and approved/rejected transfer decisions.

- [ ] Write failing tests for unresolved write-up and the 179/180/181-day cooldown boundary.
- [ ] Route write-up members to pending review.
- [ ] Route cooldown members to call scheduling.
- [ ] Display eligibility status in Member Hub.
- [ ] Display review context and actions in Ops.
- [ ] On approval, rerun room availability and execute the same signing transaction.
- [ ] On rejection, preserve the current lease and explain the result.

**Manual acceptance:**

1. Test the seeded write-up member.
2. Confirm one-click becomes Request Human Review.
3. Test the cooldown member and choose a call slot.
4. Open Ops Review Queue.
5. Approve one request and reject another.
6. Confirm the database and member UI reflect both decisions.
7. Reply APPROVED TASK 11.

---

### Task 12: Full Olavide 12 Demo Reset and Golden Path

**Branch / PR:** codex/task-12-golden-path → Task 12: Complete the repeatable Olavide 12 golden path

**Files:**

- Modify: src/lib/demo-reset.ts
- Create: src/app/api/ops/rooms/[roomId]/candidates/route.ts
- Create: src/components/ops/CandidatePanel.tsx
- Create: tests/e2e/golden-path.spec.ts
- Create: tests/e2e/reset-after-demo.spec.ts

**Interfaces:**

- Produces: a repeatable end-to-end pitch flow and candidate tiers.

- [ ] Complete the candidate panel with House Dibs, members, and newcomers.
- [ ] Automate the full Ines → Chiara → Emma golden path in Playwright.
- [ ] Verify zero duplicate leases and the expected two attributed rooms.
- [ ] Verify vacancy-saved KPIs update.
- [ ] Run Reset Demo after every major intermediate state.
- [ ] Prove the baseline is restored every time.

**Manual acceptance:**

1. Perform the complete 10-minute demo without terminal or Adminer intervention.
2. Confirm every persona transition and notification is understandable.
3. Confirm Room 35 and Room 18 finish attributed.
4. Confirm Ops shows the payoff.
5. Click Reset Demo and replay it.
6. Reply APPROVED TASK 12.

---

### Task 13: Responsive, Accessibility, Failure-State, and Deployment QA

**Branch / PR:** codex/task-13-release-qa → Task 13: Complete responsive, accessibility, and release QA

**Files:**

- Modify: relevant UI components and styles only when a verified defect exists.
- Create: tests/e2e/accessibility.spec.ts
- Create: tests/e2e/responsive.spec.ts
- Create: docs/qa-report.md
- Create: .env.example

**Interfaces:**

- Produces: a deployable, documented, verified release candidate.

- [ ] Test 390px, 768px, 1024px, and 1440px.
- [ ] Test keyboard navigation and visible focus.
- [ ] Test loading, empty, validation, disconnected DB, geocode failure, and 409 conflict.
- [ ] Run unit tests, browser tests, lint, typecheck, and production build.
- [ ] Record remaining non-blocking limitations.
- [ ] Configure production environment without committing secrets.
- [ ] Deploy only after the user explicitly authorizes deployment.

**Manual acceptance:**

1. Test desktop and mobile layouts.
2. Complete the golden path using keyboard where practical.
3. Review the QA report.
4. Open the production deployment if authorized.
5. Reply APPROVED TASK 13.

---

### Task 14: README, Pitch Evidence, and Submission Package

**Branch / PR:** codex/task-14-submission-docs → Task 14: Complete documentation and the submission package

**Files:**

- Modify: README.md
- Create: docs/demo-script.md
- Create: docs/architecture.md
- Create: docs/screenshots/*
- Modify: SPECS.md only if implementation decisions changed.

**Interfaces:**

- Produces: repository documentation and the information needed for the hackathon submission.

- [ ] Document setup, environment, database, reset, tests, and demo personas.
- [ ] Add architecture and data-flow diagrams.
- [ ] Record final screenshots or video references.
- [ ] Rehearse the 10-minute script against the deployed build.
- [ ] Prepare repository URL, project description, deck URL, and demo URL.
- [ ] Ask the user for confirmation before submitting through the hackathon tool.

**Manual acceptance:**

1. Follow README setup from a clean checkout.
2. Run the demo script exactly as written.
3. Review all deliverable links and description.
4. Reply APPROVED TASK 14.
5. Only then submit, after a separate explicit confirmation.

---

## Current Gate

**PLAN REVIEW — no application code has started.**

Please review this checklist. Task 0 begins in codex/task-00-contract-alignment only after you confirm that the task order, branch names, PR standards, comment standards, and manual approval protocol match what you want.

