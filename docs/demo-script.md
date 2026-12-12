# Cohabs Cascade — 10-Minute Pitch & Live Demo Script (`docs/demo-script.md`)

This script drives the complete, unbroken **Olavide 12 (`hse_022`)** golden path (**Ines García → Chiara Dubois → Emma Dupont + Cohabs Ops**), culminating in the **`€3,110/mo`** rent-protected KPI payoff, an optional **Transfer Guardrail** human-review beat, and a live **`Reset demo`** replay. Every button label, field value, and visual checkpoint has been rehearsed against the production Next.js build (`next build && next start`) and matches the automated Playwright acceptance suite (`tests/e2e/golden-path.spec.ts`).

---

## Pre-Flight Operator Checklist (2 Minutes Before Stage)

- [ ] **Health & DB verification:** Open `/api/health` on the target environment and confirm `{"app":"ok","database":"connected"}`.
- [ ] **Single-operator rule:** Confirm no teammate is running tests or mutating the shared demo database during the pitch.
- [ ] **Clean baseline:** Open `/ops` as **Cohabs Ops**, click **`Reset demo`** in the bottom-left sidebar once, and verify the KPI strip shows **`13`** Empty Rooms Now, **`95`** Expiring ≤90d, **`0`** Human Reviews, **`€0`** Vacancy Saved, and **`24.1d`** Turnaround Gap.
- [ ] **Rehearsed inputs ready to paste:**
  - Move-out date: `2027-01-10`
  - Destination city: `Paris` (`cty_par`)
  - Workplace address: `Station F, Paris`
  - Rehearsed Paris transfer room: `Saint Maur 55`, `Room 8` (`79/100`, `€930/mo`, available `2027-01-09`)
  - Newcomer synthetic ID check code: `SIMULATED-DEMO1234`

---

## Pacing Overview (10 Minutes Total)

| Window | Beat | Persona & Route | Key Outcome |
|---|---|---|---|
| `0:00–1:15` | **1. The Hook: Vacancy & Churn Problem** | `Cohabs Ops` (`/ops`) | Real mock-data baseline: `13` empty, `95` expiring ≤90d unfilled, `24.1d` turnaround, `€0` saved |
| `1:15–2:00` | **2. Privacy-Safe Priority Watch** | `Chiara Dubois` (`/member`) | Joins `#1` FIFO Priority Queue on Olavide 12 Room #35 without exposing private lease dates |
| `2:00–3:15` | **3. Notice Interception & Ops Candidate Tier** | `Ines García` (`/notice`) → `Ops` (`/ops`) | Move-out `2027-01-10` to `Paris` opens Room #35 House Dibs + 3 Paris matches; Ops sees Chiara `#1` |
| `3:15–4:15` | **4. Stage 1 House Dibs Swap & Domino Cascade** | `Chiara Dubois` (`/member`) | 1-click swap claims Room #35 (€1,300), spawns Room #18 child cascade (`hop 1`), activates 6-mo cooldown |
| `4:15–5:00` | **5. Cross-City Retention Transfer** | `Ines García` (`/notice`) | 1-click transfer into `Saint Maur 55, Room 8` (€930); Room #35 stays attributed to Chiara |
| `5:00–5:45` | **6. Stage 2 Promotion & Ops Candidate Panel** | `Cohabs Ops` (`/ops`) | Fast-forwards Room #18 (`48h → Open Market`); candidate panel shows Emma Dupont (`88/100`) |
| `5:45–7:00` | **7. Dynamic Newcomer Push & First-to-Sign** | `Emma Dupont` (`/apply`) | Notification + `NEWLY FREED` Room #18 card (`88/100`); 2-step signing (`SIMULATED-DEMO1234`) locks Room #18 (€880) |
| `7:00–8:00` | **8. Ops Portfolio Payoff (`€3,110/mo`)** | `Cohabs Ops` (`/ops`) | Expiring ≤90d drops `95 → 92`; 3 connected attributions (`€1,300 + €880 + €930 = €3,110/mo`) |
| `8:00–9:00` | **9. Optional Beat: Human Transfer Guardrails** | `Conduct example 01` → `Ops` (`/transfers`) | Unresolved write-up & 6-month cooldown block 1-click (`HTTP 202`), routing to Ops review queue |
| `9:00–10:00` | **10. Live `Reset demo` Replay & Buffer** | `Cohabs Ops` (`/ops`) | 1-click idempotent reset restores `€0` baseline instantly without reloading or restarting Docker |

