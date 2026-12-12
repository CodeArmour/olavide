# Task 8 — Newcomer preferences and matched room pool

Branch: `codex/task-08-newcomer-room-pool`, based on merged Task 6 (`62a6116`). Task 7 is an independent PR. The user requested both tasks as one review batch.

## Manual review

Run MySQL, then `npm run dev -- --port 3108` in this task's worktree. Open http://localhost:3108/apply.

1. Select Emma. Review her saved Madrid preferences and initial pool.
2. Choose 2027-01-10 and a 600–1200 budget, then Next. Select Lively, enter interests and Gran Vía, Madrid, then save.
3. Expect ranked Madrid rooms with budget/date/vibe/proximity factors, approximate distances, interests, city-club context and explanations.
4. Change budget and atmosphere and save again. Scores/ranking should change. Maximum budget below minimum must produce a helpful error.
5. Choose New applicant, enter synthetic contact details with an example.com email, complete both steps and save.
6. The URL gains applicant=usr_demo_.... Refresh it: the same new profile and pool must return.
7. Reset Demo and refresh. Deleted demo-profile URLs recover to a fresh or baseline persona state. Use New applicant to start again.
8. Test desktop and 390px. Do not run Task 7 and Task 8 integration tests simultaneously: they share Reset Demo's database.

## Implementation and decisions

- `POST /api/newcomers/profile` validates identity, city, ordered budget, calendar date, duration, atmosphere, interests and optional workplace/notes.
- Existing synthetic identities are read-only; editable application/preferences use demo rows. New Applicant creates a demo member. Supplied Cohabs members and applications remain intact.
- Member locking serializes profile updates. Application, preferences, ranked proposals and new member creation commit in one transaction.
- `GET /api/newcomers/:memberId/pool` recomputes eligible rooms and ranks them using the Task 6 engine. Reserved, off-market, House Dibs and attributed rooms are excluded. Candidates remain in the selected city and within a 90-day upcoming availability horizon.
- Budget is a scoring factor, not a hard rent ceiling. Over-budget rooms receive a lower budget score, visible on each card.
- Legacy warm/social atmospheres normalize to Cosy/Lively in both the form and scoring.
- Approximate workplace estimates disclose possible city-centre fallback after reload. Deterministic explanations and offline hubs require no API key.
- New applicant identity is carried in its URL. Reset Demo removes demo members/applications/preferences/proposals without altering supplied rows.
- Signing, dynamic pushes, and production authentication belong to later tasks. This pool does not reserve a room.

## Evidence

47 tests passed. TypeScript, ESLint, production build and diff whitespace checks passed. Browser checks covered Emma's two-step save, budget validation, new-applicant creation/refresh, reset recovery and 390px layout (no horizontal overflow).

Tests in tests/e2e are API/service contracts; browser acceptance was manual.

![Desktop](screenshots/task-08/desktop.png)
![Mobile](screenshots/task-08/mobile.png)

Rollback: Reset Demo, then revert this task commit. No schema migration.
