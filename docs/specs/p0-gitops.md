# p0-gitops: Flux GitOps for pilot and prod

| | |
| --- | --- |
| Feature | F28 |
| Release branch | release/0.2-learning-path (templates and runbook only) |
| Depends on | p0-k8s-base, p0-external-db |
| Human gate | no for the templates; the cluster bootstrap itself is a human step (runbook) |
| Decisions | 2026-12-09: plain Kubernetes; PostgreSQL on a company server; TLS by cert-manager; secrets in Kubernetes Secrets or Vault. |

## Goal
A controller inside the cluster deploys BB-NATOR without any inbound access from GitHub: the `pilot` namespace follows the newest release image automatically, `prod` runs a pinned version the product owner promotes. Reasons in [ADR-0003](../architecture/ADR-0003-agent-pipeline-and-gitops.md).

The builder produces **templates and a runbook** in this public repository. The operator copies them into the private repository `AdBuch/bb-nator-deploy`, fills in real values and bootstraps Flux once.

## Current state
- p0-k8s-base: `deploy/k8s/base` and `overlays/example`.
- p0-images: tags `release-0.2-<YYYYMMDDHHMMSS>-<sha7>` and semantic versions from `main`.
- p0-external-db: TLS settings and the DB runbook.

## Scope
1. `deploy/flux-template/` (copied into the private repo, placeholders only, `example.invalid` hosts):
   ```
   clusters/CLUSTER_NAME/
     bb-nator-source.yaml     # GitRepository on the public repo, path deploy/k8s, ref = release branch; second one for main
     pilot.yaml  prod.yaml    # Flux Kustomizations: prune, wait, timeout 5m, healthChecks on both Deployments
   apps/bb-nator/
     pilot/ kustomization.yaml ingress.yaml networkpolicy-egress.yaml external-secret.yaml image-automation.yaml
     prod/  kustomization.yaml ingress.yaml networkpolicy-egress.yaml external-secret.yaml
   ```
2. **Images**
   - pilot: `ImageRepository` for both images, `ImagePolicy` with `filterTags.pattern: '^release-0\.2-(?P<ts>[0-9]{14})-[0-9a-f]{7}$'`, `extract: '$ts'`, `numerical.order: asc`; `ImageUpdateAutomation` commits the tag into `apps/bb-nator/pilot/kustomization.yaml` (Flux image setter markers).
   - prod: tags pinned in `kustomization.yaml`, changed only by a reviewed commit in the private repo.
3. **TLS**: Ingress with annotation `cert-manager.io/cluster-issuer: CLUSTER_ISSUER`, `ingressClassName: INGRESS_CLASS`, TLS secret `bb-nator-tls`. Only HTTPS; HTTP redirects.
4. **Secrets**, two supported ways, the overlay picks one:
   - **Vault (preferred):** `ExternalSecret` (External Secrets Operator) reading from `VAULT_PATH` into Secret `bb-nator-secrets` with the keys of the p0-k8s-base contract; refresh every hour.
   - **Plain Kubernetes Secret:** created once by the operator with `kubectl create secret generic bb-nator-secrets --from-env-file=...` from a local file that is deleted afterwards; **not** stored in Git, not even encrypted. The overlay then omits `external-secret.yaml`.
   - The company CA bundle for LDAPS and PostgreSQL TLS: ConfigMap `company-ca` mounted at `/etc/bb-nator/ca/ca.crt`; `DB_SSL_ROOT_CERT` and the JVM trust store point to it (p0-k8s-base provides the mount and a Java trust-store init step).
5. **Egress NetworkPolicy** patch: backend may reach `DB_HOST:5432`, `LDAP_HOST:636` and DNS only; values as CIDR placeholders.
6. **Runbook** `docs/process/DEPLOYMENT.md`:
   - Prerequisites the operator confirms: Flux CLI version, cluster admin for the bootstrap only, cert-manager `ClusterIssuer` name, ingress class, External Secrets Operator installed (if Vault is used) and its `SecretStore`/`ClusterSecretStore` name, network path from the cluster to the DB server and LDAP.
   - Steps: create private repo → `flux bootstrap github --owner=AdBuch --repository=bb-nator-deploy --private --path=clusters/<name>` → copy templates → replace placeholders (table of every placeholder) → DB team runs `DATABASE_SETUP.md` → create or sync secrets → commit → watch `flux get kustomizations`.
   - Promote to prod: PR in the private repo that sets the semantic version tag; DB team confirms a fresh backup first.
   - Rollback: revert the tag commit; Flux applies the previous version. Migrations are expand/contract, so the previous image works with the newer schema.
   - Troubleshooting: image not updated (check `flux get images all`), rollout stuck (readiness), TLS pending (cert-manager `Certificate` status), DB TLS errors (CA mount).
7. CI: render `deploy/flux-template/apps/bb-nator/pilot` with `kubectl kustomize` (using the local base via a path replacement in a test copy) and validate with `kubeconform`, Flux CRDs included via the Flux JSON schemas.

## Non-goals
- No cluster access from GitHub, no bootstrap from CI.
- No SOPS (decision 2026-12-09: Vault or plain Secrets).
- No in-cluster database, no backup CronJob (DB team owns backups).

## Acceptance criteria
- **AC1** Templates render and validate in CI with placeholder values.
- **AC2** The pilot ImagePolicy selects the newest of three sample tags in a unit-style check (run `flux` CLI if available, otherwise a small regex/ordering test mirroring the policy).
- **AC3** No file in `deploy/` contains a real hostname, IP range, Vault path or company name (CI grep for anything that is not `example.invalid`, documentation IP ranges or `PLACEHOLDER`).
- **AC4** `DEPLOYMENT.md` lists every placeholder with where its value comes from, and both secret options.
- **AC5** Manual, by the operator after the bootstrap: a merge into the release branch is running in `pilot` within 15 minutes without manual steps; a failing image does not replace the running version.

## Verification
- `kubectl kustomize ... | kubeconform -strict -summary -schema-location default -schema-location '<flux schemas>' -` (or state if not available; CI runs it).

## Implementation notes
_Filled in by the builder._
