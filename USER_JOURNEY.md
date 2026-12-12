# Cohabs Cascade — User Journey and Pitch Guide

For the presenting team. Based on the implementation through Task 11, 12 December 2026. Rehearse on the exact deployment you will present; Tasks 12–14 remain separate validation and release work.

**Demo:** https://olavide.vercel.app  
**Repository:** https://github.com/CodeArmour/olavide

## The story in one sentence

> Cohabs Cascade turns one member's move into the next member's opportunity: retain the departing resident, give housemates first access, and match the newly freed room to a newcomer, with employees handling exceptions.

## What problem are we solving?

A member may want a different city, price or house without wanting to leave Cohabs. Handling that notice as an isolated departure can miss a retention opportunity. Meanwhile, existing housemates want priority access to rooms, newcomers want relevant options, and operations staff need a shared view of availability and decisions.

Our prototype connects these journeys through room availability, transparent matching and transactional signing. Present reduced vacancy and retention as the intended business outcomes; the demo proves the workflow, not a measured improvement from a real deployment.

## Meet the users

| Persona in the picker | Starting situation | Goal | What we demonstrate |
|---|---|---|---|
| Cohabs Ops | Employee managing the portfolio | Coordinate vacancies and exceptions | Overview, room status, market promotion and review decisions |
| Ines García | Olavide 12, Madrid, Room 35 | Relocate to Paris while staying with Cohabs | Notice interception, Paris matches and an express transfer |
| Chiara Dubois | Olavide 12, Room 18 | Move into Room 35 | Priority watch, House Dibs, deposit carry-over and the next room in the cascade |
| Emma Dupont | Newcomer looking in Madrid | Find a house that fits her budget and community preferences | Newly freed match, score explanation and simulated signing |
| Conduct example 01 / 02 | Synthetic residents with unresolved write-ups | Request a transfer that needs employee review | Conduct context, pending requests and approve/reject decisions |
| Cooldown example | Synthetic resident with a switch 30 days ago | Request another switch | Future 15-minute call booking and employee review |

The persona picker is a demo control, not production authentication. Every person, application and lease in this demo is synthetic.

## Prepare before presenting

- [ ] Assign a speaker, a browser operator and a backup operator. Rehearse the handoffs.
- [ ] Open the production URL on the presentation machine. If Vercel asks for access, resolve it before the pitch.
- [ ] Check `/api/health`: expect `database: connected`. Open `/ops` and confirm that portfolio figures load too; a connection check alone does not verify the dataset.
- [ ] Agree that only the operator will mutate the shared demo. Production and local Docker have separate databases; tabs using the same deployment share its database.
- [ ] Ask teammates to finish testing, then click **Reset demo** once. It clears demo workflow state for everyone using that database. Never reset halfway through the story.
- [ ] Use **10 January 2027** as the move-out date for this December 2026 scenario. If presenting later, rehearse a future date and confirm that suitable rooms still appear; do not assume the same matches.
- [ ] Keep Emma's seeded Madrid preferences for the core demo. Match scores and available choices can change with preferences and data.
- [ ] Prepare the optional conflict/review demonstrations separately; they must not consume the rooms needed for the main story.
- [ ] Keep the screenshots linked below available as a clearly labelled fallback.

## Main journey: one move, three connected outcomes

```mermaid
flowchart LR
    A[Ines gives notice on Room 35] --> B[Chiara claims Room 35 through House Dibs]
    A --> C[Ines sees Paris relocation matches]
    C --> D[Ines signs a Paris room and stays with Cohabs]
    B --> E[Chiara's Room 18 enters its priority window]
    E --> F[Ops fast-forwards Room 18 to Live Market]
    F --> G[Emma receives a newly freed match]
    G --> H[Emma signs Room 18]
```

Follow the order below for the rehearsed demonstration. A priority watch is not a reservation, and a review request is not a signed lease.

### 1. Ops sees the problem

**Persona / page:** Cohabs Ops → Overview (`/ops`).

