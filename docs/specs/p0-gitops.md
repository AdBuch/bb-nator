# p0-gitops: Flux GitOps for pilot and prod (draft)

| | |
| --- | --- |
| Feature | F28 |
| Release branch | — (work happens in the private repository `AdBuch/bb-nator-deploy`) |
| Depends on | p0-k8s-base |
| Human gate | yes (cluster access) |
| Status | **blocked**: q-cluster, q-db, q-ingress, q-secrets |

## Goal
A controller inside the cluster deploys BB-NATOR without any inbound access from GitHub: the `pilot` namespace follows the newest release image automatically, `prod` runs a pinned version that the product owner promotes. Decision and reasons in [ADR-0003](../architecture/ADR-0003-agent-pipeline-and-gitops.md).

## Planned layout of `AdBuch/bb-nator-deploy` (private)
```
clusters/<cluster-name>/
  flux-system/                      # created by `flux bootstrap github`
  bb-nator-source.yaml              # GitRepository → public AdBuch/bb-nator, ref: release branch, path deploy/k8s
  pilot.yaml  prod.yaml             # Flux Kustomizations, one per namespace
apps/bb-nator/
  pilot/  kustomization.yaml        # resources: remote base at a pinned ref, images: newTag set by automation
          ingress.yaml  networkpolicy-patch.yaml  secrets.sops.yaml
          image-automation.yaml     # ImageRepository, ImagePolicy, ImageUpdateAutomation
  prod/   kustomization.yaml        # images: newTag pinned, changed only by PR
          ingress.yaml  networkpolicy-patch.yaml  secrets.sops.yaml
.sops.yaml                          # age recipient of the cluster
```

## Behaviour
| Environment | Image policy | Who changes it |
| --- | --- | --- |
| pilot | `ImagePolicy` with `filterTags: ^release-0\.2-(?P<ts>[0-9]{14})-` and `numerical: asc` on `ts`; `ImageUpdateAutomation` commits the new tag to `apps/bb-nator/pilot` | Flux, automatically |
| prod | fixed semantic version tag (`1.0.0`) | product owner via PR in the deploy repo |

- Flux `Kustomization` for each environment with `prune: true`, `wait: true`, `timeout: 5m` and health checks on both Deployments. A failed rollout leaves the previous ReplicaSet running and shows `Ready=False`.
- Rollback: revert the tag commit in the deploy repo.
- Secrets: SOPS with age (default proposal of q-secrets); Flux decrypts with the age key stored once as a cluster secret.
- Notifications: Flux `Alert` to a channel of the product owner's choice (later).

## Open questions that block this spec
See `questions` in [roadmap.json](../roadmap.json): `q-cluster`, `q-db`, `q-ingress`, `q-secrets`, and `q-ldap` for egress rules.

## Acceptance criteria (to be confirmed when unblocked)
- **AC1** A merge into `release/0.2-learning-path` is running in `pilot` within 15 minutes without manual steps.
- **AC2** A broken image (failing readiness) does not replace the running pilot version; Flux reports the failure.
- **AC3** `prod` changes only through a reviewed commit in the deploy repo.
- **AC4** No credential for the cluster exists in GitHub Actions of the public repository.
- **AC5** Secrets in the deploy repo are encrypted; the plaintext never appears in Git history.

## Implementation notes
_Filled in when built._
