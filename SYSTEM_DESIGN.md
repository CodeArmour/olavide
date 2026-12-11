# Olavide — Web Application System Design

Status: working technical source of truth
Last updated: 2026-12-12
Companion document: [DESIGN.md](./DESIGN.md)

Read this file before scaffolding, generating, or substantially changing the Olavide application. `DESIGN.md` owns the visual language; this document owns architecture, data flow, API boundaries, privacy, reliability, deployment, and implementation priorities.

## 1. Objective

Build one compelling Cohabs workflow that:

- Solves a concrete member or business problem.
- Uses the supplied mock data honestly.
- Works reliably during the live demo.
- Explains its recommendations or decisions.
- Can plausibly be integrated into the existing Cohabs product.
- Avoids unnecessary infrastructure that cannot be completed or demonstrated during the hackathon.

The system must be a **modular monolith** for the hackathon. Do not start with microservices.

## 2. Recommended Architecture

```text
Browser
  │
  ▼
Next.js web application
  ├─ Cohabs-aligned user interface
  └─ Server-side API Route Handlers
         │
         ▼
Application service layer
  ├─ Business rules
  ├─ Authorization and privacy filtering
  ├─ Recommendation / AI orchestration
  └─ Response mapping
         │
         ▼
Repository layer / Prisma ORM
         │
         ▼
MySQL — cohabs_mock
```

Optional external AI services sit behind the application service layer. They must never connect directly to MySQL or return unvalidated data to the browser.

## 3. Default Technology Choices

Use these defaults unless the team explicitly chooses a different stack:

| Concern | Default |
|---|---|
| Language | TypeScript |
| Web framework | Next.js |
| API | Next.js Route Handlers |
| Database | MySQL 8 |
| ORM | Prisma |
| Input validation | Zod |
| Styling | Tailwind CSS with tokens from `DESIGN.md` |
| Unit/integration tests | Vitest |
| Browser tests | Playwright |
| Deployment | Vercel for the app/API plus hosted MySQL |

Do not introduce a separate Express, Fastify, or Python service unless the selected concept genuinely requires it.

## 4. Repository Structure

Recommended structure:

```text
app/
  api/                    # HTTP handlers only
  (marketing)/            # Public pitch/landing routes
  (product)/              # Authenticated or demo product routes
components/
  ui/                     # Reusable primitives
  product/                # Domain components
lib/
  db.ts                   # Prisma singleton / connection handling
  env.ts                  # Validated environment variables
  errors.ts               # Typed application errors
  logger.ts               # Structured safe logging
repositories/
  houses.repository.ts
  members.repository.ts
  events.repository.ts
  tickets.repository.ts
services/
  recommendations/
  tickets/
  rooms/
schemas/
  api/                    # Zod request and response schemas
  domain/                 # Shared domain schemas
prisma/
  schema.prisma
tests/
  unit/
  integration/
  e2e/
```

Rules:

- Route handlers translate HTTP requests and responses only.
- Services own business rules and orchestration.
- Repositories own database queries.
- Components never access MySQL directly.
- AI provider calls remain behind a service interface.

## 5. Primary User and Journey

Before implementation, select exactly one primary user and journey:

| Concept | Primary user | Primary task |
|---|---|---|
| Cohabs Circles | Member | Receive and accept an explainable social connection or micro-event recommendation |
| Cohabs Care | Member / operations | Report, triage, route, and track a maintenance incident |
| Cohabs Match | Applicant / Community Manager | Find and explain the most suitable available rooms |

The selected journey determines the first API, screen, test, and demo script. Other concepts remain out of scope until the primary journey works end to end.

## 6. User Roles

Model these roles even if hackathon authentication is simplified:

- `member`
- `applicant`
- `community_manager`
- `operations`
- `admin`

Authorization belongs in the backend. Hiding a button in the frontend is not authorization.

For the demo, a role selector or seeded demo session is acceptable. Keep the authorization interface replaceable so real authentication can be added later.

## 7. Database Configuration

Local Docker connection:

```text
mysql://hackathon:hackathon@127.0.0.1:3307/cohabs_mock
```

Environment variable:

```text
DATABASE_URL=mysql://hackathon:hackathon@127.0.0.1:3307/cohabs_mock
```

Important rules:

- Keep credentials only in environment files and deployment settings.
- Commit `.env.example`, never `.env` or `.env.local`.
- Use Prisma introspection against the supplied schema rather than recreating tables manually.
- Use a single Prisma client instance during local development.
- Use a serverless-compatible connection pool in deployment.
- Keep the hosted database in or near the same region as the API.
- The deployed API cannot access the laptop's `127.0.0.1:3307` database.

