# Task 11 — Transfer guardrails and human review

Task branch: `codex/task-11-transfer-review`. Local preview: `http://localhost:3111` (start with `npm run start -- -p 3111` after build). No schema migration; supplied tables remain unchanged.

## Manual acceptance

1. Reset Demo, then choose **Conduct example 01** from the persona picker's **Transfer guardrail examples** group. The four golden-path personas remain first in their own group.
2. Open `/member`: eligibility says **Human Review Required**, with the seeded unresolved cleanliness summary. Open `/market`, select an available room in another house, and click **Request Human Review**. Confirm the request. The status shows `pending review`, the lease is unchanged, and the room stays available.
3. Choose **Cooldown example** (active synthetic resident usr_00010), open `/market`, and confirm **6-Month Cooldown Active**. Click **Book 15-min Switch Call**, choose a future date/time, then submit. Request history shows `call scheduled` and the selected time. Missing or past times cannot create a request.
4. Open `/ops` → **Open Human Review Queue**, or `/transfers`. Refresh if needed. The queue includes room context, full unresolved write-up evidence, recent transfer timestamp and preferred call time.
5. Approve the conduct request via **Review & approve** → **Approve & sign lease**. It signs only if availability is still valid, finishes the old lease, carries its deposit forward, attributes the target, expires competing offers and creates the outgoing cascade. If another signer won, the dialog displays a recoverable conflict and the review stays pending.
6. Reject the cooldown request with an explanation. Switch back to **Cooldown example**, open `/member`, and refresh updates. The rejected status, explanation and notification are visible; its old lease stays active.
7. Optional second write-up: **Conduct example 02** exposes the seeded serious house-rules incident and can be rejected independently.
8. Reset, select Ines and submit a Jan 10, 2027 move-out notice to Paris from `/notice`. Select Chiara, claim Room 35 from `/member`, and confirm. Chiara's badge immediately becomes **6-Month Cooldown Active**, even though the move date is in the future. Her existing signed upcoming lease prevents a second simultaneous lease.
9. Return to Ines's Paris matches and use **1-Click Express Transfer** on a room available by Jan 10. The destination starts Jan 10, the original Room 35 notice/cascade remains attributed to Chiara, and notice status becomes `retained_transfer`. No duplicate Room 35 cascade is created. A destination available later than the committed departure requires Cohabs date coordination.
10. Check `/market`, `/member` and `/transfers` at 390px. Controls wrap, evidence stacks, the call input has a persistent label, and the native decision dialog supports keyboard focus and Escape.
11. Reset Demo twice. Requests and mutations disappear; the two write-ups and reset-safe synthetic cooldown history return.

## Implementation decisions

- Exact cooldown boundary: elapsed **179 days blocks**, **180 and 181 days allow** autonomous transfer. New transfers use the actual attributed-cascade event timestamp linked to the signed lease, rather than a future old-lease end date. Historical supplied switches fall back to their completed end date.
- Calls are local mock bookings stored in `transfer_requests`, without calendar or outbound messaging.
- `les_demo_cool` is a synthetic finished historical switch for active resident `usr_00010`, 30 days before Reset Demo. It exists solely to demonstrate call booking while preserving all supplied history. Reset recreates it. This adds one synthetic historical switch to demo analytics.
- Review requests reserve no rooms. Approval reruns the same locked member transfer and attribution transaction. Guardrails cover both Stage 1 and Stage 2 APIs.
- Retention keeps the already published departure date and reuses its outgoing notice cascade, including an attributed/signed replacement. Later destination availability requires coordination instead of changing an existing replacement's dates.
- No production authentication, real identity verification or actual phone scheduling is introduced.

## Automated verification

Final command results and commit are recorded in the Task 11 implementer report. Integration suites run sequentially against the synthetic local MySQL database at port 3307. HTTP specs use the repository's existing Vitest route-handler style; browser acceptance is recorded separately by the controller.

## Rollback

Use Reset Demo to restore captured source-lease and room fields and remove demo workflow rows, then revert the Task 11 commit. The supplied schema has not changed.

## Browser evidence

Verified conduct request and call slot in Ops; approved conduct transfer; rejected cooldown request with persisted explanation and member notification. Verified Chiara immediate cooldown and Ines Paris retention after Chiara claimed Room 35. At 390px, queue and signing dialog measured clientWidth=scrollWidth=375 (15px scrollbar); amounts and controls visible. [Queue desktop](screenshots/task-11/desktop.png), [queue mobile](screenshots/task-11/mobile.png), [retention](screenshots/task-11/retention.png), [signing mobile](screenshots/task-11/signing-mobile.png).

Final browser retest passed at code commit `56e67ea`: Escape and Close returned focus to the exact Apply & Sign button; successful signing returned focus to the application heading after the room button disappeared. Ines's confirmed transfer replaced the old matches and remained confirmed after reload. Independent scoped re-review approved both corrections. The 89-test full suite and the 23-test focused fix checks passed, as did TypeScript, lint and the production build.

## Batch decisions and follow-up

- The user authorized Tasks 9–11 together. They used separate branches/PRs; 9 and 10 were manually merged before 11 was published. Worktrees and review artifacts are preserved for manual testing.
- Actual market/review pages and their API entry points were included even where the plan's file map omitted them; this adds scoped UI files needed for manual acceptance.
- Database suites ran sequentially because Reset Demo clears the shared synthetic database.
- Exactly 180 elapsed days permits another autonomous transfer. The cooldown example adds one reset-safe synthetic historical switch; it appears in demo analytics.
- Retention preserves the published departure and any signed replacement. A later destination requires coordination rather than changing those dates.
- Tasks 12–14, production authentication, real identity verification, calendar invitations, an independent expiry scheduler, and currency conversion remain outside this batch. Calls are mock bookings, expiry is swept on reads, and deposits carry over without conversion.
- Deferred test: explicitly assert that a destination later than the committed departure is rejected without changing the existing replacement, notice or destination. The production guard exists; add this focused regression during Task 12.