**Do:** Show empty rooms, leases expiring within 90 days without a signed replacement, historical turnaround and pending reviews. Read the actual loaded numbers. Then filter to Madrid / Olavide 12 when useful.

**Expected:** A portfolio view backed by the imported mock dataset, with room-level actions.

**Say:** “We give operations one view of the next vacancy and the people who could fill it.”

### 2. Chiara expresses interest before the room opens

**Persona / page:** Chiara Dubois → Member Hub (`/member`).

**Do:** Find Room 35 in the house blueprint, open it and choose **Join Priority Queue**. Close the dialog once the position is shown.

**Expected:** Chiara has a priority watch. The current resident's private lease timing is not exposed by watching the room. No lease has been created yet.

**Say:** “Housemates can express interest early, without turning a private lease into a public listing.”

### 3. Ines gives notice and receives a reason to stay

**Persona / page:** Ines García → Give Notice (`/notice`).

**Do:** Enter move-out date **2027-01-10**, choose **Moving to another city**, choose **Paris**, optionally enter **Station F, Paris**, then submit. Show the ranked alternatives before selecting one. Leave signing for Step 5.

**Expected:** Room 35 enters a 48-hour House Dibs window. Ines receives Paris matches with budget, timing, house atmosphere and community explanations. With a workplace, approximate distance is shown when a location can be resolved.

**Say:** “She needs a new city, not necessarily a new housing provider. We offer an alternative at the moment she gives notice.”

### 4. Chiara claims Room 35 and frees Room 18

**Persona / page:** Chiara Dubois → Member Hub (`/member`).

**Do:** Open the notification bell or refresh updates. Use the House Dibs action for Room 35, then **Confirm room swap**.

**Expected:** Chiara receives a signed upcoming lease for Room 35 starting on Ines's departure date. Her deposit carries over. Room 18 enters its own cascade and priority window. Her eligibility immediately shows **6-Month Cooldown Active**, even though the move date is in the future.

**Say:** “One confirmed move opens the next opportunity automatically. The cooldown prevents repeated autonomous switches.”

### 5. Ines stays in Cohabs through a Paris transfer

**Persona / page:** Ines García → Give Notice (`/notice`).

**Do:** Choose an available Paris match whose availability is on or before **2027-01-10**. Click **1-Click Express Transfer**, then **Confirm room swap**. A rehearsed option is Saint Maur 55, Room 8, when it remains available.

**Expected:** Ines sees **Your new lease is signed** and a start date of 2027-01-10; that confirmation survives reload. Her notice becomes a retained transfer. Room 35 remains attributed to Chiara; the transfer does not reopen it or create a duplicate outgoing cascade.

**Say:** “We retain Ines while honouring the room already promised to Chiara.”

If the destination becomes available after the committed departure, employee date coordination is required. Choose another available match for the live story.

### 6. Ops opens Room 18 to the wider market

**Persona / page:** Cohabs Ops → Overview (`/ops`).

**Do:** Filter Madrid / Olavide 12 and find **Room 18**, currently in House Dibs. Click **Fast-forward 48h → Open Market**. Clear restrictive filters if the room disappears after its stage changes.

**Expected:** Room 18 moves to Live Market. Eligible active newcomer profiles in Madrid receive a pushed offer when their current match score is at least 65/100. Emma's seeded preferences qualify in the rehearsed scenario.

**Say:** “Housemates get the first window. After that, the same room becomes a relevant opportunity for a newcomer.”

Explain that fast-forward is a demo/employee action. Normal expiry is checked when the market or public newcomer pool is read; an independent background scheduler is not implemented.

### 7. Emma discovers the room and signs

**Persona / page:** Emma Dupont → Find a home (`/apply`).

**Do:** Open her notification bell, then inspect Room 18 in the pool with **NEWLY FREED · NEW MATCH FOR YOU**. Show the budget/date/vibe breakdown and shared interests. Use **Apply & Sign** for Room 18.

1. Confirm contact details, select employment and keep **`SIMULATED-DEMO1234`** as the synthetic check code.
2. Continue to the review of rent, charges, total, deposit and move-in date.
3. Accept the simulated terms and click **Sign Lease**.