## 8. Data and Domain Rules

### City scope

The dataset spans cities with different currencies and time zones.

- Store and exchange timestamps in UTC.
- Display dates using the associated city's time zone.
- Do not add or compare rents across currencies without an explicit conversion source and date.
- Scope houses, rooms, clubs, events, and recommendations by `cityId`.

### Housing and leases

- A room must not have more than one active lease.
- Hard availability constraints run before ranking or AI.
- Room and house relationships must be checked server-side.
- A won application should reference its resulting lease.

### Community

- Recommendations use opt-in interests and activity signals.
- Do not use nationality, age, birthdate, employment, or other sensitive characteristics to match people or allocate housing.
- A member must be able to understand why a connection or event was recommended.

### Maintenance

- Priority and safety rules override AI ranking.
- Duplicate incidents should be grouped, not silently deleted.
- AI may suggest classification and routing; deterministic rules validate the result.

## 9. Privacy Boundary

Never expose complete database rows to the browser.

Normally exclude:

- Email addresses.
- Birthdates.
- Private lease information.
- Internal notes.
- Protected house addresses.
- Raw AI prompts and provider responses.
- Tokens, credentials, and connection strings.

Create explicit public response types such as:

```ts
type PublicMember = {
  id: string;
  displayName: string;
  interests: string[];
  avatarUrl?: string;
};
```

Do not use `SELECT *` for browser-facing queries.

## 10. API Contract

### Standard success envelope

```json
{
  "data": {},
  "meta": {
    "requestId": "opaque-id"
  },
  "error": null
}
```

### Standard error envelope

```json
{
  "data": null,
  "meta": {
    "requestId": "opaque-id"
  },
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Check the highlighted information.",
    "fields": {}
  }
}
```

API requirements:

- Validate path, query, and body values with Zod.
- Return predictable HTTP status codes.
- Paginate large lists.
- Include units and time periods for metrics.
- Do not leak stack traces or SQL errors.
- Version only when an incompatible public contract exists; `/api` is sufficient for the hackathon.

## 11. Initial Endpoints

Shared read endpoints:

```text
GET /api/health
GET /api/cities
GET /api/houses?cityId=
GET /api/rooms?houseId=&availableOn=&budgetMax=
GET /api/events?cityId=&from=&limit=
GET /api/clubs?cityId=
GET /api/tickets?houseId=&status=&cursor=
```

Implement only the selected concept endpoint first:

```text
POST /api/circles/recommend
POST /api/tickets/triage
POST /api/rooms/recommend
```

Do not implement all three before one works end to end.

## 12. Recommendation and AI Boundary

Required flow:

```text
Validated request
  → deterministic eligibility filters
  → minimal sanitized database context
  → ranking or AI call
  → structured-schema validation
  → business-rule and safety validation
  → explanation generation
  → safe response DTO
```

Rules:

- AI never receives unrestricted database access.
- AI never writes directly to the database.
- All AI output must match a strict schema.
- Use hard constraints before probabilistic ranking.
- Show human-readable reasons rather than unexplained scores.
- Set a short timeout.
- Provide a deterministic local fallback.
- Cache only safe, non-personal, stable results.
- Record model/provider failures without logging sensitive context.

## 13. Safe Write Operations

For POST, PATCH, and DELETE operations:

- Authenticate and authorize first.
- Validate all fields.
- Confirm referenced records exist and belong to the correct scope.
- Use transactions when multiple rows must change together.
- Use idempotency keys or unique constraints for repeatable submissions.
- Prevent duplicate memberships, attendance records, tickets, or submissions.
- Record creation and status-change timestamps.
- Return the safe mapped resource, not the raw row.

Destructive actions require explicit confirmation in the UI and should not be necessary for the core hackathon demo.

## 14. Query and Performance Rules

- Select only required columns.
- Paginate members, applications, tickets, and attendance records.
- Avoid N+1 queries for cards and recommendations.
- Index frequently filtered foreign keys and dates.
- Candidate index fields include `cityId`, `houseId`, `memberId`, `status`, `startsAt`, and `createdAt`.
- Profile the main demo query with realistic mock-data volume.
- Reserve image dimensions to prevent layout shift.
- Prefer server rendering for the initial product state when it reduces loading complexity.

