# Task 09 manual review

Parent browser checks passed: Ops fast-forward of Room 18, Emma's notification and newly-freed pool badge, persistent mark-read state, Madrid market filtering, and 390px layout (scroll width equals viewport width). Preference regeneration was separately corrected and verified by two regression tests; full suite now has 62 passing tests.

![Desktop market](screenshots/task-09/desktop.png)
![Mobile market and inbox](screenshots/task-09/mobile.png)
![Pushed room pool](screenshots/task-09/pool.png)

Branch: `codex/task-09-live-market-push`  
Base: `dae9892b4d18d159190cb4a48a1272929077ee36`

1. Run MySQL and start this checkout with `npm run dev`. Open `/ops`.
2. Reset Demo. Select Ines, open Give Notice, submit the current lease with a future move-out date (for example 10 January 2027), reason Other.
3. Select Chiara. Open Member Hub and claim Room 35. Her old Room 18 now has a child House Dibs cascade.
4. Open Ops, filter Madrid / Olavide 12, locate Room 18. Click **Fast-forward 48h → Open Market**. Expect Live Market status and a newcomer notification count.
5. Open **Live Market**. Filter Madrid; Room 18 is visible. Existing members can browse the same availability as newcomers.
6. Select Emma, open Find a home. Expect Room 18 with **NEWLY FREED · NEW MATCH FOR YOU** and transparent score factors.
7. Open the notification bell. Expect Room 18's notification. Click **Mark read**, close the inbox, refresh the page, reopen. Expect persisted Read status and a lower unread count.
8. Retry the fast-forward API for the same cascade with `{}`. Expect `pushed: 0`; Room 18 still appears once and no second notification exists.
9. At 390px, check market filters/cards and notification inbox stay within the viewport. With the keyboard open the bell, tab through inbox actions, press Escape, and confirm focus returns to the bell.
10. Reset Demo. Room 18 returns to the baseline and demo cascade/proposal/notification mutations disappear.

API additions: `GET /api/market/rooms?cityId=cty_mad`, `POST /api/ops/cascades/:cascadeId/fast-forward` with `{}`, `GET /api/notifications?memberId=usr_02196`, `PATCH /api/notifications/:id/read` with `{ "memberId": "usr_02196" }`.

Known limits: expiry is swept when the market or public newcomer pool is read, without a background scheduler. The inbox refreshes on open, window focus, every 30 seconds, and after the Ops action. Existing-member transfer execution is visibly disabled until Task 11. Signing belongs to Task 10. This prototype uses the existing synthetic persona identity boundary. Browser evidence is collected by the controlling reviewer.

Rollback: revert the task commit. No schema migration was introduced. Reset Demo restores supplied rows modified by the replay and removes demo workflow rows.
