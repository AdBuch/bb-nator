# p1-goals: Local learning goals (company and mentor)

| | |
| --- | --- |
| Feature | [F07](../features/F07-sieben-perspektiven.md) (pilot subset) |
| Release branch | release/0.2-learning-path |
| Depends on | p1-user-admin |
| Human gate | no |

## Goal
Tasks must point to learning goals. The official BiVo catalogue is blocked (F06-A to F06-E open), so the pilot uses goals the company and the mentors write themselves. They are versioned, so a task keeps pointing to the exact wording it was assigned with.

## Current state
- No goal model. The demo has a free-text `learningGoal` on demo tasks only.
- [F07](../features/F07-sieben-perspektiven.md) defines seven sources; the pilot implements two: `COMPANY` (Betrieb) and `MENTOR` (Berufsbildner-Vision).

## Scope
### Data (`V6__learning_goals.sql`)
`learning_goal`: `id UUID PK`, `tenant_id`, `goal_key UUID NOT NULL` (same for all versions of one goal), `version INT NOT NULL`, `source VARCHAR(16) CHECK (source IN ('COMPANY','MENTOR'))`, `code VARCHAR(20) NULL` (local short code, unique per tenant among current versions, pattern `^[A-Z0-9][A-Z0-9.-]{0,19}$`), `title VARCHAR(200) NOT NULL`, `description TEXT NULL` (max 4000), `status VARCHAR(10) CHECK IN ('CURRENT','SUPERSEDED','ARCHIVED')`, `created_by UUID NOT NULL`, `created_at`. Unique `(tenant_id, goal_key, version)`. Partial unique index: one `CURRENT` per `goal_key`. RLS standard policy. `COMMENT ... 'protection_class=B tenant training content, no personal data'`.

### Rules
- `COMPANY` goals: create/edit/archive by BB_LEAD. `MENTOR` goals: create by MENTOR; edit/archive by their author or BB_LEAD.
- Editing creates a new version (`version+1`, old row `SUPERSEDED`) in one transaction. Rows are never updated in content.
- Archiving sets the current version `ARCHIVED`; archived goals can no longer be linked to new tasks but stay readable.
- Read: every ACTIVE user with a training role (APPRENTICE, MENTOR, BB_LEAD) may list goals of their tenant. Goals are not personal data.
- `source` values other than `COMPANY`/`MENTOR` are rejected with 400 `source_not_available` (official goals come with f06-bivo-import).

### API (`/api/v1/goals`)
- `GET /?source=&status=CURRENT|ARCHIVED&q=` → current versions (default) with `id`, `goalKey`, `version`, `source`, `code`, `title`, `description`, `author` display name.
- `GET /{id}` → one version; `GET /by-key/{goalKey}/versions` → history.
- `POST /` `{source, code?, title, description?}` → 201 with the new version.
- `POST /by-key/{goalKey}/versions` `{code?, title, description?}` → new version.
- `POST /by-key/{goalKey}/archive`.
- Audit: `goal.created`, `goal.revised`, `goal.archived`.

### UI `/app/ziele`
- Visible for MENTOR and BB_LEAD (APPRENTICE sees goals only through their tasks).
- List with filter Quelle (Betrieb / Mentor), search, "Neues Ziel".
- Form: Kürzel (optional), Titel, Beschreibung; source chosen by role (BB_LEAD may choose, MENTOR fixed to Mentor).
- Badge "Version n", link "Verlauf".
- Hint text on the page: "Offizielle Leistungsziele der Bildungsverordnung folgen mit dem Katalogimport."

## Non-goals
- No official BiVo codes or texts; do not invent any.
- No apprentice wishes, school or üK goals, goal relationships, semesters (f07-perspectives, f08-learning-plan).

## Acceptance criteria
- **AC1** BB_LEAD creates a COMPANY goal; MENTOR creates a MENTOR goal; APPRENTICE gets 403 on POST.
- **AC2** Revising creates version 2; version 1 stays readable and `SUPERSEDED`; exactly one `CURRENT` per goal key (DB constraint test).
- **AC3** A MENTOR cannot revise another mentor's goal or a COMPANY goal (403).
- **AC4** `source: "OFFICIAL"` → 400 `source_not_available`.
- **AC5** Goals of tenant A are not visible in tenant B; a direct id of B gives 404.
- **AC6** Duplicate `code` among current goals of a tenant → 409 `code_taken`.
- **AC7** All writes produce audit entries.

## Verification
- `cd backend && mvn -B verify`
- `cd frontend && npm run test:ci && npm run build`

## Implementation notes
_Filled in by the builder._
