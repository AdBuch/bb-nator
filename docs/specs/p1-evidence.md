# p1-evidence: Evidence submission and mentor decision

| | |
| --- | --- |
| Feature | [F11](../features/F11-nachweise-bewertung.md) (pilot subset) |
| Release branch | release/0.2-learning-path |
| Depends on | p1-tasks |
| Human gate | no |

## Goal
The apprentice shows what they did; the mentor decides with a written reason whether the evidence fulfils the task or needs rework. This closes the pilot loop. Competency levels 0–4 stay out until F11-A/B are decided; a verified task is **not** a competency grade.

## Current state
- p1-tasks: `task_assignment` with statuses up to `IN_PROGRESS`; `SUBMITTED`, `REWORK`, `DONE` are reserved for this spec.

## Scope
### Data (`V8__evidence.sql`, RLS, `protection_class=B`)
- `evidence_submission`: `id`, `tenant_id`, `assignment_id`, `apprentice_id`, `revision INT` (1, 2, … per assignment), `text TEXT NOT NULL` (20–8000 characters), `links JSONB` (0–10 items `{url, label}`; `label` max 100), `submitted_at`. Unique `(assignment_id, revision)`.
- `mentor_decision`: `id`, `tenant_id`, `assignment_id`, `submission_id UNIQUE`, `mentor_id`, `decision` `VERIFIED|REWORK`, `reason TEXT` (20–4000), `next_step TEXT NULL` (max 1000), `decided_at`.
- Both tables append-only for the runtime role (REVOKE UPDATE, DELETE in `afterMigrate.sql`).

### Rules
- Submit: only the apprentice owner, when the assignment is `ASSIGNED`, `IN_PROGRESS` or `REWORK` (an `ASSIGNED` one is started implicitly). Status → `SUBMITTED`.
- Links: only `https://` or `http://`, max 2000 characters, no credentials in the URL (`user:pass@`). The server never fetches them.
- Decide: a MENTOR currently assigned to the apprentice, on the **latest** submission, only while `SUBMITTED`. `VERIFIED` → assignment `DONE`; `REWORK` → `REWORK`.
- A decision cannot be changed or deleted. A correction is a new submission and a new decision.
- Goal progress (read model only, no table): for each goal version linked to an assignment, a state per apprentice: `geplant` (assigned), `in Arbeit` (in progress / rework), `eingereicht` (submitted), `durch Mentor bestätigt` (verified). Never a percentage or score.

### API
- `POST /api/v1/assignments/{id}/submissions` `{text, links}`.
- `GET /api/v1/assignments/{id}/history` → submissions and decisions in time order.
- `POST /api/v1/assignments/{id}/decisions` `{submissionId, decision, reason, nextStep?}`.
- `GET /api/v1/apprentices/{id}/goal-progress` → visible to the apprentice themself and their mentors (404 for others).
- Audit: `evidence.submitted`, `evidence.decided` (decision value in `details`, reason **not** copied into the audit `reason` field to avoid duplicating training content; `reason` stays empty).

### UI
- Apprentice task page: section "Nachweis einreichen": Textfeld "Was hast du gemacht und wie hast du es geprüft?", list of links with label, button "Einreichen". After REWORK: mentor reason and next step shown above the form.
- Mentor `/app/mentor/pruefen/:assignmentId`: task snapshot with criteria as checklist (for orientation, not stored), latest submission, history, decision radio "Erfüllt" / "Nacharbeit", required "Begründung" (counter, min 20), optional "Nächster Schritt", button "Entscheid speichern".
- Links render as text + link with `rel="noopener noreferrer"` and `target="_blank"`; never as HTML from user input.

## Non-goals
- No file uploads (class D documents and encryption come in f23).
- No competency levels, no rubric (f11-levels).
- No apprentice statement/objection on a decision (f11-levels).

## Security and privacy rules
- Submission and decision texts are training data (class B): visible only to the apprentice and their assigned mentors.
- Texts are never written to application logs and never sent to external services.
- Output encoding in the UI; no `innerHTML` with user text.

## Acceptance criteria
- **AC1** Apprentice submits on an IN_PROGRESS assignment → `SUBMITTED`, revision 1.
- **AC2** Mentor decides `REWORK` with reason → `REWORK`; apprentice sees reason; second submission is revision 2; mentor decides `VERIFIED` → `DONE`.
- **AC3** Deciding without reason or with a reason under 20 characters → 400; deciding on an older revision → 409 `not_latest`.
- **AC4** A mentor not assigned to the apprentice → 404 on history and decision.
- **AC5** `javascript:` and `data:` URLs and URLs with credentials are rejected (400).
- **AC6** Runtime role cannot update or delete submissions or decisions.
- **AC7** Goal progress shows `durch Mentor bestätigt` only after a VERIFIED decision; a cancelled or merely DONE-without-decision path cannot produce it (there is no such path; test that `DONE` only comes from a decision).
- **AC8** UI renders a submitted text containing `<script>` as plain text.

## Verification
- `cd backend && mvn -B verify`
- `cd frontend && npm run test:ci && npm run build`

## Implementation notes
_Filled in by the builder._
