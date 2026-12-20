# Shared instructions for BB-NATOR agents

## Mission
Build an educational tool that strengthens apprentice independence, practical competence, reflection and successful EFZ completion.

## Mandatory workflow
Follow [STEPS.md](STEPS.md): **plan → develop → independent review → test → human-approved merge → next step**.

## Release 0.1 implementation resources
- [Release 0.1 execution checklist](docs/requirements/RELEASE_0_1.md)
- [Local development & commands](docs/process/LOCAL_DEVELOPMENT.md)
- [Module and onion-layer template](docs/architecture/MODULE_TEMPLATE.md)
- [Agent roles](agents/PLANNER.md) ([Developer](agents/DEVELOPER.md), [Reviewer](agents/REVIEWER.md), [Tester](agents/TESTER.md))

## Required reference documents
- [Product vision and seven planning perspectives](docs/requirements/PRODUCT_VISION.md)
- [Mentor dashboard, task creation and evidence workflows](docs/requirements/BB_COCKPIT.md)
- [UX mockup/wireframe specification](docs/design/UX_WIREFRAMES.md)
- [Release targets and acceptance gates](docs/requirements/RELEASES.md)
- [Technology and Onion Architecture](docs/architecture/TECHNOLOGY.md)
- [Direct Jira/GitLab and BCS Agent integration architecture](docs/architecture/INTEGRATION_AND_REUSE_PLAN.md)
- [Identity, tenancy and data protection decisions](docs/architecture/ADR-0002-identity-tenancy-data-protection.md)
- [Data protection mechanism](docs/requirements/PRIVACY.md)
- [Roadmap](docs/ROADMAP.md) and [feature documents](docs/features/README.md): update the feature's status and decisions when implementing it

## Frontend design
- Follow [BB-NATOR Worlds design and learning UX](docs/design/DESIGN.md): desktop-first, visual discovery, accessible work surfaces, action-first navigation and honest preview states. Do not copy existing proprietary UIs or equate activity with competence.

## Education plan
- Follow [Ausbildungs-Kompass and evidence mapping](docs/architecture/EDUCATION_PLAN.md): official reference vs full catalogue, source dimensions, learner/project coverage and explicit assessment separation.

## Daily learning overview
- Follow [Tagesrückblick and source attribution](docs/architecture/DAILY_ACTIVITY.md); educational events, explicit source, voluntary game sharing, no attendance or competence inference.

## Architecture
- Monorepo; modular monolith.
- Java 21, Spring Boot, Maven, Angular, PostgreSQL, Flyway and Docker Compose.
- Keep domain logic separate from persistence, transport and UI.
- Prefer simple maintainable solutions over premature abstractions.

## Safety and boundaries
- Work only on a feature branch. Do not push or merge main without explicit human approval.
- Never use sudo, privileged containers or destructive infrastructure commands.
- Never commit secrets, personal apprentice data, real grades, confidential company material or proprietary code.
- Do not send private source or personal data to external AI services without explicit authorization.
- All demo identities and progress metrics must be fictional.
- Do not equate focus minutes, XP or number of tickets with verified competency.
- Preserve accessibility and privacy-by-design.

## Engineering quality
- Small commits; focused PRs; reproducible builds.
- Add tests for behavior changes; use migrations for schema changes.
- Never report a test as passed unless it was actually executed.
- When uncertain, surface the uncertainty rather than inventing implementation details.
- Review and testing should be independent of the author when possible.

## Code Review Rules
Applies to every review: Codex (`@codex review`, `@codex security review`), Claude and human reviewers. Review the diff against these rules and cite the rule behind each finding. Report only real defects or rule violations, not personal style preferences or formatting that CI already enforces.

Severity: **P0** exploitable security or data-protection defect, data loss · **P1** violated rule from this section, missing test for a behaviour change, wrong result · **P2** robustness, maintainability, minor gap. Architecture and code-smell violations below are at least **P1** unless marked otherwise: this repository is also learning material for apprentices.

