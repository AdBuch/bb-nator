# ADR-0003: Agent pipeline and GitOps deployment

**Status:** proposed 2026-12-09, awaiting product-owner approval. Supersedes the "human-approved merge" rule of `STEPS.md` **for feature PRs into a release branch only**.

## Context
BB-NATOR has to reach a usable pilot soon. Specifications exist, but implementation has stalled since 2026-11-23. The product owner wants a division of labour between three AI agents and an automatic deployment to a Kubernetes cluster:

- **Claude** writes the roadmap and the implementation specifications.
- **Mistral** (Mistral Vibe with Devstral) implements one specification at a time, taking it from the GitHub repository.
- **Codex** reviews every pull request.
- A deployment mechanism rolls every merged change out to the cluster.

The question was whether the application can deploy itself or whether a small manager pod is needed.

## Decision

### 1. One source of truth in Git
- `docs/roadmap.json` is the machine-readable order of work. `docs/ROADMAP.md` is the human view of the same list.
- Each buildable item has exactly one specification in `docs/specs/<id>.md`.
- An item is buildable only with status `ready`. Claude sets `ready` after the spec is complete and has no open question. Mistral never edits specs, only the `status` of its own item (`ready` → `building` → `review`).

### 2. Build, review, merge
1. Mistral picks the first `ready` item whose `depends` are all `done`, branches from the release branch named in the item, implements, tests and opens a PR.
2. Codex reviews every head commit of the PR.
3. Mistral fixes findings, at most **three review rounds**.
4. A feature PR into a `release/*` branch **merges automatically** when: the Codex review on the current head has no open findings, all CI checks are green, and the PR does not touch any path listed under "human gate" below.
5. A release PR from `release/*` into `main` and every production rollout stay **human-approved**.

Human gate paths (auto-merge refused, PR waits for the product owner):
`docs/architecture/**`, `docs/requirements/PRIVACY.md`, `AGENTS.md`, `STEPS.md`, `docs/process/PIPELINE.md`, `.github/workflows/**`, `backend/src/main/resources/db/migration/**` touching existing tables' RLS policies, `backend/src/main/java/ch/bbnator/config/Security*.java`.

### 3. Deployment: pull-based GitOps, not self-deployment
A **Flux** controller in the cluster (the "small manager pod") deploys BB-NATOR. The application does not deploy itself.

Reasons against self-deployment by the app:
- The app would need write access to the Kubernetes API (patch its own Deployment) while it holds apprentice data. A bug or compromise in the app would then also control the cluster.
- A new version that does not start cannot roll itself back. Something outside the app has to notice and revert.
- The existing F27 updater is built for a single Docker Compose host and needs shell access to Git and Docker; it is the wrong tool inside a cluster.

Reasons for Flux:
- **Pull, not push.** The cluster is not reachable from the internet. GitHub cannot push into it, but Flux inside the cluster can pull from GitHub and GHCR. No inbound firewall rule and no cluster credentials in GitHub.
- **Rollback is a Git revert.** The deployed state always equals a commit.
- **Image automation is built in.** Flux watches the registry for new image tags and updates the manifests itself.
- Small footprint (a few controllers, no UI). Argo CD is an acceptable alternative if a web UI is wanted; the rest of this ADR stays the same.

### 4. Environments
| Environment | Follows | Data | Who triggers |
| --- | --- | --- | --- |
| `pilot` | newest image built from the active `release/*` branch | synthetic, or real only after the privacy gate in RELEASES.md | automatic (Flux image automation) |
| `prod` | a pinned version tag built from `main` | real | product owner merges the release PR and the tag bump |

### 5. Where cluster configuration lives
The public `bb-nator` repository contains only environment-neutral Kustomize bases (`deploy/k8s/base`), example overlays and Flux templates without real hostnames. Real overlays, hostnames and Flux objects live in a **private** repository (proposed name `AdBuch/bb-nator-deploy`). Secrets are **never in Git, not even encrypted**: they come from the company Vault through External Secrets Operator, or are created once by hand as Kubernetes Secret (decision 2026-12-09).

### 6. Database and migrations
PostgreSQL runs on a company server operated by the DB team (decision 2026-12-09), not in the cluster. The DB team creates the roles once (`docs/process/DATABASE_SETUP.md`), runs backups with point-in-time recovery and confirms a fresh backup before every `prod` promotion. Connections use TLS with certificate verification.

Flyway runs at backend start. Because a rollback only swaps the image, every migration must be **expand/contract**: a new version may add columns and tables, but may remove or rename only in a later release, after no deployed version needs them.

## Consequences
- The bottleneck moves from coding to specification. Claude keeps at least two `ready` specs ahead of Mistral.
- The product owner decides only at three points: answering open questions in `roadmap.json`, approving human-gate PRs, and promoting a release to `prod`.
- Mistral needs a Mistral API key and a GitHub App or fine-grained token in GitHub Actions secrets. PRs opened with the default `GITHUB_TOKEN` do not trigger CI, so a separate identity is required.
- Codex automatic reviews must be enabled for the repository.

## Decisions recorded 2026-12-09 (product owner)
- Cluster: plain Kubernetes.
- Database: company PostgreSQL server.
- TLS: cert-manager in the cluster.
- Secrets: Kubernetes Secrets or the company Vault.

## Open questions
Tracked as `questions` in `docs/roadmap.json` (LDAP reachability, where Mistral runs, External Secrets Operator).