---

## Step-by-Step Live Script

### Beat 1 (`0:00–1:15`) — The Hook: Portfolio Vacancy & Churn Exposure
- **Persona / Route:** Top-right **View as** → **`Cohabs Ops · Employee`** · Sidebar → **`01 Overview`** (`/ops`).
- **UI Actions:**
  1. Point to the top KPI strip populated directly from the supplied `cohabs-mock-data` MySQL dataset (`2026-12-11` snapshot).
  2. Read out the live metrics: **`13`** Empty Rooms Now, **`95`** Expiring ≤90d without a signed replacement, **`24.1d`** Average Historical Room Turnaround Gap, and **`€0`** Vacancy Saved.
- **Visual Checkpoint:** Top bar displays **`LIVE CONNECTION`**; KPI strip shows **`€0`** saved across `116` rooms in view.
- **Talk Track:** *"Every resident move-out today is treated as an isolated departure, while room switches and newcomer placements rely on manual calls. Cohabs Cascade turns one departure into a connected chain: retain the departing resident, upgrade a loyal housemate first, and push the newly freed room to matched newcomers — directly on Cohabs's existing MySQL schema."*

---

### Beat 2 (`1:15–2:00`) — Pre-Claim Setup: Privacy-Safe Priority Watch
- **Persona / Route:** **View as** → **`Chiara Dubois · Olavide 12 · Rm #18 · Housemate`** · Sidebar → **`05 Member Hub`** (`/member`).
- **UI Actions:**
  1. Inspect **Express Transfer Eligibility** (**`1-CLICK EXPRESS TRANSFER READY`**), the **Olavide 12 Floor-by-Floor Blueprint**, and **House Chemistry DNA** (`LIVELY`).
  2. Click **`Room 35: Join Priority Queue`** on occupied **Room #35** (`rom_0490`, private bath, €1,300/mo).
  3. In the **Room #35** modal dialog, click **`Join Priority Queue`**.
- **Visual Checkpoint:** Dialog closes; Room #35 shows Chiara watching at **queue position `#1`**. Point out that **Ines's private lease end date is hidden** — watching expresses interest without turning an active home into a public listing.
- **Talk Track:** *"Chiara lives in Room 18 at Olavide 12 in Madrid and would love Room 35 if it ever opens. She joins the FIFO Priority Watch in one click, without exposing Ines's private lease timing."*

---