Do not add Redis or another cache until a measured need exists.

## 15. Synchronous vs. Background Work

Keep the primary demo request synchronous.

Background processing is justified only for work such as:

- Large batch recommendation generation.
- Image processing.
- Notification delivery.
- Long-running analytics recalculation.

Queues, workflows, WebSockets, and event buses are out of scope unless the selected concept cannot work without them.

## 16. Reliability and Demo Fallbacks

The demo must remain usable when an external service is slow or unavailable.

Include:

- A health endpoint that checks the API and database separately.
- Seeded demo users and scenarios.
- Loading, empty, retry, and error states.
- AI timeout handling.
- A deterministic fallback recommendation.
- A development-only reset mechanism.
- A local data mode if the hosted database cannot be reached.
- No dependency on Cohabs production APIs.

The fallback must preserve the same API response shape as the normal flow.

## 17. Observability

Log structured, minimal information:

- Request ID.
- Endpoint and method.
- Duration.
- Result status.
- Database error category.
- AI call duration and outcome.
- Fallback activation.

Never log:

- Passwords or bearer tokens.
- Connection strings.
- Email addresses or birthdates.
- Full member records.
- Raw prompts containing personal information.

## 18. Testing Strategy

Minimum test pyramid:

### Unit tests

- Eligibility and hard-constraint rules.
- Ranking behavior.
- Privacy mapping.
- Time-zone and currency handling.
- Fallback selection.

### API integration tests

- Valid request.
- Invalid request.
- Empty result.
- Unauthorized role.
- Database failure.
- AI timeout or invalid structured response.
- Duplicate submission.

### Browser test

One Playwright test should cover the complete judge-facing journey from opening the application to seeing the impact result.

## 19. Deployment Model

```text
GitHub
  → Vercel build and deployment
      ├─ Next.js frontend
      └─ API Route Handlers / Functions
             ↓
         Hosted MySQL
```

Deployment requirements:

- Hosted MySQL rather than the laptop's Docker database.
- Separate local, preview, and production environment variables.
- Secrets configured through the deployment platform.
- Database region aligned with the API region.
- Production migration or import procedure documented.
- Preview deployments must not modify production data.

## 20. Build Order

Follow this order:

1. Select the primary concept, user, and task.
2. Scaffold Next.js and environment validation.
3. Connect Prisma to local MySQL and introspect the schema.
4. Implement `/api/health`.
5. Implement the minimum read repository needed by the primary journey.
6. Write the deterministic business rule and its unit test.
7. Implement the main POST endpoint with validation.
8. Build the first end-to-end UI flow using `DESIGN.md`.
9. Add the AI enhancement behind the deterministic fallback.
10. Add impact evidence and the ready-to-ship explanation.
11. Run API and Playwright verification.
12. Deploy with hosted MySQL and rehearse the demo.

## 21. Explicit Non-Goals

Do not build during the hackathon unless the primary demo is already complete:

- Microservices.
- Kubernetes.
- Multiple databases.
- A custom identity provider.
- A generic chatbot.
- Complex real-time infrastructure.
- A full Cohabs admin replacement.
- A complete data warehouse.
- A mobile-native application.
- All three proposed product concepts.

## 22. Definition of Done

The system is demo-ready when:

- [ ] One primary journey works end to end.
- [ ] The database connection and `/api/health` are verified.
- [ ] Inputs and outputs are schema-validated.
- [ ] Sensitive fields do not reach the browser or logs.
- [ ] Business rules run before AI ranking.
- [ ] Recommendations contain understandable reasons.
- [ ] AI failure activates a working deterministic fallback.
- [ ] Core queries are bounded and avoid N+1 behavior.
- [ ] Loading, empty, and error states are implemented.
- [ ] Unit and API tests cover the principal risks.
- [ ] A Playwright test covers the demo journey.
- [ ] Mobile and desktop layouts follow `DESIGN.md`.
- [ ] The deployed app uses hosted MySQL and protected environment variables.
- [ ] The demo story connects member impact, business value, innovation, execution, and feasibility.

## 23. Open Decisions

Resolve these before scaffolding:

- Selected concept: Circles, Care, or Match.
- Primary user and role.
- Exact main endpoint and request/response contract.
- Whether AI is necessary for the MVP or added after deterministic ranking.
- Authentication approach for the demo.
- Hosted MySQL provider and deployment region.
- Final URL structure.
- Approved product name and one-line promise.

Record each final decision in this section so future implementation sessions do not reopen settled choices.
