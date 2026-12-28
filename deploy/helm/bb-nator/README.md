# BB-NATOR Helm chart – Collab development deployment

One release per **dedicated namespace** (the existing nginx expects the
fixed Service DNS name `backend`). Do not install over an existing Kustomize
deployment without explicitly migrating resource ownership.

## Requirements

- Helm 3 and Kubernetes with enforced NetworkPolicies and operator access.
- Both images from the matching **immutable tag** in release CI; configure
  image repositories and imagePullSecrets if necessary.
- External, dedicated PostgreSQL database per environment. TLS with hostname
  verification. The DBA provisions bbnator_app as a non-owner LOGIN role
  without superuser, BYPASSRLS, CREATEROLE or CREATEDB, and a separate Flyway
  owner. V3 still attempts CREATE ROLE; restricted-owner initial migration
  remains a gate. Do not bypass it by granting superuser. Verify fresh
  migration, RLS, restart and backup/restore with DBA.
- Existing ConfigMap company-ca with ca.crt (single PEM CA); adapt truststore
  import for multiple independent CAs if needed. Verify DB and LDAP chains.
- Existing Secret bb-nator-secrets, created via approved Vault/secret
  process. Required keys DB_PASSWORD, SPRING_FLYWAY_USER, SPRING_FLYWAY_PASSWORD;
  pilot adds BBNATOR_BOOTSTRAP_ADMIN (approved stable LDAP subject).
  Optional bind keys LDAP_MANAGER_DN and LDAP_MANAGER_PASSWORD, both when
  service bind is needed. No credentials in values, Git or command history.
- CNI-specific DNS, DB and LDAP CIDRs and ingress-controller selectors must
  be checked. NetworkPolicies are always enabled.
- App resource requests: 300m CPU / 576Mi RAM, limits 1.25 CPU / 1152Mi RAM
  across backend and frontend; short-lived truststore init.

## Isolated preview

Create a dedicated namespace and the secret/CA using the approved platform
process. Place the following example in a private file outside the public
checkout; replace all placeholders and documentation addresses.

```yaml
image:
  tag: "<matching-immutable-tag-from-CI>"
database:
  host: db.example.invalid
  name: bbnator_preview
networkPolicy:
  dbCidrs: ["192.0.2.10/32"]
  dns:
    namespace: kube-system
    podLabels: {k8s-app: kube-dns}
```

Preview enables unauthenticated demo APIs: **fictional data only**, no
Ingress, no LDAP; database name must end in _preview. Never expose this
namespace via another route. Only authorized operators may port-forward.

```sh
CHART=deploy/helm/bb-nator
NS=bb-nator-preview
helm lint "$CHART" -f "$CHART/values-preview.yaml" -f /private/preview.private.yaml
helm template bb-nator "$CHART" -n "$NS" -f "$CHART/values-preview.yaml" -f /private/preview.private.yaml
helm upgrade --install bb-nator "$CHART" -n "$NS" \
  -f "$CHART/values-preview.yaml" -f /private/preview.private.yaml \
  --wait --timeout 5m
kubectl -n "$NS" rollout status deployment/backend
kubectl -n "$NS" rollout status deployment/frontend
kubectl -n "$NS" port-forward svc/frontend 8088:8080 --address 127.0.0.1
```

Open http://127.0.0.1:8088. Test mentor/learner task flow, reload persistence
and browser games. No real learner data, tickets or integration credentials.

## Authenticated dev pilot

Use a separate namespace/database (name ending in _pilot), `values-pilot.yaml` and a separate
private overlay. Example (replace all placeholders):

```yaml
image:
  tag: "<matching-immutable-tag-from-CI>"
database:
  host: db.example.invalid
  name: bbnator_pilot
ldap:
  url: ldaps://directory.example.invalid
  base: dc=example,dc=invalid
  subjectAttribute: uid # replace with approved stable identifier
ingress:
  enabled: true
  className: "<approved-class>"
  host: bb-nator-dev.example.invalid
  tlsSecret: "<existing-tls-secret>"
  tlsEnforcementReviewed: false
  annotations: {} # controller-specific redirect/deny-http and rate limits
networkPolicy:
  dbCidrs: ["192.0.2.10/32"]
  ldapCidrs: ["192.0.2.20/32"]
  ingressController:
    namespace: ingress-system
    podLabels: {app.kubernetes.io/name: ingress-controller}
```

Pilot requires LDAPS on port 636, HTTPS Ingress, TLS Secret, narrowly scoped
controller selectors and explicit tlsEnforcementReviewed=true only after
an operator verifies controller-specific HTTPS-only behavior and rate limits.
Ingress TLS alone does not guarantee HTTP is denied/redirected. Set
auth.trustedProxyHosts only after checking immediate frontend proxy identity;
default empty prevents trusting asserted client IP. Verify proxy, TLS,
cert-manager/platform certificate provisioning and CNI behavior. Backend
Service remains internal, never an Ingress target.

```sh
CHART=deploy/helm/bb-nator
helm upgrade --install bb-nator "$CHART" -n bb-nator-dev \
  -f "$CHART/values-pilot.yaml" -f /private/pilot.private.yaml \
  --wait --timeout 5m
```

Use approved dev directory accounts and fictional learning data only.
Follow [Collab dev pilot checklist](../../../docs/process/COLLAB_DEV_PILOT.md)
for roles, CSRF, tenant, disabled-account and proxy smoke tests.

## Updates / GitOps

Flux or Argo CD can consume the chart with private values and external
Secret/CA resources. No local updater; pin one matching reviewed image tag.
ConfigMap changes restart backend via checksum; after external Secret/CA
rotation deliberately restart backend using platform process. Helm rollback
does not reverse Flyway migrations: follow DBA-approved backup/restore.
Existing Kustomize files remain intact. Chart does not authorize production
or certify additional LDAP/education functionality.

CI renders locked/preview/pilot and rejected configurations using synthetic
fixtures. Actual Collab rollout, registry visibility, restricted external DB
migration and controller behavior remain acceptance gates.
