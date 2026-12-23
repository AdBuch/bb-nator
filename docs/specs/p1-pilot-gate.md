# p1-pilot-gate: Pilot end-to-end and negative tests

| | |
| --- | --- |
| Feature | [F02](../features/F02-mandantenfaehigkeit.md), cross-cutting |
| Release branch | release/0.2-learning-path |
| Depends on | p1-home-views |
| Human gate | **yes** (adds a CI workflow job) |

## Goal
Prove automatically, on every PR, that the whole pilot flow works in a real browser against the real stack, and that the main ways to see other people's data fail. Plus a short checklist of what a human must confirm before real apprentices use it.

## Current state
- CI: backend, frontend, updater tests and a compose smoke test in demo mode.
- Integration tests cover tenant isolation and the runtime role.

## Scope
1. `e2e/` folder with Playwright (TypeScript, pinned version), own `package.json` and lockfile.
2. `compose.e2e.yaml` (override): non-demo profile, a test OpenLDAP container (pinned image) seeded from `e2e/ldap/seed.ldif` with fictional users: `admin`, `leitung`, `mentor.a`, `mentor.b`, `lernende.1`, `lernende.2`, `lernende.3`, `gesperrt` (passwords only for the test container, clearly marked). LDAP only on the compose network, no published port.
3. Flow test (`e2e/tests/pilot-flow.spec.ts`), one user per browser context:
   1. `admin` (bootstrap) grants BB_LEAD to `leitung`.
   2. `mentor.a`, `lernende.1`, `lernende.2` log in once → PENDING page.
   3. `leitung` activates them with roles, assigns `mentor.a` to `lernende.1` and `lernende.2`.
   4. `leitung` creates a COMPANY goal; `mentor.a` creates a task with that goal and assigns it to both.
   5. `lernende.1` starts, submits evidence with a link; `mentor.a` requests rework; `lernende.1` resubmits; `mentor.a` verifies.
   6. `lernende.1` sees the task done and the goal "durch Mentor bestätigt"; `lernende.2` still sees it open.
4. Negative browser tests:
   - `mentor.b` (no apprentices) opening the review URL of `lernende.1`'s assignment sees "nicht gefunden".
   - `lernende.2` opening `lernende.1`'s assignment URL sees "nicht gefunden".
   - `gesperrt` (DISABLED via `leitung`) cannot log in.
5. Negative API tests (backend integration tests, if not already present from earlier specs, collect them in `PilotSecurityIntegrationTest`): every write endpoint without CSRF → 403; every read endpoint without session → 401; cross-tenant ids on every `{id}` endpoint → 404; runtime role is not superuser and has no BYPASSRLS.
6. Accessibility: `@axe-core/playwright` on login, mentor start, apprentice start, review page, admin page; fail on `serious` or `critical`.
7. CI job `e2e` in `ci.yml`, `needs: [backend, frontend]`, runs compose with the override, Playwright headless Chromium, uploads trace and screenshots on failure.
8. `docs/requirements/PILOT_GATE.md`: the human checklist before real data (see below), each with owner and date fields left empty.

### Human checklist content (`PILOT_GATE.md`)
- Privacy review of the pilot scope done by the company (PRIVACY.md, protection class B only).
- HTTPS and `SESSION_COOKIE_SECURE=true` in the pilot environment.
- LDAPS with a certificate the backend trusts.
- The DB team confirmed daily backups with point-in-time recovery and one tested restore of the `bbnator` database (p0-backup, `DATABASE_SETUP.md`).
- Bootstrap admin and first BB_LEAD named.
- Apprentices and mentors informed what is stored and who can see it.
- `demo` profile not active.

## Non-goals
- No load tests.
- No tests against the cluster (p0-gitops adds a post-deploy smoke later).

## Acceptance criteria
- **AC1** The flow test passes in CI from a clean database.
- **AC2** Each negative browser test passes and would fail if the backend returned the data (verified once by temporarily breaking a check locally; describe in the PR, do not commit).
- **AC3** API negative tests cover every endpoint registered under `/api/v1/**` except the public session ones; a new endpoint without a negative test fails a coverage assertion (list endpoints via Spring's `RequestMappingHandlerMapping`).
- **AC4** Axe finds no serious or critical violations on the five pages.
- **AC5** `PILOT_GATE.md` exists and is linked from `docs/ROADMAP.md`.
- **AC6** The LDAP test passwords exist only in `e2e/` and are documented as test-only.

## Verification
- `cd backend && mvn -B verify`
- `docker compose -f compose.yaml -f compose.e2e.yaml up -d --build && cd e2e && npm ci && npx playwright test` (state if Docker is unavailable in the sandbox; CI runs it).

## Implementation notes
_Filled in by the builder._