**Expected:** Emma receives **Your lease is signed**. Refreshing preserves the signed confirmation. The room is attributed and competing pending offers expire; it cannot be signed by a second applicant.

**Say:** “Emma sees why this home fits, reviews the full amounts, and gets a clear confirmation.”

Use the score actually displayed. Do not promise a fixed 92% score or describe matching as a guarantee of roommate compatibility.

### 8. Ops sees the connected result

**Persona / page:** Cohabs Ops → Overview (`/ops`), then inspect Olavide 12's room context or blueprint through the available navigation.

**Do:** Refresh the view. Show Room 35 attributed to Chiara, Room 18 attributed to Emma and the updated cascade/KPI state. Reference Ines's Paris confirmation.

**Say:** “One departure became a retained member, a housemate move and a newcomer arrival, with operations able to trace the decisions.”

The **Vacancy saved** counter sums monthly room rent for attributed cascades with a new lease. It is an illustrative monthly-rent proxy, not audited savings, realised revenue or a calculation of actual vacancy days avoided. Keep the financial example within one currency; no currency conversion policy is implemented.

## Optional journey: employees handle exceptions

Use this after the main story, or as a separate rehearsal. Do not reset the completed main journey unless intentionally starting over.

| Step | Operator action | Expected result / message |
|---|---|---|
| Conduct review | Choose **Conduct example 01**, open `/member`, then `/market`. Select an available room in another house and confirm **Request Human Review**. | Eligibility explains the unresolved conduct report. Request is pending; the source lease is unchanged and the target remains available to other signers. |
| Ops approval | Choose Cohabs Ops → Transfer review (`/transfers`). Inspect the request and write-up evidence. Choose **Review & approve → Approve & sign lease**. | Availability is checked again inside signing. Approval can succeed only if the room is still available. A concurrent winner causes a recoverable conflict rather than double booking. |
| Cooldown booking | Choose **Cooldown example** → `/market`. Choose **Book 15-min Switch Call**, enter a future slot and confirm. | A call-scheduled request appears with its chosen time. This is a mock booking, not a calendar invitation or a completed interview. |
| Ops rejection | As Ops, reject that request with an explanation. Return to the member's `/member` view and refresh. | The explanation appears in request history and notifications. The member's current lease is preserved. |

**Say:** “Automation handles eligible transfers; sensitive conduct cases and frequent switches stay with a Cohabs employee.”

An unresolved write-up takes precedence over the cooldown. Exactly 180 elapsed days permits another autonomous transfer. The cooldown example uses one reset-safe synthetic historical switch so this path is easy to demonstrate.

## Optional proof: first to sign wins

