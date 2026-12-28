# Collab Workspace – first preview (v0.2)

This increment prepares an isolated, fictional-data preview of the current release: mentor and apprentice task screens, Daily Rebase and Daily Query. It does not provide authenticated learning-task CRUD. Do not enter real names, company tickets, code, evaluations or other personal data.

## Deployable topology
Two existing container images, one backend replica (Recreate, Flyway), one frontend replica and two ClusterIP services. PostgreSQL is external per the 2026-12-09 product decision. The service name backend matches nginx. No Ingress, no public exposure and no local updater on the cluster; use GitOps later. The default base disables demo and forces TLS for DB and secure session cookies; the preview overlay deliberately enables demo ONLY for a dedicated synthetic DB and a restricted namespace. Only trusted operators should have port-forward rights. NetworkPolicy requires a supporting CNI; do not deploy the preview on a cluster without it.

## Operator setup (private, never commit values here)
1. Obtain reviewed image tags or build backend and frontend with the existing Dockerfiles and push to an approved registry. Use the same immutable source SHA for both. The proposed release CI image job publishes after all existing tests and Kustomize rendering pass; image visibility/pull access must be verified. Use the matching immutable release tag shown in the workflow summary, not the moving release alias. Vulnerability scan and provenance remain required before a real-data pilot.
2. Copy the base and preview overlay into a private working checkout. Set the namespace (dedicated preview namespace), image names/tags with Kustomize, DB host/name and network policy DB CIDR; align the DNS selector with the cluster. Leave LDAP empty. Do not open any ingress for preview. Reserve a separate fictional-only DB; never reuse the pilot/production DB.
3. Ask the DB team to provision the database and roles: owner migration login and runtime login bbnator_app (NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE, not DB owner); TLS with a hostname-matching certificate; grant database CONNECT. Existing V3 attempts CREATE ROLE even if precreated, so the initial migration with a restricted owner must be verified by the DB team; do not solve this by granting superuser to the app. External DB preconditions and the full restricted-owner migration test remain p0-external-db work. No real data until that gate passes.
4. Create ConfigMap company-ca containing a CA certificate at key ca.crt (PEM). The init container imports it into a Java truststore; JDBC also verifies the server hostname. Multiple separate CA certificates require adapting the import step. Verify the cert chain. Create Secret bb-nator-secrets via approved Vault/Secret process; required keys DB_PASSWORD, SPRING_FLYWAY_USER, SPRING_FLYWAY_PASSWORD. Optional for the later authenticated setup: LDAP_MANAGER_DN, LDAP_MANAGER_PASSWORD and BBNATOR_BOOTSTRAP_ADMIN. Supply no LDAP values for preview. Do not put secrets in Git. APP_DB_PASSWORD is deliberately empty: DB team owns role credentials.
5. Render and inspect before applying in the dedicated namespace:

```sh
kubectl kustomize deploy/k8s/overlays/preview
kubectl -n <preview-namespace> apply -k deploy/k8s/overlays/preview
kubectl -n <preview-namespace> rollout status deployment/backend
kubectl -n <preview-namespace> rollout status deployment/frontend
kubectl -n <preview-namespace> port-forward svc/frontend 8088:8080 --address 127.0.0.1
```

Open http://127.0.0.1:8088. Check both role previews, create a fictional task, reload and confirm persistence, play a Git and SQL puzzle. Do not use the local updater. If the DB migration fails, inspect backend logs with the DB team; do not loosen TLS or network policies. Port-forward only with authorized cluster access.

## Pilot cut after preview
1. Validate external DB setup, secure image publication and Flux overlay with cert-manager and Vault/Secrets; review before ingress.
2. Angular session integration (CSRF + LDAP), stable directory ID, rate limiting, account activation, role/assignment enforcement; no demo endpoints in authenticated view.
3. Versioned learning goals (BiVo import with provenance, company/semester goals), tasks with deliverables and planned effort (not actual time tracking), learner/mentor scoped dashboards; verify competence separately from task completion.
4. Optional Jira issue link first, then scoped read-only status sync; no Jira write until separately approved. Games remain browser-local with fictional data.
5. Defer BCS/attendance, reflection tracking and full reporting. No real data until authorization, auditing and privacy gates pass.

This is a deployment foundation, not a verified cluster rollout. The base has no ingress and uses placeholder DB endpoints and CIDRs intentionally. It is designed for the current release branch, not the older main.

## Helm alternative

The [BB-NATOR Helm chart](../helm/bb-nator/README.md) offers equivalent isolated preview and an explicit authenticated dev-pilot configuration. Do not install Helm and apply Kustomize in the same namespace. Actual rollout and operator security gates remain open.
