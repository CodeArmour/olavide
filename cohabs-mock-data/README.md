# Cohabs mock data

Synthetic data for the Cohabs Hackathon (11 to 12 December 2026). The cities, house names, districts, bedroom counts
and ticket categories are Cohabs's real, public ones; **every person, room price, lease, application, ticket, club and
event is invented**. Emails are `@example.com`. Dates run from 2023 to 2026-12-11 (the data's "today"), with a
few events and leases after it. Never put real member data in your project.

## What is in here

| File | For |
|---|---|
| `csv/<table>.csv` | any language or tool (UTF-8, comma separated, header row; empty cell = no value) |
| `cohabs-mock-data.xlsx` | Excel, Numbers or Google Sheets: one sheet per table, filters on |
| `mysql/01-schema.sql`, `mysql/02-data.sql` | a MySQL 8 database with foreign keys |
| `docker-compose.yml` | MySQL and Adminer (a web UI) in one command |

## Run the database

```sh
docker compose up -d          # first start loads the data (about 20 seconds)
mysql -h 127.0.0.1 -P 3307 -u hackathon -phackathon cohabs_mock
```
Connection string: `mysql://hackathon:hackathon@127.0.0.1:3307/cohabs_mock`. Browse it at http://localhost:8089
(system MySQL, server `mysql`, user and password `hackathon`, database `cohabs_mock`). Start over with
`docker compose down -v && docker compose up -d`.

## How the tables fit

```
cities ─< houses ─< rooms ─< leases >─ members
                │                 └──< tickets
cities ─< applications >─ members      (a won application points to its lease)
cities ─< clubs ─< club_members >─ members
cities ─< events ─< event_attendees >─ members   (an event belongs to a club, or to a house for house dinners)
```
A room has a chain of leases over time: at most one `active` lease at a time, `finished` ones before it, sometimes
a `signed` one for later. A member who lives in a house has a won application.

## Questions to try

```sql
-- Occupancy today, per house
SELECT h.name, COUNT(DISTINCT l.roomId) / h.bedrooms AS occupancy
FROM houses h LEFT JOIN leases l ON l.houseId = h.id AND l.status = 'active'
GROUP BY h.id ORDER BY occupancy;

-- What breaks most, and how fast it gets solved
SELECT category, COUNT(*) AS tickets, ROUND(AVG(TIMESTAMPDIFF(HOUR, createdAt, solvedAt))) AS hours_to_solve
FROM tickets GROUP BY category ORDER BY tickets DESC;

-- The sales funnel by lead source
SELECT leadSource, COUNT(*) AS applications, SUM(status = 'won') AS won, ROUND(100 * SUM(status = 'won') / COUNT(*)) AS pct
FROM applications GROUP BY leadSource ORDER BY pct DESC;
```

## Tables

### `cities` (6 rows)

The cities Cohabs operates in (real).

| Column | Type | Note |
|---|---|---|
| `id` | id |  |
| `name` | text |  |
| `countryCode` | text |  |
| `currency` | text (EUR, GBP, USD) |  |
| `timezone` | text |  |

### `houses` (24 rows)

Coliving houses: real names, districts and bedroom counts; other figures invented.

| Column | Type | Note |
|---|---|---|
| `id` | id |  |
| `cityId` | → `cities.id` |  |
| `name` | text |  |
| `district` | text |  |
| `openingDate` | date |  |
| `bedrooms` | int |  |
| `bathrooms` | int |  |
| `totalSurface` | int | m² |
| `energyClass` | text (A, B, C, D, E) |  |
| `atmosphere` | text |  |
| `monthlyCharges` | decimal | per member, in the city currency |

### `rooms` (545 rows)

Private rooms in each house, with their current price.

| Column | Type | Note |
|---|---|---|
| `id` | id |  |
| `houseId` | → `houses.id` |  |
| `number` | int |  |
| `floor` | int |  |
| `category` | text (essential, classic, classicPlus, affinity, affinityPlus, studio) |  |
| `surface` | int | m² |
| `rent` | decimal | monthly, city currency |
| `deposit` | decimal |  |
| `bathroom` | text (shared, private-shower, private) |  |
| `hasBalcony` | bool |  |
| `availabilityDate` | date | set when the current lease ends within 90 days |
| `isOffMarket` | bool |  |

### `members` (5533 rows)

People: residents, past residents and applicants. All invented (example.com).

| Column | Type | Note |
|---|---|---|
| `id` | id |  |
| `firstName` | text |  |
| `lastName` | text |  |
| `email` | text |  |
| `birthdate` | date |  |
| `nationality` | text | ISO country code |
| `job` | text |  |
| `employment` | text (employed, self-employed, student, unemployed) |  |
| `interests` | text | comma separated |
| `isHouseAmbassador` | bool |  |
| `createdAt` | datetime |  |

### `leases` (1729 rows)

One member renting one room for a period. A room has a chain of leases over time.

| Column | Type | Note |
|---|---|---|
| `id` | id |  |
| `memberId` | → `members.id` |  |
| `roomId` | → `rooms.id` |  |
| `houseId` | → `houses.id` |  |
| `status` | text (signed, active, finished, cancelled) |  |
| `signatureDate` | date |  |
| `startDate` | date |  |
| `endDate` | date |  |
| `moveInDate` | date |  |
| `moveoutDate` | date |  |
| `rentAmount` | decimal |  |
| `depositAmount` | decimal |  |
| `endType` | text (generic, extend, switchRoom, moveout) |  |
| `moveoutReason` | text |  |

### `applications` (5533 rows)

The sales funnel: everyone who applied, won (with the lease) or not.

| Column | Type | Note |
|---|---|---|
| `id` | id |  |
| `memberId` | → `members.id` |  |
| `cityId` | → `cities.id` |  |
| `houseId` | → `houses.id` |  |
| `leaseId` | → `leases.id` |  |
| `status` | text (pending, call, sent, booked, won, lost, rejected, nurture) |  |
| `leadSource` | text |  |
| `leadProfile` | text (cold, warm, hot) |  |
| `preferredRoomType` | text (essential, classic, classicPlus, affinity, affinityPlus, studio) |  |
| `budgetMin` | decimal |  |
| `budgetMax` | decimal |  |
| `moveinDate` | date |  |
| `durationMonths` | int |  |
| `churnReason` | text |  |
| `createdAt` | datetime |  |

### `tickets` (4525 rows)

Maintenance and service requests filed by residents.

| Column | Type | Note |
|---|---|---|
| `id` | id |  |
| `houseId` | → `houses.id` |  |
| `memberId` | → `members.id` |  |
| `leaseId` | → `leases.id` |  |
| `category` | text |  |
| `subcategory` | text |  |
| `title` | text |  |
| `description` | text |  |
| `status` | text (opened, assigned, in_progress, pending_info, solved, closed) |  |
| `priority` | text (low, medium, high, critical, emergency) |  |
| `scope` | text (bedroom, bathroom, kitchen, living, laundry, entrance, staircase, garden, all_house) |  |
| `accountableCategory` | text |  |
| `source` | text (ben, alfred, back-office) | ben: the app, alfred: the assistant |
| `createdAt` | datetime |  |
| `solvedAt` | datetime |  |

### `clubs` (24 rows)

Member communities in each city.

| Column | Type | Note |
|---|---|---|
| `id` | id |  |
| `cityId` | → `cities.id` |  |
| `name` | text |  |
| `cohabsCategory` | text (Move, Create, Connect) |  |
| `description` | text |  |
| `visibility` | text (public, membersOnly) |  |
| `capacity` | int |  |
| `createdAt` | datetime |  |

### `club_members` (367 rows)

Who belongs to which club.

| Column | Type | Note |
|---|---|---|
| `id` | id |  |
| `clubId` | → `clubs.id` |  |
| `memberId` | → `members.id` |  |
| `role` | text (owner, member) |  |
| `status` | text (confirmed, requested, cancelled) |  |
| `createdAt` | datetime |  |

### `events` (184 rows)

Club events and Cohabs house dinners, past and upcoming.

| Column | Type | Note |
|---|---|---|
| `id` | id |  |
| `cityId` | → `cities.id` |  |
| `clubId` | → `clubs.id` |  |
| `houseId` | → `houses.id` |  |
| `ownerType` | text (club, cohabs) |  |
| `ownerId` | → `members.id` |  |
| `title` | text |  |
| `cohabsCategory` | text (Move, Create, Connect) |  |
| `visibility` | text (public, membersOnly) |  |
| `capacity` | int |  |
| `startsAt` | datetime |  |
| `endsAt` | datetime |  |
| `cancelledAt` | datetime |  |

### `event_attendees` (2704 rows)

Who signed up to which event.

| Column | Type | Note |
|---|---|---|
| `id` | id |  |
| `eventId` | → `events.id` |  |
| `memberId` | → `members.id` |  |
| `role` | text (creator, attendee) |  |
| `status` | text (confirmed, waitlisted, cancelled) |  |
| `createdAt` | datetime |  |
