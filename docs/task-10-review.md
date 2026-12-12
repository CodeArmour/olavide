# Task 10 manual review

Branch: `codex/task-10-first-to-sign`. Base: `5d6119de858e1db9bae0b74d0d0cecbd4d44a4d0`.

This slice adds newcomer signing. Existing-member transfer reviews remain Task 11. All signing is synthetic; never supply a real identity document or document number.

## Two applicants, one room

1. Start the app using the review URL supplied by the parent agent and Reset Demo.
2. Select Emma Dupont and open `/apply`. Choose any available room and click **Apply & Sign**. Record its room number and house.
3. Confirm Emma's contact details, select employment, keep `SIMULATED-DEMO1234`, and continue. The review shows monthly rent, monthly charges, total, deposit, and effective move-in date. Leave this tab on Step 2.
4. In a separate tab, open `/apply`, click **New applicant**, and save a synthetic profile using an `example.com` email, Madrid, and 2027-01-10. Choose the same room and reach Step 2.
5. Accept the simulated terms and click **Sign Lease** in the first tab. Expect **Your lease is signed**. Close the dialog and refresh the page: the signed confirmation remains and Apply & Sign actions disappear.
6. Submit the stale second tab. Expect **Room was just claimed**. Click **Return to room pool**: preferences remain, the room disappears, and other matches can be selected. The loser's inbox includes the room-taken notice.
7. Verify exactly one signed lease for that room using the integration test or a read-only database query; the winning application is `won`, winning proposal is `signed`, and competing pending offers are `expired_taken`.
8. Reset Demo twice. Confirm the synthetic lease/applicant disappears and Emma's original application status and employment are restored.

## Golden-path Live Market room

1. Reset Demo. As Ines, give notice for Room 35 on 2027-01-10.
2. As Chiara, claim Room 35 through House Dibs. As Ops, fast-forward Room 18's House Dibs window.
3. As Emma, open the newly freed Room 18 in `/apply` and complete the signing steps. Its existing cascade becomes attributed; no duplicate cascade is created.

## Keyboard and mobile

- At 390px, confirm dialog text and all review amounts remain visible; the dialog scrolls within the viewport.
- Open via keyboard; focus enters the dialog. Tab/Shift+Tab stay inside it. Escape closes and restores focus. Close is disabled while signing is pending.
- Required contact confirmation, employment, simulation code, and terms prevent progression/submission when missing. A real-looking code without the `SIMULATED-` prefix fails validation.

## API and rollback

`POST /api/newcomers/sign` accepts `{ memberId, roomId, applicationId, proposalId?, employment, idDocumentNumber, acceptedTerms }`. Employment is `employed`, `self_employed`, `student`, or `other`; the simulation code matches `SIMULATED-[A-Z0-9]{4,16}`; terms must be `true`. Success is 201, room-taken conflict is 409, invalid input is 400, and missing member/room is 404. The simulation code is discarded.

No migrations or table changes. Reset Demo restores existing application status and member employment, removes demo leases and attribution/proposal/notification rows, and reseeds preferences. Revert this task's commit to roll back the feature.

## Browser evidence

Verified with two saved synthetic applicants: first signing succeeded; stale second signing showed Room was just claimed; return refreshed the pool and removed Room 25; reload preserved the winner confirmation. Screenshots: [review](screenshots/task-10/desktop.png), [conflict](screenshots/task-10/room-taken.png). Mobile viewport measurement was inconclusive and remains a manual check.

