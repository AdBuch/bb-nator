# p1-home-views: Mentor cockpit and apprentice start page

| | |
| --- | --- |
| Feature | [F09](../features/F09-mentor-cockpit.md), [F13](../features/F13-lernenden-dashboard.md) (pilot subset) |
| Release branch | release/0.2-learning-path |
| Depends on | p1-evidence |
| Human gate | no |

## Goal
Each role opens BB-NATOR and immediately sees what needs doing today: the mentor what to review and who is stuck, the apprentice what to work on next.

## Current state
- After p1-login-ui the start pages `/app/mentor` and `/app/lernende` are placeholders.
- After p1-tasks and p1-evidence all data exists; the endpoints there are list-oriented.

## Scope
### API (read models, one query each, no N+1)
- `GET /api/v1/mentor/overview` (MENTOR):
  - `toReview`: submitted assignments of own apprentices, oldest `submitted_at` first: assignment id, apprentice name, task title, submitted at, revision.
  - `apprentices`: per assigned apprentice: id, name, counts `open` (ASSIGNED + IN_PROGRESS + REWORK), `waitingForReview`, `overdue`, `doneLast30Days`, `lastActivityAt` (latest submission or start).
  - `overdue`: assignments past due, oldest first (max 20).
- `GET /api/v1/apprentice/overview` (APPRENTICE, own data only):
  - `next`: the assignment to work on next: first `REWORK`, then `IN_PROGRESS`, then `ASSIGNED`, each by due date (nulls last), then assigned at.
  - `open`, `inReview`, `recentlyDone` (last 5) lists.
  - `latestDecisions`: last 3 decisions with decision, mentor name, date, next step.
  - `goalProgress`: from p1-evidence, grouped by state.

### UI
- `/app/mentor` "Heute":
  1. "Zu prüfen (n)" list with button "Prüfen" → review page.
  2. "Meine Lernenden" table: Name, Offen, Wartet auf Prüfung, Überfällig, Zuletzt aktiv; row link to a filtered assignment list.
  3. "Überfällig" list.
  4. Button "Neue Aufgabe".
- `/app/lernende` "Mein Tag":
  1. Card "Als Nächstes" with the `next` assignment and one primary button ("Weiterarbeiten" / "Starten" / "Nacharbeit ansehen").
  2. Lists "Offen", "In Prüfung", "Erledigt".
  3. "Letzte Rückmeldungen".
  4. "Meine Ziele": states as words with icons, no percentages.
- Empty states with one sentence of guidance each ("Noch keine Aufgaben. Deine Mentorin oder dein Mentor weist dir hier Aufgaben zu.").
- Mobile layout down to 360 px width; tables become stacked cards.

## Non-goals
- No charts, scores, rankings, XP, time tracking.
- No BB_LEAD overview over all apprentices (needs F01-D decision on BB_LEAD access to training data).
- No daily reflection ("Was habe ich heute erreicht?" is f13-learner-dashboard).

## Security and privacy rules
- Same visibility as p1-tasks: mentors only see currently assigned apprentices.
- Counts must not leak existence of other apprentices (no tenant-wide totals in the mentor view).

## Acceptance criteria
- **AC1** A mentor with two apprentices sees exactly those two and their correct counts (fixture with all statuses).
- **AC2** `toReview` lists only `SUBMITTED` assignments, oldest first.
- **AC3** The apprentice's `next` follows the order REWORK → IN_PROGRESS → ASSIGNED, then due date.
- **AC4** A mentor without apprentices and an apprentice without tasks see the empty states.
- **AC5** Each overview endpoint runs a bounded number of SQL statements independent of data size (test with a statement counter or query-count assertion).
- **AC6** Pages are usable at 360 px width and with keyboard only; axe check without serious violations (in p1-pilot-gate's browser tests, or component-level here if available).

## Verification
- `cd backend && mvn -B verify`
- `cd frontend && npm run test:ci && npm run build`

## Implementation notes
_Filled in by the builder._
