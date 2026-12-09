# Agent pipeline: spec → build → review → merge → deploy

**Status:** proposed with [ADR-0003](../architecture/ADR-0003-agent-pipeline-and-gitops.md). Every agent run starts without memory and reads this file first, then `AGENTS.md`, then its spec.

```text
 Claude ──writes──▶ docs/roadmap.json + docs/specs/<id>.md   (status: ready)
                         │
 Mistral ◀──picks first ready item────┘
    │  branch feat/<release>-<id>, code + tests, PR into release/*
    ▼
 Codex reviews head ──findings──▶ Mistral fixes (max 3 rounds)
    │ clean review + green CI + no human-gate path
    ▼
 auto-merge into release/*  ──CI builds images──▶ GHCR
                                                 │
 Flux (in cluster) ◀──pulls new image tag────────┘ → pilot namespace
 Product owner: release PR → main, tag → prod
```

## Roles

| Role | Agent | Writes | Never |
| --- | --- | --- | --- |
| Spec author | Claude | `docs/roadmap.json`, `docs/ROADMAP.md`, `docs/specs/**`, feature docs, ADR drafts | application code |
| Builder | Mistral (Vibe, Devstral) | code, tests, migrations, `status` of its own item, the "Implementation notes" section of its spec | other specs, ADRs, `PRIVACY.md`, pipeline files |
| Reviewer | Codex | PR review comments | commits |
| Deployer | Flux in the cluster | nothing in this repo; image tag bumps in the private deploy repo | — |
| Product owner | human | answers in `roadmap.json → questions`, approves human-gate PRs, promotes to prod | — |

## Item states in `docs/roadmap.json`

`needs-spec` → `ready` → `building` → `review` → `done`, plus `blocked` (with a `blocked` reason) at any point.

- Only Claude moves `needs-spec` → `ready` and sets `blocked` for missing decisions.
- Only the builder moves `ready` → `building` → `review`.
- `done` is set by the merge workflow right after the PR is merged.

## Builder run (Mistral)

Trigger: scheduled GitHub Actions workflow, manual dispatch, or a local `vibe --prompt` run. Exactly one item per run.

1. Check out the release branch named in the item (`release`). Read `docs/process/PIPELINE.md`, `AGENTS.md`, `docs/architecture/TECHNOLOGY.md`, then the spec.
2. **Pick:** the first item in `items` order with `status: ready` whose `depends` are all `done` and that has no `owner: human` (those are steps for people, such as the cluster bootstrap). If there is an open PR with label `agent-build` for an item, finish that one first (see Review loop). If no item qualifies, stop and report "nothing ready".
3. Set the item to `building` in the first commit of a branch `feat/<release-version>-<id>` (example `feat/0.2-p1-login-ui`).
4. Implement **only** what the spec lists under Scope. Anything under Non-goals stays out, even if it looks useful.
5. One or more commits per acceptance criterion. The commit subject starts with the criterion: `AC3: reject login when account is DISABLED`.
6. Run every command under "Verification" in the spec, plus:
   - `cd backend && mvn -B verify`
   - `cd frontend && npm ci && npm run test:ci && npm run build`
   Never claim a command passed that was not run. If a command cannot run in the sandbox (for example Docker), say so in the PR.
7. Fill in the spec's "Implementation notes" section: what was built, deviations and why, follow-ups. Set the item to `review`.
8. Open a PR against the release branch. Title `<id>: <spec title>`. Labels `agent-build` and the release label. Body uses the handoff format from `AGENTS.md`, lists each acceptance criterion with ✓/✗ and the test that proves it.

### Review loop
- Codex reviews each head commit automatically.
- For each finding: fix it in a commit `Review: <what>` with a regression test, or answer in the thread why it does not apply.
- After a push, Codex reviews the new head. Each push after the first review counts as one round. **Maximum three rounds.** After the third round with open findings, add label `needs-human` and stop.
- A review counts only for the exact head commit.

### Stop and hand over (label `needs-human`, item `blocked`)
- The spec is contradictory or a decision is missing. Write the question into the PR; Claude moves it to `questions`.
- A change would weaken a rule in `PRIVACY.md`, ADR-0002 or the security configuration.
- Tests or CI stay red after two attempts.

## Merge gate (workflow `agent-merge`)
A feature PR into `release/*` merges automatically (merge commit, no squash) when all of these hold:
1. Label `agent-build` and no label `needs-human`.
2. All required CI checks are green on the head commit.
3. The latest Codex review refers to the head commit and has no unresolved threads.
4. The diff touches no human-gate path (list in ADR-0003).

Otherwise the PR waits for the product owner.

## Spec run (Claude)
- After every change to `docs/roadmap.json` run `python3 scripts/render_roadmap.py` so `docs/ROADMAP.md` matches.
- Keep **at least two** items `ready` ahead of the builder.
- A spec is `ready` only when every open question for it is answered in `questions` or explicitly deferred as a non-goal.
- After each merge: read the PR's implementation notes, update the feature doc status, correct the next specs if the code differs from what they assumed.
- New wishes from the product owner become items in the right place, not silent changes to a running item.

## Rules every run follows
- The repository is **public**. No internal hostnames, addresses, names of real people, real apprentice data or secrets in code, tests, docs, commit messages or PRs.
- Synthetic data only. Demo identities are fictional.
- The `demo` profile must never be active in `prod`.
- Migrations are expand/contract (ADR-0003 §6). Never edit a migration that is already on a release branch.
- No new runtime dependency on tinyops (see `INTEGRATION_AND_REUSE_PLAN.md`).
- Do not send repository content other than this public repo to any AI service.

## Secrets the pipeline needs (GitHub Actions, never in the repo)
| Secret | Used by | Note |
| --- | --- | --- |
| `MISTRAL_API_KEY` | builder workflow | Mistral account of the product owner |
| `AGENT_APP_ID`, `AGENT_APP_PRIVATE_KEY` | builder and merge workflows | GitHub App with contents, pull-requests and issues write on this repo only; PRs by `GITHUB_TOKEN` would not trigger CI |
| none | image build | pushes to GHCR with `GITHUB_TOKEN` (`packages: write`) |

Cluster credentials never go into GitHub. Flux pulls.
