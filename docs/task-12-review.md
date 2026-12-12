# Task 12 — Repeatable Olavide 12 journey

Branch: `codex/task-12-golden-path`, based on `033938558b5c81daa058ba699b3f989d61ffbe1a`.

This slice adds the Ops candidate panel and real Playwright browser coverage. Reset now refreshes the current workflow and notification inbox so a signed confirmation cannot survive a successful reset on screen. The existing database restoration engine is retained; no supplied schema changes or migrations.

## Run and test locally

MySQL must be running locally at port 3307 with the supplied dataset and all 20 tables. These tests reset the shared **local** demo database; coordinate with teammates using that local instance. They must not run against the hosted pitch database. The Playwright configuration rejects remote database hosts and uses its own local server at port 3212.

From Git Bash:

```bash
cd /c/Users/omars/.codex/worktrees/task-12-golden-path/olavide
npm ci
npx prisma generate
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm run start -- -p 3112
```

If Microsoft Edge is already installed on Windows, use `PLAYWRIGHT_CHANNEL=msedge npm run test:e2e` instead of downloading Chromium. Let each database suite finish before starting another. Stop the browser-test server before building or running the manual preview in the same checkout.

## Manual acceptance

1. Open `http://localhost:3112/ops` and click **Reset demo**. Confirm that the loaded KPIs show no active demo cascades or vacancy-saved attribution. The baseline uses the supplied mock-data snapshot.
2. Select Chiara, open Member Hub, select Room 35 and join its priority queue.
3. Select Ines, open Give Notice, use 2027-01-10 and Moving to another city → Paris. Submit and inspect her relocation matches.
4. As Ops, filter Madrid / Olavide 12, search `#35`, and open **View candidates**. Chiara appears in the House Dibs tier with her priority and eligibility. Empty tiers have an explicit empty state.
5. As Chiara, open Member Hub, confirm the express transfer into Room 35. Her cooldown activates and Room 18 enters its priority window.
6. As Ines, sign a Paris match available by Jan 10; the rehearsed destination is Saint Maur 55, Room 8. Her signed confirmation persists after reload, and Room 35 stays attributed to Chiara.
7. As Ops, find Room 18 and use **Fast-forward 48h → Open Market**. Open its candidate panel. Emma appears in the newcomer tier with her current score, factors and newly freed offer status.
8. As Emma, inspect the notification and newly freed Room 18 card. Complete Apply & Sign with employment, `SIMULATED-DEMO1234` and simulated terms. Reload: signed confirmation persists.
9. Return to Ops. Room 35 and Room 18 are attributed, each with one signed replacement. Opening their candidates shows the winner and no remaining actionable candidates. Ines's Paris room is a third attribution outside Olavide 12.
10. With the rehearsed Paris destination, the monthly rent proxy is €3,110: €1,300 + €880 in Madrid and €930 in Paris. This is the app's illustrative rent-protected metric, not realised revenue or measured vacancy days saved.
11. Reset from the current page. Signed/notice/market/candidate state and the inbox refresh without a manual page reload. Replay the journey.
12. Check the expanded candidate panel at 390px. Details stack below the table at the page width; reading them does not require scrolling the wide vacancy table horizontally.
13. Reply **APPROVED TASK 12** after the manual test. Task 13 remains separate.

## Candidate API and rules

`GET /api/ops/rooms/[roomId]/candidates` returns the room, current stage, signed winner and three ranked tiers. Invalid IDs return 400, missing rooms 404 and unavailable data 503 with a retry message.

- House Dibs: same-house current residents with watching/notified claims, ordered by the same departure-filtered queue used for signing. Watchers who give notice or already have a signed upcoming lease do not block the next resident's position.
- Existing members: saved retention offers and unresolved transfer requests, with current conduct/cooldown eligibility. These are recorded intentions, not a claim that every resident wants to move.
- Newcomers: current city/application/preference matches from the same matching engine as their pool, ranked by score. A legacy nurtured lead with a current offer can appear; a terminal application cannot. This keeps imported Emma visible after the push without changing her supplied application at reset.
- A signed or attributed room shows its winner rather than actionable candidates. Off-market rooms have no candidates. Inspecting candidates creates no proposals and does not fast-forward a cascade.
- The tracked count in the table counts persisted proposals; the expanded tiers also include priority watchers and computed current matches, so totals can differ.

No manual Send Offer endpoint is added by this task; dynamic newcomer pushes and the existing member review/signing paths remain responsible for mutations.

## Automated evidence

The Playwright golden-path spec drives the UI from priority watch through Ines's retention and Emma's signing, then asserts the two Olavide attributions, one signed lease per target and the KPI payoff. The reset spec checks every intermediate stage, hashes all supplied rows across all 11 original tables, verifies workflow cleanup and seeded demo records, and repeats reset to prove idempotency.

The focused service tests cover candidate tiering, current eligibility, closed applications, read-only inspection and HTTP errors. The deferred late-destination regression checks that rejected date coordination preserves the original notice, both rooms and the signed replacement.

Final code commit `730246f`: **94 tests across 26 Vitest files**, plus **8 Playwright tests** using installed Microsoft Edge. After the review fix, the complete browser journey took 51.2 seconds and the full browser run 1.6 minutes. Lint, TypeScript and the production build passed again. Browser traces and reports are ignored; full run logs are retained in the task's local review workspace.

RED→GREEN evidence: the candidate engine was missing before its tests; the signed-state reset regression failed before the shell remount; the candidate panel exceeded 390px before moving below the table. The full UI run also caught early clicks during promotion and persona restoration, now blocked until those transitions complete.

Independent review found one important mismatch: a watcher who had given notice stayed in Ops priority while signing skipped them. Its regression failed with that watcher first and the next resident second, then passed after Ops reused `priorityMembers()`. The final 94-test and 8-browser checks include this fix. No other review findings remain open.

Production-build browser smoke also passed. At a 390px viewport, candidate details measured 313px wide, and document client/scroll widths were both375px (15px scrollbar). Reset cleared the expanded panel and filters without reloading. The local database was restored after the screenshots; the hosted pitch database was not changed.

![Desktop candidates](screenshots/task-12/desktop.png)
![Mobile candidates](screenshots/task-12/mobile.png)

## Limits and rollback

Calls and signing remain synthetic. Existing dependency audit findings are reserved for Task 13 security/deployment QA; this task does not force dependency upgrades. Run only local acceptance here; no production redeploy is part of Task 12.

Use Reset Demo before reverting the task commits. The candidate endpoint is read-only and needs no database migration rollback. Test reports and traces stay ignored; the worktree remains available for manual review.