### Architecture
- **Dependency direction:** `interfaces/rest → application → domain`; `infrastructure` implements ports. `domain` and `application` import no Spring, JPA, JDBC, HTTP or Jackson types (see [TECHNOLOGY.md](docs/architecture/TECHNOLOGY.md), [MODULE_TEMPLATE.md](docs/architecture/MODULE_TEMPLATE.md)).
- **No business rules in controllers, JPA entities or SQL strings** when they can live in domain/application. Controllers only map HTTP to use cases and errors to status codes.
- **No cross-module database access:** a module reads or writes another module's tables only through that module's application port.
- **Schema changes only via new Flyway migrations.** Never edit a merged migration. Version numbers must stay strictly ordered across stacked PRs; flag a PR whose base branch lacks an earlier migration it depends on.
- **Profiles and feature flags stay separated:** demo code is `@Profile("demo")`, pilot code is behind its flag and `!demo`; real-data paths never fall back to demo data or demo security.
- **Angular:** feature folders (`domain`, `application`, `infrastructure`, `components`, `pages`); HTTP only in `infrastructure` or a facade, business rules in pure functions; one source of truth per state; no `any`, no nested subscriptions, explicit loading/error/empty states.
- **New dependencies, new modules or a deviation from these rules** need an ADR and human approval before implementation; a PR that introduces one without it is P1.

### Security and data protection
- **Tenant isolation (P0):** every new table with tenant data has `tenant_id`, `ENABLE` **and** `FORCE ROW LEVEL SECURITY`, a policy with `USING` and `WITH CHECK`, and composite foreign keys `(id, tenant_id)` to its parents. Queries additionally filter by tenant explicitly.
- **Authorization (P0):** tenant and actor always come from the authenticated session, never from request body, path or headers. Object access is checked server-side per request (role **and** relationship, e.g. mentor assignment); a URL matcher alone is not enough.
- **Runtime DB role (P0):** `bbnator_app` stays least-privileged. Check that `afterMigrate.sql` does not re-grant rights a migration revoked (audit tables stay append-only).
- **Concurrent writes (P1):** every read-modify-write (status change, mapping replace, profile update, event that records "previous → new") uses a row lock, an advisory lock or an optimistic revision checked in the `UPDATE … WHERE`. Require a concurrency test when the PR claims "no duplicates" or "no lost update".
- **Input and trust boundaries (P1):** validate every external value server-side (length, allow-list, range). Trust client-address or forwarded headers only from an explicitly configured proxy and accept only IP literals. Never build SQL by string concatenation with input; use parameters or encoded payloads.
- **Rate limits and caches (P1):** a limiter or bounded cache must not turn a full table into a global denial of service; evict instead of rejecting everyone.
- **Personal data (P0):** no real apprentice data, grades, LDAP subjects, passwords or secrets in code, fixtures, logs, audit details or error messages. Records with personal data carry a protection class (`@Protection`) and follow [ADR-0002](docs/architecture/ADR-0002-identity-tenancy-data-protection.md) and [PRIVACY.md](docs/requirements/PRIVACY.md).
- **Audit and events (P1):** log only real changes (no event for an unchanged save), keep the affected parties needed to reconstruct a decision, and make sure noise such as read events cannot push relevant entries out of the audit view.
- **Sessions and CSRF (P1):** state-changing endpoints require CSRF; expired or deactivated sessions are handled explicitly in the UI (no stuck state); cookies stay `Secure` outside local development.
- **Competence claims (P1):** activity, task status, XP or focus minutes are never presented or stored as verified competence.

### Code smells
- **Unreadable density:** long one-line methods, several statements per line, chains of conditions without named checks, fully qualified class names inline. Security-relevant code must be readable in one pass.
- **Hidden construction:** objects with fixed configuration created inside controllers or services (`new …(60, 4096, …)`) instead of injected beans with configuration properties.
- **Swallowed errors:** empty `catch`, catch-all mapping to 200 or 400, or `IllegalArgumentException` used for authorization.
- **Magic values:** unexplained numbers, role names, cohort or module IDs duplicated across backend, frontend and SQL without one named source.
- **Duplicated logic** that already exists in a domain function or another module; **dead code**, commented-out code, build artefacts (`__pycache__`, `dist/`, `*.pyc`) or temporary files.
- **Speculative abstraction:** interfaces with a single trivial implementation, wrappers that only forward, generic `utils` packages.
- **Tests that do not protect:** assertions weakened or removed to make CI green, tests without the error path, tests that only check the happy path of a security rule. Each behaviour change needs a test for success and failure.
- **Docs that contradict code:** PR description, feature status or ADR claims something the diff does not implement (e.g. "no duplicates", "fully tested").

## Agent handoff format
1. Goal and scope
2. Files changed
3. Acceptance criteria status
4. Tests run (exact commands/results)
5. Security/privacy considerations
6. Open issues and next step
