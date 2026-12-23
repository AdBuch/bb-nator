# Implementation specifications

One file per buildable item in [`docs/roadmap.json`](../roadmap.json). Specs are written by the spec author (Claude) and implemented by the builder (Mistral) following [PIPELINE.md](../process/PIPELINE.md).

A spec is the contract for one PR. Feature documents in `docs/features/` describe the product idea and decisions; a spec says exactly what to build now.

## Rules for the builder
- Build what is under **Scope**. Leave everything under **Non-goals** out.
- Every **AC** (acceptance criterion) needs at least one automated test that fails without the change, unless the AC says "manual".
- When the spec and existing code disagree, the code wins for facts (names, signatures) and the spec wins for behaviour. Note the difference under **Implementation notes**.
- When the spec is unclear in a way that changes behaviour, stop and ask (label `needs-human`). Do not guess on security, privacy or data model questions.
- UI text is German (Swiss spelling, no ß). Code, identifiers, comments and commit messages are English.
- Migration file names in specs (`V6__...`) are suggestions: use the next free Flyway version on the release branch.
- A spec that adds a page also adds its navigation entry for the roles that may open it.
- Endpoints return 404, not 403, for single objects the caller may not see; 403 is for actions on lists or areas the caller's role excludes.

## Template

```markdown
# <id>: <title>

| | |
| --- | --- |
| Feature | F.. |
| Release branch | release/... |
| Depends on | ids |
| Human gate | yes/no (see ADR-0003) |

## Goal
Why this exists, in two or three sentences.

## Current state
What already exists in the code and must be reused.

## Scope
## Non-goals
## Data model and migration
## API
## UI
## Security and privacy rules
## Acceptance criteria
- **AC1** ...
## Verification
Commands to run and tests to add.
## Implementation notes
Filled in by the builder.
```

## Index (pilot)

| Spec | Title |
| --- | --- |
| [p0-agent-workflows](p0-agent-workflows.md) | Builder and merge workflows |
| [p0-images](p0-images.md) | Container images to GHCR |
| [p0-external-db](p0-external-db.md) | Company PostgreSQL server |
| [p0-k8s-base](p0-k8s-base.md) | Kubernetes base manifests |
| [p0-gitops](p0-gitops.md) | Flux templates and deployment runbook |
| [p1-account-status](p1-account-status.md) | Account status PENDING / ACTIVE / DISABLED |
| [p1-login-ui](p1-login-ui.md) | Login, app shell, role start page |
| [p1-audit-log](p1-audit-log.md) | Audit trail and protection classes |
| [p1-user-admin](p1-user-admin.md) | User administration and mentor assignment |
| [p1-goals](p1-goals.md) | Local learning goals |
| [p1-tasks](p1-tasks.md) | Learning tasks |
| [p1-evidence](p1-evidence.md) | Evidence and mentor decision |
| [p1-home-views](p1-home-views.md) | Mentor cockpit and apprentice start page |
| [p1-pilot-gate](p1-pilot-gate.md) | Pilot end-to-end and negative tests |
