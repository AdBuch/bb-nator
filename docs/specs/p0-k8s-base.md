# p0-k8s-base: Kubernetes base manifests (Kustomize)

| | |
| --- | --- |
| Feature | F28 |
| Release branch | release/0.2-learning-path |
| Depends on | p0-images, p0-external-db |
| Human gate | no |

## Goal
An environment-neutral Kustomize base that runs BB-NATOR in any namespace. Real hostnames, certificates, database endpoints and secrets are added later by overlays in the private deploy repository (p0-gitops).

## Current state
- `compose.yaml` shows all runtime settings: database owner credentials for Flyway, `bbnator_app` runtime role, LDAP variables, `SESSION_COOKIE_SECURE`, `BBNATOR_TENANT_ID`, `BBNATOR_BOOTSTRAP_ADMIN`.
- Health: `GET /actuator/health` on backend port 8080; frontend serves `/index.html` on 8080.
- The frontend's nginx expects the backend Service under the name `backend`.

## Scope
Directory `deploy/k8s/`:
```
deploy/k8s/
  base/
    kustomization.yaml
    backend-deployment.yaml   backend-service.yaml
    frontend-deployment.yaml  frontend-service.yaml
    configmap.yaml            networkpolicy.yaml
    serviceaccount.yaml       pdb.yaml
  overlays/example/
    kustomization.yaml        ingress.yaml   secret.example.yaml   README.md
  README.md
```
1. **Backend Deployment** `backend`: 1 replica, image `ghcr.io/adbuch/bb-nator-backend` (tag set by overlay), port 8080, env from ConfigMap `bb-nator-config` and Secret `bb-nator-secrets`.
   - `startupProbe` on `/actuator/health` (up to 3 minutes, Flyway runs at start), `readinessProbe` and `livenessProbe` on the same path with sensible periods.
   - Resources: requests 250m CPU / 512Mi, limit 1Gi memory; `JAVA_TOOL_OPTIONS=-XX:MaxRAMPercentage=75`.
   - `securityContext`: `runAsNonRoot: true`, `readOnlyRootFilesystem: true` with an `emptyDir` on `/tmp`, `allowPrivilegeEscalation: false`, `capabilities.drop: [ALL]`, `seccompProfile: RuntimeDefault`.
   - `automountServiceAccountToken: false` on a dedicated ServiceAccount. The app gets **no** Kubernetes API access.
   - `strategy: Recreate` for the pilot (one replica, avoids two Flyway runs at once).
2. **Frontend Deployment** `frontend`: 2 replicas, port 8080, same security context (nginx needs writable `/tmp` and `/var/cache/nginx` as `emptyDir`), probes on `/index.html`.
3. **Services** `backend` and `frontend`, ClusterIP, port 8080.
4. **ConfigMap** `bb-nator-config`: non-secret settings with safe defaults: `SPRING_PROFILES_ACTIVE=""` (never `demo`), `SESSION_COOKIE_SECURE=true`, `BBNATOR_TENANT_ID`, `LDAP_URL`, `LDAP_BASE`, `LDAP_USER_SEARCH_BASE`, `LDAP_USER_SEARCH_FILTER`, `LDAP_SUBJECT_ATTRIBUTE`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER=bbnator_app`, `DB_SSL_MODE=verify-full`, `DB_SSL_ROOT_CERT=/etc/bb-nator/ca/ca.crt`. The database runs on an external company server (decision 2026-12-09, see p0-external-db).
   - **Company CA:** optional ConfigMap `company-ca` (key `ca.crt`) mounted read-only at `/etc/bb-nator/ca/`. An init container builds a Java trust store from it into an `emptyDir` so LDAPS also trusts the company CA (`JAVA_TOOL_OPTIONS` adds `-Djavax.net.ssl.trustStore=...`). Without the ConfigMap the default trust store is used.
5. **Secret contract** `bb-nator-secrets` (not created by the base; comes from Vault via External Secrets Operator or is created by hand, see p0-gitops): keys `DB_PASSWORD` (password of `bbnator_app`), `SPRING_FLYWAY_USER` (`bbnator_owner`), `SPRING_FLYWAY_PASSWORD`, `LDAP_MANAGER_DN`, `LDAP_MANAGER_PASSWORD`, `BBNATOR_BOOTSTRAP_ADMIN`. `APP_DB_PASSWORD` is **not** set in the cluster: the DB team owns the app role's password. `overlays/example/secret.example.yaml` lists the keys with placeholder values and a warning never to commit real values.
6. **NetworkPolicy**: default deny ingress for the namespace's app pods; frontend accepts traffic from the ingress controller namespace (label selector set by the overlay, documented); backend accepts only from frontend. Egress of backend: DNS, TCP 5432 and 636 only; the overlay restricts them to the DB server and LDAP addresses.
7. **PodDisruptionBudget** for frontend (`minAvailable: 1`).
8. **Example overlay**: namespace `bb-nator-example`, image tags `release-0.2`, an Ingress for host `bb-nator.example.invalid` with TLS secret name `bb-nator-tls`, and a README that explains each value an operator must change.
9. **Guard against demo in the cluster**: the backend refuses to start with profile `demo` when the environment variable `KUBERNETES_SERVICE_HOST` is present, unless `BBNATOR_DEMO_ACKNOWLEDGED=true` **and** `BBNATOR_DEMO_IN_CLUSTER=true` are both set. Extend `DemoSafetyGuard` and its test.
10. CI: a job `k8s` that runs `kubectl kustomize deploy/k8s/overlays/example` and validates the output with `kubeconform -strict` (pinned versions).

## Non-goals
- No PostgreSQL manifests: the database is external (decision 2026-12-09). The base only consumes `DB_HOST` etc.
- No Flux objects, no real overlays, no cert-manager resources.
- No Helm chart.

## Security and privacy rules
- No real hostnames, IP ranges, LDAP DNs or company names anywhere in `deploy/`. Use `example.invalid`.
- No secret values in the repository, not even base64 placeholders that look real.
- The app pod must not be able to talk to the Kubernetes API (no token mounted).

## Acceptance criteria
- **AC1** `kubectl kustomize deploy/k8s/overlays/example` renders without error and passes `kubeconform -strict` in CI.
- **AC2** Rendered backend and frontend pods have `runAsNonRoot`, read-only root filesystem, dropped capabilities, `RuntimeDefault` seccomp and no service account token.
- **AC3** The rendered ConfigMap never sets the `demo` profile and sets `SESSION_COOKIE_SECURE=true`.
- **AC4** `DemoSafetyGuard` blocks `demo` inside a cluster without the explicit in-cluster flag (unit test).
- **AC5** The overlay README lists every value and secret an operator must provide, with no real values.

## Verification
- `cd backend && mvn -B verify`
- `kubectl kustomize deploy/k8s/overlays/example | kubeconform -strict -summary -` (or state that the tools were not available in the sandbox; CI runs them).

## Implementation notes
_Filled in by the builder._
