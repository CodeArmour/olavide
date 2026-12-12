# Task 7 — House Dibs swaps and domino cascade

Branch: `codex/task-07-house-dibs-cascade`, based on merged Task 6 (`62a6116`). Task 8 is a separate, independent PR targeting the same main.

## Manual review

Run MySQL, then `npm run dev -- --port 3107` in this task's worktree. Open http://localhost:3107/member.

1. Reset Demo and refresh. Choose Chiara.
2. Open Room 35 and join its priority queue.
3. Switch to Ines, open Give Notice, keep 2027-01-10, choose Paris and Station F, Paris, then submit.
4. Switch to Chiara and open Member Hub / House Dibs. Expect the priority notification, Room 35 details, and the 48-hour remaining time.
5. Choose Claim room, review the confirmation, and confirm the simulated room swap.
6. Expect a signed lease confirmation, Room 35 attributed, and Room 18 in House Dibs. Refresh: the confirmation persists.
7. Duplicate claims return 409. An expired window, non-housemate, later FIFO watcher, existing departure, signed replacement, or review guardrail cannot execute the swap.
8. Reset Demo from this branch and refresh before testing Task 8. Both branches share MySQL; do not run their integration suites simultaneously.

## Implementation and decisions

- `POST /api/transfers/express` validates memberId and roomId. This slice implements House Dibs only.
- `GET /api/members/:memberId/dashboard` returns current/upcoming leases, notifications and eligible House Dibs opportunities.
- Source-lease and target-room locks protect against simultaneous notice/swap and competing claims. All signing, old-lease updates, cascade attribution, child cascade, notifications and baseline patches commit together.
- The old lease becomes finished with endType switchRoom and endDate equal to the move date. The new lease is signed for that future date. The original occupant can remain visible in the blueprint until move-in.
- Child hop 1 enters House Dibs; hop 2 enters Live Market. Automatic market promotion and newcomer pushes arrive in Task 9.
- Departing/reserved residents do not block child-room FIFO. A member whose outgoing room already has a notice or signed replacement must coordinate with Cohabs instead of creating another cascade.
- Existing write-ups and recent switches block autonomous signing. Full review-request routing is Task 11. Notifications appear in the Member Hub; the shell inbox is Task 9.
- Reset Demo restores supplied lease status/endType/endDate and room availability, then removes all demo leases and workflow rows. No schema changes.
- User requested Tasks 7 and 8 in one batch; separate branches and PRs retain independent review. Neither is merged before approval.

## Evidence

50 tests passed, including FIFO, same-house restrictions, expiry, duplicate rejection, source-lease concurrency, attributed-room protection, departing-watcher filtering, maximum hops and baseline restoration. TypeScript, ESLint, production build and diff whitespace checks passed. Browser checks exercised the full Chiara flow and 390px layout (scroll width 390px).

Tests under tests/e2e currently exercise API/service contracts; browser acceptance was manual.

![Desktop](screenshots/task-07/desktop.png)
![Mobile](screenshots/task-07/mobile.png)

Rollback: Reset Demo using this branch first, then revert the task commit. No migration to reverse.