Rehearse this separately using the [two-applicant instructions](docs/task-10-review.md#two-applicants-one-room). Use a different available room so the main journey stays intact.

Bring Emma and a separate synthetic applicant to the final review for the same room in two tabs. Sign in one tab, then submit the stale second tab. The first gets confirmation; the second gets **Room was just claimed**, keeps its saved profile and can return to an updated room pool. Explain that availability is decided transactionally at signing time, not when someone opens a card.

## Suggested 10-minute presentation

| Time | Show | Main point |
|---|---|---|
| 0:00–0:45 | Ops overview | A departure is a retention and availability problem shared across teams. |
| 0:45–1:15 | Chiara's priority watch | Existing housemates get a clear first window. |
| 1:15–2:00 | Ines's notice and Paris matches | Intercept the exit with a relevant alternative. |
| 2:00–2:45 | Chiara's swap | Room 35 fills and Room 18 becomes the next opportunity. |
| 2:45–3:30 | Ines's transfer confirmation | Retain the member without breaking the existing room attribution. |
| 3:30–4:00 | Ops fast-forward | Move from housemate priority to the wider market. |
| 4:00–5:00 | Emma's pushed match and signing | Explainable discovery and one winning lease. |
| 5:00–6:30 | One conduct request and Ops decision | Humans control exceptions; use the cooldown badge as a quick second example. |
| 6:30–7:30 | Ops result | Show the recorded outcomes and explain the counter honestly. |
| 7:30–8:30 | Architecture and limits | Next.js API + Prisma + hosted MySQL; deterministic matching remains available without OpenAI. |
| 8:30–9:00 | Closing sentence | Retain the community while keeping the next room moving. |
| 9:00–10:00 | Buffer / questions | Recover from delays or answer one important question. |

Suggested closing: “Cohabs Cascade connects the move that is ending with the homes that come next, giving members continuity and operations control.”

## Match the pitch to the jury criteria

The hackathon's `hackathon://jury-criteria` resource was consulted on 12 December 2026. Confirm the current rubric in the event portal before presenting.

| Criterion | Weight | Evidence to show |
|---|---:|---|
| Business & member impact | 30% | Ines stays with Cohabs, Chiara gets a desired room, Emma gets relevant availability, Ops coordinates the chain. |
| Innovation & creativity | 25% | A departure initiates a connected room cascade and a new matched offer. |
| Execution & demonstration | 20% | Real persisted demo state, signing, conflict recovery and review decisions. |
| Feasibility & scalability | 15% | Existing 11 source tables retained, 9 additive app tables, shared transactional attribution and explicit production gaps. |
| Pitch & storytelling | 10% | Follow the three named users; explain their goal before each click. |

These are the rubric weights, not a prediction of our score. The published overall result combines 70% jury assessment and 30% participant votes. Business/member impact itself gives equal emphasis to business value and member experience.

## Accurate answers to likely questions

| Question | Answer the team can use |
|---|---|
| Is this production member data? | No. Real house/city names, synthetic people and business records from the supplied hackathon dataset. |
| Where is the AI? | Matching ranks budget, timing, atmosphere/interests and optional proximity, with visible explanations. The working flow uses deterministic scoring and fallbacks; OpenAI is optional. Do not claim every explanation is generated by an LLM. |
| Does it handle real contracts or IDs? | Signing is simulated. The synthetic check code is validated and discarded. There is no real identity verification or legal e-signature integration. |
| What stops double booking? | The signing transaction locks and rechecks the target room; one signer wins and the other gets a conflict. |
| Does priority guarantee a room? | No. Watching is interest, and a review request reserves nothing. Signing still checks availability. |
| What happens after a move? | The former room enters the next cascade; the prototype caps cascade hop depth at two. |
| What is still needed for production? | Authentication and authorization, real contract/identity integrations, operational scheduling, production hardening, and measured business outcomes. Call bookings currently stay inside the app. |

## If the live demo stalls

| Symptom | Recovery |
|---|---|
| Loading or database failure | Check `/api/health`; retry once. If it persists, use screenshots and describe them as previously captured evidence. |
| Room 18 missing in Ops | Confirm Chiara's swap completed, clear stale stage filters and refresh. Before promotion it is House Dibs; after promotion it is Live Market. |
| No newly freed card for Emma | Confirm the correct persona, Madrid profile and promoted Room 18; refresh the pool and inbox. Explain the eligibility threshold instead of claiming every applicant receives every room. |
| Ines cannot sign a Paris choice | Pick an available room no later than the committed departure; otherwise explain the employee coordination path. |
| Room was just claimed | This is expected conflict protection. Return to the pool; do not repeatedly sign the stale card. |
| Shared demo state changed unexpectedly | Coordinate with teammates. Reset and replay only between rehearsals, never silently midway through the pitch. |

## Evidence and operator references

- [Live Market / inbox screenshots and checks](docs/task-09-review.md)
- [First-to-sign checks and conflict screenshot](docs/task-10-review.md)
- [Transfer guardrails, retention and mobile evidence](docs/task-11-review.md)
- [Product contract](SPECS.md) — a vision document; this guide follows the implemented UI when wording or sequence differs.
- [System design](SYSTEM_DESIGN.md)

Before walking on stage, agree on the exact date, destination room, visible score and dashboard figures from the final rehearsal. Speak to what the screen proves.
