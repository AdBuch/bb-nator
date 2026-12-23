# p1-tasks: Learning tasks: create, assign, track

| | |
| --- | --- |
| Feature | [F10](../features/F10-aufgaben-assistent.md) (pilot subset) |
| Release branch | release/0.2-learning-path |
| Depends on | p1-goals |
| Human gate | no |

## Goal
The core of the pilot: a mentor writes a learning task with purpose and acceptance criteria, links it to goals, and assigns it to one or more of their apprentices. Each apprentice gets their own copy and works on it.

## Current state
- Mentor assignments (`mentor_assignment`) and roles exist; p1-goals provides versioned goals.
- The demo has its own simplified `demo_task` table; do not reuse or change it.

## Scope
### Data (`V7__learning_tasks.sql`, all with RLS and `protection_class=B`)
- `learning_task`: `id`, `tenant_id`, `author_id`, `title VARCHAR(160)`, `purpose TEXT` (why, max 2000), `instructions TEXT` (max 8000), `criteria JSONB` (array of 1–15 strings, each max 300), `status` `DRAFT|PUBLISHED|ARCHIVED`, `created_at`, `updated_at`.
- `learning_task_goal`: `task_id`, `goal_id` (a specific goal **version**), PK both, `tenant_id`.
- `task_assignment`: `id`, `tenant_id`, `task_id`, `apprentice_id`, `assigned_by`, `assigned_at`, `due_date DATE NULL`, `status` `ASSIGNED|IN_PROGRESS|SUBMITTED|REWORK|DONE|CANCELLED`, `snapshot JSONB NOT NULL` (title, purpose, instructions, criteria, goal version ids and titles at assignment time), `status_changed_at`, `cancel_reason VARCHAR(500) NULL`. Partial unique index: one non-cancelled assignment per `(task_id, apprentice_id)`.

### Rules
- Create/edit tasks: MENTOR and BB_LEAD. Only the author edits. Editing a published task changes only future assignments (existing ones keep their snapshot).
- Publishing needs: title, purpose, at least one criterion, at least one **current** goal.
- Assign: a MENTOR may assign only to apprentices they are assigned to (`mentor_assignment`); BB_LEAD only to ACTIVE apprentices of the tenant. Assigning publishes a draft.
- Apprentice transitions: `ASSIGNED → IN_PROGRESS` (start). `SUBMITTED`, `REWORK`, `DONE` are set only by p1-evidence.
- Cancel: the assigning user or BB_LEAD, with reason, from any state except `DONE`.
- Visibility of assignments: the apprentice (own), mentors currently assigned to that apprentice, the assigning user. Nobody else, including ADMIN and BB_LEAD without a mentor relation (BB_LEAD sees only what they assigned themselves).
- Objects the caller may not see return **404**, never 403, so ids cannot be probed.
- Overdue = `due_date < today (Europe/Zurich)` and status not `DONE`/`CANCELLED`; computed, not stored.

### API
Tasks (`/api/v1/tasks`):
- `GET /?status=` → tasks authored by the caller.
- `POST /` → draft. `GET /{id}`, `PUT /{id}` (author), `POST /{id}/archive` (author).
- `POST /{id}/assignments` `{apprenticeIds: [...], dueDate?}` → per apprentice `created` or `skipped` with reason (`already_assigned`, `not_your_apprentice`, `not_active`). Atomic per apprentice, not all-or-nothing.

Assignments (`/api/v1/assignments`):
- `GET /?apprenticeId=&status=&overdue=true` → visible assignments.
- `GET /{id}` → assignment with snapshot.
- `POST /{id}/start` (apprentice owner).
- `POST /{id}/cancel` `{reason}`.

Audit: `task.created`, `task.published`, `task.archived`, `assignment.created`, `assignment.started`, `assignment.cancelled` with `subject_user_id` = apprentice for assignment actions.

### UI
- Mentor `/app/aufgaben`: list of own tasks (Entwurf / Veröffentlicht / Archiviert), "Neue Aufgabe".
- Editor: Titel, Wozu (Zweck), Anleitung, Abnahmekriterien (list, add/remove/reorder), Ziele (search and pick from current goals), Speichern als Entwurf.
- Dialog "Zuweisen": checkboxes of own apprentices, optional Fälligkeitsdatum, result list per apprentice.
- Apprentice `/app/lernende/aufgaben/:id`: snapshot content, linked goals, due date, button "Starten".

## Non-goals
- No templates (f29-templates), no Jira link (f16-jira), no hint levels.
- No file attachments.
- No notifications by email.

## Acceptance criteria
- **AC1** A mentor creates a draft, links a goal, assigns it to two own apprentices; both get separate assignments with a snapshot.
- **AC2** Editing the task afterwards does not change existing snapshots.
- **AC3** Assigning to an apprentice of another mentor yields `skipped: not_your_apprentice`; to a DISABLED apprentice `not_active`; twice `already_assigned`.
- **AC4** An apprentice sees only own assignments; `GET` on another apprentice's assignment id → 404; another tenant's id → 404.
- **AC5** A mentor no longer assigned to an apprentice loses read access to that apprentice's assignments.
- **AC6** Publishing without goal or criteria → 400 with field errors; linking an archived or superseded goal → 400.
- **AC7** Only the owner can start; cancel requires a reason; all actions audited.
- **AC8** Overdue filter returns exactly the assignments past due (clock injected in tests).

## Verification
- `cd backend && mvn -B verify`
- `cd frontend && npm run test:ci && npm run build`

## Implementation notes
_Filled in by the builder._
