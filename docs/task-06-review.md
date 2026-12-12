# Task 6 — Notice and relocation matching

Run the app on this branch with `npm run dev -- --port 3106`, then open http://localhost:3106/notice.

1. Reset Demo, refresh the page, and select Ines García.
2. Leave the move-out date as 10 January 2027. Choose Moving to another city.
3. Try submitting without a destination: the form must require a destination.
4. Choose Paris, enter Station F, Paris, and submit.
5. Expect a saved notice, a 48-hour House Dibs window on Room 35, and three Paris match cards with scores and approximate distances.
6. Refresh: the same cards and House Dibs expiry must remain visible.
7. Open Member Hub: Room 35 should be in House Dibs.
8. Reset Demo, refresh, and repeat without workplace input. Expect three matches with proximity marked Not used.
9. Repeat with Too expensive (only cheaper same-city rooms), House / roommate issues (other same-city houses), and Other (no offers).

The service integration test in `tests/e2e/give-notice.spec.ts` verifies persisted notice/cascade/proposals, duplicate protection, lease ownership, validation, and baseline restoration. Browser acceptance is manually verified; this repository does not yet have a Playwright runner.

## Location and scoring decisions

- Network and OpenAI keys are unnecessary. Explanations use deterministic templates.
- All 24 house coordinates are district approximations, not verified street points. The UI labels distances as approximate straight-line estimates.
- `GEOCODE_ONLINE=true` enables the optional Nominatim lookup; `GEOCODE_URL` changes the provider. Default is curated offline city/workplace hubs.
- Nominatim requests use a cache, timeout, identifying User-Agent, and a single-process request queue limited to one request per second. Review the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) before enabling it. This single-process demo limiter is not a distributed deployment limiter.
- In-budget rent scores 100. Over-budget score falls by 10 per €50, to a floor of zero. Compatible vibes are calm/cosy, creative/lively, and professional/calm; a matching club adds 10 points, capped at 100. Without a workplace, weights are 38% budget, 31% dates, 31% vibe.
- Saved proposal snapshots preserve original rankings across page reloads. Transfer execution, notifications, and expiry promotion belong to later tasks.
- After Reset Demo, refresh the current page to reload its data.

## Verification

Desktop and 390px mobile checks exercised the Ines → Paris → Station F flow with three visible cards. Mobile content width matched the viewport (390px) with no horizontal overflow.

![Desktop notice results](screenshots/task-06/desktop.png)

![Mobile notice results](screenshots/task-06/mobile.png)

No schema changes. Reset Demo restores the supplied room availability and lease move-out date using baseline patches. Reverting the Task 6 commit removes this feature; use Reset Demo first if restoring the demo baseline is desired.
