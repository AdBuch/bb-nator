# p0-agent-workflows: Builder and merge workflows for the agent pipeline

| | |
| --- | --- |
| Feature | — (delivery) |
| Release branch | release/0.2-learning-path |
| Depends on | — |
| Human gate | **yes** (`.github/workflows/**`) |

## Goal
Make the pipeline in [PIPELINE.md](../process/PIPELINE.md) run without a person at the keyboard: Mistral builds the next ready item, fixes Codex findings, and a gate merges clean PRs into the release branch.

## Current state
- `ci.yml` runs backend, frontend, updater tests and a Docker smoke test on PRs and pushes to `main` and `release/**`.
- `python3 -m unittest discover -s scripts -p 'test_*.py'` already runs in CI.
- No agent workflows exist. The first run of this item is done by hand (`vibe --prompt` locally or Vibe Code Web).

## Scope
1. `scripts/agent/` (Python 3 standard library only, package with `__init__.py`):
   - `roadmap.py`: load and validate `docs/roadmap.json` (unique ids, known `depends`, allowed statuses), `next_item()` (first `ready` item whose `depends` are all `done`, skipping items with `owner: human`), `set_status(id, status)` writing the file back with stable formatting (`indent=1`, `ensure_ascii=False`, trailing newline).
   - `gate.py`: decide whether a PR may merge. Input: PR JSON, check runs, reviews, review threads, changed files (all as fetched from the GitHub API). Output: `(mergeable: bool, reasons: list[str])`. Pure function, no network.
   - `human_gate.txt`: one glob per line, the list from ADR-0003.
   - `github.py`: thin REST/GraphQL client on `urllib` with the token from the environment; never prints the token.
   - `prompts/build.md` and `prompts/fix.md`: the instructions passed to Mistral (see below).
   - Unit tests `scripts/agent/test_roadmap.py`, `scripts/agent/test_gate.py` with JSON fixtures.
2. `.github/workflows/agent-build.yml`
   - Triggers: `schedule` weekdays 18:00 UTC and `workflow_dispatch` (optional input `item`).
   - `concurrency: agent-build` (never two builds at once).
   - Job steps:
     1. Checkout the default release branch with `persist-credentials: false`.
     2. Pick the item with `roadmap.py`. If an open PR with label `agent-build` exists without `needs-human`, exit (the fix workflow owns it). If nothing is ready, exit with a notice.
     3. Create branch `feat/<version>-<id>` (version from `release` field, e.g. `0.2`).
     4. Install `mistral-vibe` at a pinned version, set up Java 21, Node 24 and Maven caches.
     5. Run `vibe --prompt "<rendered prompts/build.md>"` with **only** `MISTRAL_API_KEY` in its environment. No GitHub token exists yet in this step.
     6. After Vibe exits: verify that commits exist, that `docs/roadmap.json` still validates, that the item is `review`, and that no file outside the repo changed.
     7. Create the GitHub App token (`actions/create-github-app-token`) **after** Vibe has finished, push the branch, open the PR with body from `.agent/pr-body.md` (written by Vibe, gitignored) and labels `agent-build`, `v<release>`.
3. `.github/workflows/agent-fix.yml`
   - Triggers: `pull_request_review` (submitted) and `issue_comment` (created).
   - Runs only if the PR has label `agent-build`, no `needs-human`, its head repository is this repository, and the review or comment author equals the repository variable `CODEX_BOT_LOGIN`.
   - Rounds: labels `review-round-1` … `review-round-3`. At round 3 with open findings add `needs-human` and stop.
   - Collect unresolved review threads and Codex comments for the head commit into `.agent/findings.md`, run Vibe with `prompts/fix.md`, then push with the App token (created after Vibe), add the next round label.
4. `.github/workflows/agent-merge.yml`
   - Triggers: `workflow_run` of `CI` (completed), `pull_request_review`, and `schedule` every 30 minutes.
   - For each open PR labeled `agent-build` into `release/*`: fetch data, call `gate.py`, merge with `merge_method=merge` if allowed, otherwise write the reasons into the job summary (no PR comment spam).
   - After a merge: set the item to `done` in `docs/roadmap.json` on the release branch in a commit `roadmap: <id> done`.
5. `.gitignore`: add `.agent/`.
6. `docs/process/PIPELINE.md`: no change unless a fact differs; then note it under Implementation notes instead.

### Gate rules (`gate.py`)
Mergeable only if all hold:
- base ref starts with `release/`, label `agent-build`, no label `needs-human`, PR not draft, `mergeable_state` is exactly `clean`;
- every check run on the head SHA is `completed` with conclusion `success`, `skipped` or `neutral`, and at least the CI jobs `backend`, `frontend`, `smoke` are present;
- a Codex review exists for the head SHA: either a review by `CODEX_BOT_LOGIN` with `commit_id == head.sha`, or a Codex comment whose embedded review state names the head SHA as completed. If neither exists: not mergeable ("no review for head");
- no unresolved review thread started by `CODEX_BOT_LOGIN`;
- no changed file matches a glob in `human_gate.txt`.

### Prompt contents (`prompts/build.md`)
Must tell the agent, in this order: read `docs/process/PIPELINE.md`, `AGENTS.md`, `docs/architecture/TECHNOLOGY.md`, the spec path; build only Scope; commit per AC with `ACn:` prefix; run the Verification commands and the standard backend/frontend commands; fill Implementation notes; set item status `review`; write `.agent/pr-body.md` in the handoff format with the AC checklist; do not push, do not call GitHub, do not read files outside the repository.

## Non-goals
- No self-hosted runner, no cluster access from GitHub.
- No automatic merge into `main`.
- No editing of specs or ADRs by the builder.

## Security and privacy rules
- Vibe runs without any GitHub credential. Tokens are minted only in steps after Vibe and are never written to files or logs.
- `actions/checkout` with `persist-credentials: false` in every job that runs Vibe.
- `pull_request_target` is not used. Fix runs require the head repository to be this repository (forks never reach a step with secrets).
- Third-party actions pinned to a full commit SHA.
- Workflow `permissions:` minimal per job; the App token is limited to this repository.

## Acceptance criteria
- **AC1** `roadmap.py` picks the first `ready` item whose `depends` are `done`, rejects unknown statuses and dangling `depends`, and round-trips the file without reformatting other entries.
- **AC2** `gate.py` returns `False` with a reason for each failing rule above; fixtures cover: green+clean review (merge), review on old SHA, unresolved Codex thread, red check, missing required check, human-gate file, `needs-human` label, draft PR, base `main`.
- **AC3** `agent-build.yml` never exposes a GitHub token to the Vibe step (verifiable by reading the workflow: the token step comes after the Vibe step, and the Vibe step's `env` lists only `MISTRAL_API_KEY`).
- **AC4** `agent-fix.yml` stops after three rounds and adds `needs-human`.
- **AC5** `agent-merge.yml` merges only through `gate.py` and records `done` in the roadmap afterwards.
- **AC6** Manual: a dry run with `workflow_dispatch` on a test item opens a PR (product owner checks once after merge).

## Verification
- `python3 -m unittest discover -s scripts -p 'test_*.py'`
- `actionlint` on the three workflows if available in the sandbox; otherwise state that it was not run.

## Implementation notes
_Filled in by the builder._
