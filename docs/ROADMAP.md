# BB-NATOR Roadmap

**Updated:** 2026-12-09. The machine-readable source is [`roadmap.json`](roadmap.json); this page shows the same list for people. Release gates stay in [RELEASES.md](requirements/RELEASES.md). How the list is built and worked off: [PIPELINE.md](process/PIPELINE.md) and [ADR-0003](architecture/ADR-0003-agent-pipeline-and-gitops.md).

## Where we are

| Area | State |
| --- | --- |
| v0.1 Foundation | done, in `main` |
| v0.2a Demo ([F27](features/F27-demo-updater.md)) | done in `release/0.2-learning-path` (PR #6) |
| Tenant schema and RLS ([F02](features/F02-mandantenfaehigkeit.md)) | foundation done (PR #8) |
| LDAP sign-in API ([F01](features/F01-identitaet-anmeldung.md)) | done (PR #10); login page and user admin open |
| Everything else | specified or idea, not built |

## Go-live: the pilot cut

The original v0.2 scope (F01–F03, F05–F12) is too large to go live soon. The **pilot** is the smallest version that is useful every day and safe for real apprentice data:

> Sign in → Berufsbildung activates people and assigns mentors → mentor writes a task linked to goals and assigns it → apprentice submits evidence → mentor verifies or asks for rework, with a reason → both see where things stand.

It runs on the company Kubernetes cluster against the company PostgreSQL server, deployed automatically by Flux (phase P0), and passes the pilot gate (automated tests plus the human checklist in `PILOT_GATE.md`, created by p1-pilot-gate). Everything after P1 follows as before, release by release.

**Deliberately not in the pilot:** official BiVo catalogue (blocked on source and rights), seven perspectives, eight-semester plan, competency levels 0–4 (rubric not decided), templates, journal, focus timer, Jira/GitLab/BCS, uploads.

## Status legend
`ready` = spec complete, builder may start · `needs-spec` = Claude writes the spec next · `blocked` = waiting for a decision (see questions) · `building` / `review` / `done`. Items marked **(human)** are steps for people; the builder skips them.

## P0 delivery

| Item | Title | Feature | Depends on | Status | Spec |
| --- | --- | --- | --- | --- | --- |
| `p0-agent-workflows` | Builder and merge workflows for the agent pipeline | — | — | ready | [spec](specs/p0-agent-workflows.md) |
| `p0-images` | Build and publish container images to GHCR | [F28](features/F28-betrieb.md) | — | ready | [spec](specs/p0-images.md) |
| `p0-external-db` | Run against the company PostgreSQL server | [F28](features/F28-betrieb.md) | — | ready | [spec](specs/p0-external-db.md) |
| `p0-k8s-base` | Kubernetes base manifests (Kustomize) | [F28](features/F28-betrieb.md) | `p0-images`, `p0-external-db` | ready | [spec](specs/p0-k8s-base.md) |
| `p0-gitops` | Flux GitOps for pilot and prod | [F28](features/F28-betrieb.md) | `p0-k8s-base`, `p0-external-db` | ready | [spec](specs/p0-gitops.md) |
| `p0-backup` | Database backup and restore confirmed by the DB team **(human)** | [F28](features/F28-betrieb.md) | `p0-external-db` | ready | DATABASE_SETUP.md (not written yet) |
| `p0-cluster-bootstrap` | Bootstrap Flux and the private deploy repo **(human)** | [F28](features/F28-betrieb.md) | `p0-gitops` | ready | DEPLOYMENT.md (not written yet) |

## P1 pilot

| Item | Title | Feature | Depends on | Status | Spec |
| --- | --- | --- | --- | --- | --- |
| `p1-account-status` | Account status PENDING / ACTIVE / DISABLED | [F01](features/F01-identitaet-anmeldung.md) | — | ready | [spec](specs/p1-account-status.md) |
| `p1-login-ui` | Login, app shell and role-based start page | [F01](features/F01-identitaet-anmeldung.md) | `p1-account-status` | ready | [spec](specs/p1-login-ui.md) |
| `p1-audit-log` | Audit trail and protection-class annotation | [F03](features/F03-datenschutz-mechanismus.md) | `p1-account-status` | ready | [spec](specs/p1-audit-log.md) |
| `p1-user-admin` | User administration and mentor assignment | [F01](features/F01-identitaet-anmeldung.md) | `p1-account-status`, `p1-audit-log`, `p1-login-ui` | ready | [spec](specs/p1-user-admin.md) |
| `p1-goals` | Local learning goals (company and mentor) | [F07](features/F07-sieben-perspektiven.md) | `p1-user-admin` | ready | [spec](specs/p1-goals.md) |
| `p1-tasks` | Learning tasks: create, assign, track | [F10](features/F10-aufgaben-assistent.md) | `p1-goals` | ready | [spec](specs/p1-tasks.md) |
| `p1-evidence` | Evidence submission and mentor decision | [F11](features/F11-nachweise-bewertung.md) | `p1-tasks` | ready | [spec](specs/p1-evidence.md) |
| `p1-home-views` | Mentor cockpit and apprentice start page | [F09](features/F09-mentor-cockpit.md), [F13](features/F13-lernenden-dashboard.md) | `p1-evidence` | ready | [spec](specs/p1-home-views.md) |
| `p1-pilot-gate` | Pilot end-to-end and negative tests | [F02](features/F02-mandantenfaehigkeit.md) | `p1-home-views` | ready | [spec](specs/p1-pilot-gate.md) |

## P2 v0.2 complete

| Item | Title | Feature | Depends on | Status | Spec |
| --- | --- | --- | --- | --- | --- |
| `f01-ldap-import` | LDAP search and selective import for admins | [F01](features/F01-identitaet-anmeldung.md) | `p1-user-admin` | needs-spec | — |
| `f06-bivo-import` | Versioned official BiVo 2021 catalogue import | [F06](features/F06-bivo-import.md) | `p1-goals` | blocked (F06-A to F06-E open: source file, version, reuse rights, approver) | [F06-bivo-import.md](features/F06-bivo-import.md) |
| `f07-perspectives` | Seven perspectives and goal relationships | [F07](features/F07-sieben-perspektiven.md) | `p1-goals` | needs-spec | — |
| `f08-learning-plan` | Individual learning plan with eight semesters | [F08](features/F08-lernplan.md) | `f07-perspectives` | needs-spec | — |
| `f11-levels` | Competency levels 0-4 with revisions | [F11](features/F11-nachweise-bewertung.md) | `p1-evidence` | blocked (F11-A/B: rubric and who may assess) | [F11-nachweise-bewertung.md](features/F11-nachweise-bewertung.md) |
| `f12-learner-profile` | Learner development profile (mentor view) | [F12](features/F12-lernendenprofil.md) | `f08-learning-plan`, `f11-levels` | needs-spec | — |
| `f29-templates` | Task template library, start set T01-T05 | [F29](features/F29-aufgabenbibliothek-lernprojekte.md) | `p1-tasks` | needs-spec | — |
| `f03-visibility` | Visibility levels PRIVATE / SHARED / FORMAL and access log for C/D | [F03](features/F03-datenschutz-mechanismus.md) | `p1-audit-log` | needs-spec | — |
| `f05-retention-basics` | Retention periods per class and deletion job | [F05](features/F05-aufbewahrung-auskunft.md) | `f03-visibility` | blocked (Retention periods per protection class not decided) | [F05-aufbewahrung-auskunft.md](features/F05-aufbewahrung-auskunft.md) |

## P3 daily companion

| Item | Title | Feature | Depends on | Status | Spec |
| --- | --- | --- | --- | --- | --- |
| `f04-consents` | Consent register | [F04](features/F04-einwilligungen.md) | `f03-visibility` | needs-spec | — |
| `f13-learner-dashboard` | Learner dashboard and daily reflection | [F13](features/F13-lernenden-dashboard.md) | `p1-home-views` | needs-spec | — |
| `f14-journal` | Learning journal | [F14](features/F14-lernjournal.md) | `f04-consents` | needs-spec | — |
| `f15-focus` | Voluntary focus timer and learning time | [F15](features/F15-fokus-lernzeit.md) | `f04-consents` | needs-spec | — |

## P4 connected learning

| Item | Title | Feature | Depends on | Status | Spec |
| --- | --- | --- | --- | --- | --- |
| `f28-conntest` | Admin connection test (LDAP, Jira, GitLab, BCS Agent) | [F28](features/F28-betrieb.md) | `p1-user-admin` | needs-spec | — |
| `f16-jira` | Direct Jira EDU adapter: link and create with confirmation | [F16](features/F16-jira-integration.md) | `p1-tasks`, `f28-conntest` | needs-spec | — |
| `f17-gitlab` | GitLab MR, review and pipeline evidence | [F17](features/F17-gitlab-nachweise.md) | `p1-evidence`, `f28-conntest` | needs-spec | — |
| `f18-bcs-readonly` | BCS Agent read-only time context (mock first) | [F18](features/F18-zeiterfassung.md) | `f28-conntest` | blocked (BCS Agent (AdBuch/Bcs-mcp-wrapper) not audited; multi-user API and access policy open) | [F18-zeiterfassung.md](features/F18-zeiterfassung.md) |
| `f19-school-uek` | School and üK information (manual import) | [F19](features/F19-schule-uek.md) | `f07-perspectives` | needs-spec | — |
| `f30-calendar` | Training calendar and capacity view | [F30](features/F30-ausbildungskalender-kapazitaet.md) | `f19-school-uek` | needs-spec | — |

## P5 gamification

| Item | Title | Feature | Depends on | Status | Spec |
| --- | --- | --- | --- | --- | --- |
| `f20-gamification` | Skill tree, XP and badges without rankings | [F20](features/F20-gamification.md) | `f04-consents` | needs-spec | — |
| `f21-knowledge-checks` | Knowledge checks and question bank | [F21](features/F21-wissenschecks.md) | `f07-perspectives` | needs-spec | — |

## P6 mentoring

| Item | Title | Feature | Depends on | Status | Spec |
| --- | --- | --- | --- | --- | --- |
| `f22-checkins` | Check-ins and mentor feedback | [F22](features/F22-checkins-feedback.md) | `f12-learner-profile` | needs-spec | — |
| `f23-reports-documents` | Semester report drafts and encrypted documents | [F23](features/F23-bildungsbericht-dokumente.md) | `f22-checkins`, `f03-visibility` | needs-spec | — |

## P7 smart learning

| Item | Title | Feature | Depends on | Status | Spec |
| --- | --- | --- | --- | --- | --- |
| `f24-hints-ai` | Graded hints and optional AI suggestions | [F24](features/F24-hinweise-ki.md) | `f29-templates`, `f04-consents` | needs-spec | — |
| `f31-agent-lab` | AI agent and MCP learning lab | [F31](features/F31-agenten-labor.md) | `f24-hints-ai` | needs-spec | — |

## P8 QV readiness

| Item | Title | Feature | Depends on | Status | Spec |
| --- | --- | --- | --- | --- | --- |
| `f25-qv` | QV and IPA preparation | [F25](features/F25-qv-vorbereitung.md) | `f11-levels`, `f12-learner-profile` | needs-spec | — |

## P9 platform

| Item | Title | Feature | Depends on | Status | Spec |
| --- | --- | --- | --- | --- | --- |
| `f26-dashboard` | Development dashboard and reports | [F26](features/F26-entwicklungs-dashboard.md) | `f12-learner-profile` | needs-spec | — |
| `f05-export-deletion` | Self-service export and verified deletion | [F05](features/F05-aufbewahrung-auskunft.md) | `f05-retention-basics` | needs-spec | — |
| `f28-operations` | Monitoring, restore drills, accessibility audit | [F28](features/F28-betrieb.md) | `p0-backup` | needs-spec | — |

## later

| Item | Title | Feature | Depends on | Status | Spec |
| --- | --- | --- | --- | --- | --- |
| `f02-cloud-tenancy` | Tenant from login for cloud operation | [F02](features/F02-mandantenfaehigkeit.md) | `f05-export-deletion` | needs-spec | — |

## Open questions for the product owner

| Id | Question | Blocks |
| --- | --- | --- |
| `q-ldap` | Is the company LDAP (LDAPS) reachable from the cluster, and which attribute is the stable, never-reused user ID? Options: Yes; objectGUID / entryUUID / Yes; uid / sAMAccountName / Not yet reachable | `p0-gitops`, `p1-account-status` |
| `q-mistral-runner` | Where should Mistral run its build jobs? Options: GitHub Actions (cloud) / Vibe Code Web on the GitHub repo / In the cluster as a CronJob | `p0-agent-workflows` |
| `q-pilot-data` | Does the pilot start with synthetic data or with real apprentices? Options: Synthetic first, real after privacy review / Real apprentices from day one (privacy review done before) | `p1-pilot-gate` |
| `q-activation-role` | Who may activate accounts and assign roles in the pilot? Options: BB_LEAD only (ADMIN technical only) / BB_LEAD and ADMIN | `p1-user-admin` |
| `q-eso` | Is the External Secrets Operator installed in the cluster and connected to Vault (which SecretStore name)? Options: Yes (name the SecretStore) / No, but it may be installed / No: create plain Kubernetes Secrets by hand | `p0-gitops`, `p0-cluster-bootstrap` |
| `q-ingress-values` | Which ingress class and which cert-manager ClusterIssuer should BB-NATOR use, and under which hostname? Options: (free text, filled in the private repo only) | `p0-cluster-bootstrap` |

## Answered

| Id | Question | Answer | Date |
| --- | --- | --- | --- |
| `q-cluster` | Which Kubernetes cluster will run BB-NATOR, and may Flux be installed there? | Plain Kubernetes. Flux is assumed to be allowed; confirm at bootstrap. | 2026-12-09 |
| `q-db` | Where does PostgreSQL run? | Existing company PostgreSQL server. | 2026-12-09 |
| `q-ingress` | How is the app reached and secured? | cert-manager in the cluster. | 2026-12-09 |
| `q-secrets` | How are secrets stored for the cluster? | Kubernetes Secrets or the company Vault (via External Secrets Operator). | 2026-12-09 |

## Background
- [Feature list F01–F31](features/README.md)
- [Consolidated backlog of all wishes](roadmap/PRODUCT_BACKLOG.md)
- [Branch audit 2026-11-23](roadmap/BRANCH_AUDIT_2026-11-23.md)
- [Integration and reuse plan (tinyops, BCS, Jira, GitLab)](architecture/INTEGRATION_AND_REUSE_PLAN.md)
