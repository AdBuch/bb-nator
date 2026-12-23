# p0-images: Build and publish container images to GHCR

| | |
| --- | --- |
| Feature | F28 |
| Release branch | release/0.2-learning-path |
| Depends on | — |
| Human gate | **yes** (`.github/workflows/**`) |

## Goal
Every tested commit on a release branch or `main` produces two images in GitHub Container Registry that the cluster can pull. Flux needs sortable tags to pick the newest one.

## Current state
- `backend/Dockerfile` (Maven build, Temurin 21 JRE Alpine, non-root user `app`) and `frontend/Dockerfile` (Node build, `nginx-unprivileged`, port 8080) exist and are used by `compose.yaml` and the CI smoke job.
- `frontend/nginx.conf` proxies `/api/` to `http://backend:8080`. In Kubernetes the backend Service must therefore be named `backend` (see p0-k8s-base).
- No images are published.

## Scope
1. New job `images` in `.github/workflows/ci.yml`:
   - `needs: [backend, frontend, smoke]`, runs only for `push` events on `main`, `release/**` and tags `v*`.
   - `permissions: contents: read, packages: write, id-token: write, attestations: write`.
   - Builds `backend` and `frontend` with `docker/build-push-action` (pinned SHA), `linux/amd64`, BuildKit cache via GitHub Actions cache.
   - Image names: `ghcr.io/<owner-lowercase>/bb-nator-backend`, `ghcr.io/<owner-lowercase>/bb-nator-frontend`.
2. Tags (same for both images):
   | Ref | Tags |
   | --- | --- |
   | `release/0.2-learning-path` | `release-0.2-<YYYYMMDDHHMMSS>-<sha7>`, `release-0.2` |
   | `main` | `main-<YYYYMMDDHHMMSS>-<sha7>`, `main` |
   | tag `v1.2.3` | `1.2.3` |
   The timestamp is the commit time in UTC, so Flux can order tags numerically. The version part (`0.2`) is taken from the branch name `release/<version>-...`.
3. OCI labels: `org.opencontainers.image.source`, `.revision` (full SHA), `.version` (tag), `.created`.
4. Build provenance attestation (`actions/attest-build-provenance`) for both images.
5. Vulnerability scan with Trivy (pinned) on the pushed images; fail the job on **fixable CRITICAL** findings; upload the SARIF to code scanning.
6. Backend: expose the build version. `GET /api/v1/system/status` returns `version` from the image (build arg `APP_VERSION` → environment variable → `ServiceStatus.version`). Default stays as today when not set.
7. `docs/process/LOCAL_DEVELOPMENT.md`: short section "Images" with names and tag scheme.

## Non-goals
- No multi-arch images (only if q-cluster answers ARM).
- No image signing with keys (provenance attestation is enough for the pilot).
- No deployment; Flux picks images up in p0-gitops.

## Security and privacy rules
- Images contain no secrets, no `.env`, no test data with personal information. Add `.dockerignore` entries if needed.
- Images stay public (the repository is public); nothing internal may be baked in.
- `GITHUB_TOKEN` only; no personal tokens.

## Acceptance criteria
- **AC1** A push to `release/0.2-learning-path` publishes both images with the two release tags after the smoke test passed; a PR build publishes nothing.
- **AC2** Tag format matches `^release-0\.2-[0-9]{14}-[0-9a-f]{7}$` and sorts by commit time.
- **AC3** `GET /api/v1/system/status` reports the tag the image was built with (unit test for the property binding; manual check on a pushed image).
- **AC4** The job fails when Trivy finds a fixable CRITICAL vulnerability (demonstrated once in the PR description by pointing at the Trivy step config; no deliberate vulnerable commit).
- **AC5** Images run as non-root (backend user `app`, frontend UID 101), unchanged from today.

## Verification
- `cd backend && mvn -B verify`
- Workflow lint with `actionlint` if available.
- After merge (manual, product owner): `docker pull ghcr.io/<owner>/bb-nator-backend:release-0.2` works without login.

## Implementation notes
_Filled in by the builder._