### Beat 3 (`2:00–3:15`) — Give Notice, Exit Interception & Ops Tier 1 Visibility
- **Persona / Route:** **View as** → **`Ines García · Olavide 12 · Rm #35 · Leaving`** · Sidebar → **`04 Give Notice`** (`/notice`).
- **UI Actions:**
  1. Enter **Move-out date**: `2027-01-10`.
  2. Select **What's changing?**: **`Moving to another city`** (`moving_city`).
  3. Select **Destination city**: **`Paris`** (`cty_par`).
  4. Enter **Workplace address** *(optional)*: `Station F, Paris` (resolved instantly via offline hub dictionary if venue Wi-Fi is offline).
  5. Click **`Submit notice & see next steps →`**.
  6. Pause to show **`3 MATCHES WORTH EXPLORING`**: **Saint Maur 55** (Room #8, `79/100`, `€930/mo`, available `2027-01-09`), **Belleville 56** (Room #20, `77/100`, `€1,050/mo`), and **Charonne 27** (Room #1, `73/100`, `€910/mo`) — leave Ines's signing click for Beat 5.
  7. *(Quick Ops check)* Switch **View as** → **`Cohabs Ops · Employee`** → **`01 Overview`** (`/ops`). Filter **City** = `Madrid`, **House** = `Olavide 12`, **Search room or house** = `#35`, and click **`View candidates for room 35 at Olavide 12`**.
- **Visual Checkpoint:**
  - On `/notice`: Yellow highlight banner **`YOUR NOTICE IS SAVED.`** + 3 ranked Paris cards with Budget/Dates/Vibe/Proximity breakdowns.
  - On `/ops`: Room #35 is in **`House Dibs`**; the expandable **`Room candidates`** region lists **Chiara Dubois** at `#1` in **`House Dibs · same-house priority`** with `eligible` transfer status.
- **Talk Track:** *"Ines needs Paris for work, not a new housing operator. At the exact moment she gives notice, Cascade intercepts the churn risk with three explainable Paris matches — while opening a 48-hour Stage 1 House Dibs window on Room 35 where Ops already sees Chiara first in line."*

---

### Beat 4 (`3:15–4:15`) — Stage 1 House Dibs Swap & Domino Cascade
- **Persona / Route:** **View as** → **`Chiara Dubois · Olavide 12 · Rm #18 · Housemate`** · Sidebar → **`05 Member Hub`** (`/member`).
- **UI Actions:**
  1. Point out the notification badge / House Dibs priority opportunity for **Room #35** (`48h` countdown).
  2. Click **`1-Click Express Transfer`** on Room #35.
  3. Click **`Confirm room swap`**.
- **Visual Checkpoint:**
  - Confirmation banner **`YOUR SWAP IS CONFIRMED.`** (*Your signed room lease begins 2027-01-10.*) with automatic deposit carry-over (`0` vacancy gap).
  - Chiara's eligibility status immediately updates to **`6-MONTH COOLDOWN ACTIVE`** (*Express eligibility returns 2027-06-10*).
  - Chiara's vacated **Room #18 (€880/mo)** automatically enters its own Stage 1 cascade (`hopCount = 1`; Cascade caps domino depth at `2` hops).
- **Talk Track:** *"Because Chiara's KYC and deposit are already with Cohabs and she has zero conduct write-ups, she claims Room 35 in one transactional click. Two things happen automatically: her 6-month express-switch cooldown activates immediately, and her old Room 18 enters a child cascade."*

---

### Beat 5 (`4:15–5:00`) — Retaining Ines in Paris Without Disrupting Room 35
- **Persona / Route:** **View as** → **`Ines García · Olavide 12 · Rm #35 · Leaving`** · Sidebar → **`04 Give Notice`** (`/notice`).
- **UI Actions:**
  1. Locate the **Saint Maur 55** (**Room #8**, `€930/month`, available `2027-01-09` — on/before `2027-01-10`) card.
  2. Click **`1-Click Express Transfer`**, then click **`Confirm room swap`**.
- **Visual Checkpoint:** Heading **`Your new lease is signed.`** appears (and persists across page reloads). Ines's notice transitions to `retained_transfer`, **while Room #35 remains attributed to Chiara** for `2027-01-10` with zero duplicate cascades.
- **Talk Track:** *"Now Ines accepts her Paris match at Saint Maur 55. Our transfer engine enforces published departure integrity: Ines stays with Cohabs in Paris starting January 10, while honouring the Room 35 lease already promised to Chiara."*

---

### Beat 6 (`5:00–5:45`) — Stage 2 Live Market Promotion & Dynamic Push
- **Persona / Route:** **View as** → **`Cohabs Ops · Employee`** · Sidebar → **`01 Overview`** (`/ops`).
- **UI Actions:**
  1. Filter **City** = `Madrid`, **House** = `Olavide 12`, and enter `#18` in **Search room or house** (clear any stage filter if set).
  2. On **Room #18** (currently `House Dibs`), click **`Fast-forward 48h → Open Market`**.
  3. Click **`View candidates for room 18 at Olavide 12`**.
- **Visual Checkpoint:** Room #18 transitions to **`Live Market`**. Inside **`Room candidates`**, **`Matched newcomers · 1`** lists **`1. Emma Dupont proposed · 88/100 · Newly freed match`** (`Budget 100/100 · Dates 100/100 · Vibe 62.5/100`).
- **Talk Track:** *"Once the 48-hour housemate window ends — fast-forwarded here for the live demo — Room 18 enters the simultaneous Stage 2 Live Market. Behind the scenes, Cascade scores active Madrid newcomers and dynamically pushes an alert to every applicant scoring 65 or higher, including Emma Dupont at 88 out of 100."*

---

### Beat 7 (`5:45–7:00`) — Newcomer Discovery & Transactional First-to-Sign
- **Persona / Route:** **View as** → **`Emma Dupont · Madrid Newcomer`** · Sidebar → **`07 Find a home`** (`/apply`).
- **UI Actions:**
  1. Click the **`Notifications`** button in the top bar → show **`Room #18 is newly freed`** (*Olavide 12 fits your preferences (88/100)*), then press `Escape`.
  2. Inspect the highlighted **Olavide 12 · Room #18** card (**`NEWLY FREED`** badge, `88/100`, `€880/month`, transparent Budget · Dates · Vibe · Proximity breakdown, and shared interests *Climbing, Art, Cooking*).
  3. Click **`Apply & Sign room 18 at Olavide 12`**:
     - **Step 1:** Check **`These contact details are correct.`**, select **Employment status** = **`Employed`**, keep the synthetic check code **`SIMULATED-DEMO1234`** (validated and discarded — never stored), and click **`Next · Review lease →`**.
     - **Step 2:** Review monthly rent (`€880`), monthly charges, deposit, and move-in date; check **`I accept the simulated lease terms and the amounts above.`**; click **`Sign Lease`**.
  4. In the **`Your lease is signed`** confirmation modal (*Your simulated lease starts 2027-01-10. This room is yours.*), click **`Back to your application →`**.
- **Visual Checkpoint:** **`Your lease is signed`** heading renders on `/apply` and survives a browser refresh. Any competing signer hitting the same room receives `HTTP 409` (**`Room was just claimed`**) because `signAsNewcomer()` locks the room row (`SELECT ... FOR UPDATE`).
- **Talk Track:** *"Emma sees exactly why Olavide 12 fits her budget and interests, reviews full rent and charges transparently, and signs. Inside MySQL, row-level locking guarantees first-to-sign wins and automatically expires competing offers."*

---

### Beat 8 (`7:00–8:00`) — Cohabs Ops Payoff: `€3,110/mo` Rent Protected
- **Persona / Route:** **View as** → **`Cohabs Ops · Employee`** · Sidebar → **`01 Overview`** (`/ops`).
- **UI Actions:**
  1. Filter **City** = `Madrid`, **House** = `Olavide 12`, and clear `#18` from **Search room or house**.
  2. Show **Expiring ≤90d** reduced from **`95` → `92`** and **Vacancy Saved** updated to **`€3,110`**.
- **Visual Checkpoint:** **`€3,110`** displayed in the yellow **VACANCY SAVED** KPI card (`€1,300` Olavide 12 Rm #35 + `€880` Olavide 12 Rm #18 + `€930` Saint Maur 55 Rm #8), with **3 attributed cascades** and **1 signed lease per room**.
- **Talk Track:** *"One departure became three connected outcomes: Ines retained in Paris, Chiara upgraded into Room 35, and Emma placed into Room 18 — protecting €3,110 in monthly rent proxy across those three rooms, with zero changes to Cohabs's 11 core MySQL tables."*

---

### Beat 9 (`8:00–9:00`, Optional If On Pace) — Transfer Guardrails & Human Review
- **Persona / Route:** **View as** → **`Conduct example 01 · Unresolved cleanliness write-up`** (*Leon Wagner*, `usr_00003`) · **`05 Member Hub`** (`/member`) → **`03 Live Market`** (`/market`).
- **UI Actions:**
  1. On `/member`, highlight **`Human Review Required`** showing the unresolved kitchen cleanliness write-up (`2026-12-01`).
  2. Open `/market`, pick an available room in another Brussels house, and click **`Request Human Review`** → confirm (`HTTP 202`: request enters `pending_review`, current lease stays intact, target room is **not** reserved).
  3. *(Optional 10-sec contrast)* Switch to **Cooldown example** (*Mia Haddad*, `usr_00010`, switched 30 days ago), whose button becomes **`Book 15-min Switch Call`**.
  4. Switch **View as** → **`Cohabs Ops · Employee`** → **`06 Transfer review`** (`/transfers`), inspect the write-up and cooldown context, and click **`Review & approve`** → **`Approve & sign lease`** (or **`Reject request`** with explanation notes).
- **Visual Checkpoint:** Ops sees full write-up severity/summary (`cleanliness · warning · 2026-12-01`) and preferred call slot before deciding; approval re-runs the exact same transactional room-availability lock.
- **Talk Track:** *"Automation handles clean transfers; conduct write-ups and frequent switchers within 180 days automatically route to a Cohabs employee without holding rooms hostage."*

---

### Beat 10 (`9:00–10:00`) — Live `Reset demo` Replay & Close
- **Persona / Route:** **`Cohabs Ops · Employee`** (`/ops`).
- **UI Actions:**
  1. Click **`Reset demo`** at the bottom of the left sidebar.
- **Visual Checkpoint:** Without reloading the browser or restarting Docker, the active view and notification inbox immediately reset: **`€3,110`** returns to **`€0`**, **Expiring ≤90d** returns to **`95`**, demo leases (`les_demo_*`) and cascades clear, and `demo_baseline_patches` restores all 11 supplied tables verbatim.
- **Closing Line:** *"Cohabs Cascade connects the move that is ending with the homes that come next — giving residents continuity, newcomers transparent matches, and operations full control."*

---

## Off-Script Recovery Playbook

| If This Happens Live... | Immediate Recovery Step |
|---|---|
| **Room #18 doesn't appear in `/ops` after Beat 4 or Beat 6** | Click **`Reset filters`** or clear the **Stage** and **Search** filters in `/ops` (before fast-forward Room #18 is `House Dibs`; after fast-forward it is `Live Market`). |
| **Ines picks a Paris room available *after* `2027-01-10`** | Cascade intentionally blocks autonomous signing (`DATE_COORDINATION_REQUIRED`) so Chiara's `2027-01-10` move-in is protected. Pick **`Saint Maur 55, Room 8`** (available `2027-01-09`) and call out the date-protection rule as a feature! |
| **Emma doesn't see `NEWLY FREED` on Room #18** | Confirm Beat 6 (**`Fast-forward 48h → Open Market`**) ran on Room #18 and **View as** is set to **`Emma Dupont`**, then reopen `/apply`. |
| **`Room was just claimed` (`HTTP 409`) appears during signing** | Another tab/request already won that room. Click **`Return to room pool →`** and explain that transactional row-locking just prevented a double booking. |
| **Venue Wi-Fi drops mid-demo** | Keep going — workplace geocoding (`Station F, Paris`, `Gran Vía`, `Castellana`) and 4-factor matchmaking run 100% offline by default (`GEOCODE_ONLINE="false"`). |
| **Database connection blip (`Offline mode` badge in top bar)** | Check `/api/health` and click **`Retry query`** once; if the hosted DB is unreachable, pivot smoothly to the verified screenshots below. |

---

## Verified Release Screenshots (`docs/screenshots/final/*`)

Captured directly against the Next.js 15 production build (`next build && next start`) after Task 13's responsive and accessibility QA fixes:

### 1. Ops Command Baseline (`1440×900`)
![Ops Command Baseline](./screenshots/final/01-ops-baseline-desktop.png)

### 2. Floor-by-Floor House Blueprint & Priority Watch (`1440×900`)
![Blueprint Priority Watch](./screenshots/final/02-blueprint-priority-watch.png)

### 3. Notice Interception & Ranked Paris Relocation Matches (`1440×900`)
![Notice Paris Matches](./screenshots/final/03-notice-paris-matches.png)

### 4. Stage 1 House Dibs Swap & Immediate 6-Month Cooldown (`1440×900`)
![House Dibs Swap and Cooldown](./screenshots/final/04-house-dibs-swap-cooldown.png)

### 5. Mobile (`390×844`) 3-Tier Room Candidates Panel
![Mobile Ops Candidate Panel](./screenshots/final/05-ops-candidates-panel-mobile.png)

### 6. Dynamic Newcomer Push (`88/100`) & 2-Step First-to-Sign Confirmation (`1440×900`)
![Emma Dynamic Push Signing](./screenshots/final/06-emma-dynamic-push-signing.png)

### 7. Ops Portfolio Payoff (`€3,110/mo` Rent Protected, `95 → 92` Expiring Unfilled)
![Ops Payoff 3110](./screenshots/final/07-ops-payoff-3110.png)

### 8. Human-in-the-Loop Transfer Review Queue (`1440×900`)
![Human Review Queue](./screenshots/final/08-transfer-review-queue.png)
