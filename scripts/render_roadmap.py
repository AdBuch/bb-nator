#!/usr/bin/env python3
"""Render docs/ROADMAP.md from docs/roadmap.json. Run after every change to roadmap.json:

    python3 scripts/render_roadmap.py

Maintained by the spec author (see docs/process/PIPELINE.md). Standard library only."""
import collections
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "docs")

INTRO = '# BB-NATOR Roadmap\n\n**Updated:** 2026-12-09. The machine-readable source is [`roadmap.json`](roadmap.json); this page shows the same list for people. Release gates stay in [RELEASES.md](requirements/RELEASES.md). How the list is built and worked off: [PIPELINE.md](process/PIPELINE.md) and [ADR-0003](architecture/ADR-0003-agent-pipeline-and-gitops.md).\n\n## Where we are\n\n| Area | State |\n| --- | --- |\n| v0.1 Foundation | done, in `main` |\n| v0.2a Demo ([F27](features/F27-demo-updater.md)) | done in `release/0.2-learning-path` (PR #6) |\n| Tenant schema and RLS ([F02](features/F02-mandantenfaehigkeit.md)) | foundation done (PR #8) |\n| LDAP sign-in API ([F01](features/F01-identitaet-anmeldung.md)) | done (PR #10); login page and user admin open |\n| Everything else | specified or idea, not built |\n\n## Go-live: the pilot cut\n\nThe original v0.2 scope (F01–F03, F05–F12) is too large to go live soon. The **pilot** is the smallest version that is useful every day and safe for real apprentice data:\n\n> Sign in → Berufsbildung activates people and assigns mentors → mentor writes a task linked to goals and assigns it → apprentice submits evidence → mentor verifies or asks for rework, with a reason → both see where things stand.\n\nIt runs on the company Kubernetes cluster against the company PostgreSQL server, deployed automatically by Flux (phase P0), and passes the pilot gate (automated tests plus the human checklist in `PILOT_GATE.md`, created by p1-pilot-gate). Everything after P1 follows as before, release by release.\n\n**Deliberately not in the pilot:** official BiVo catalogue (blocked on source and rights), seven perspectives, eight-semester plan, competency levels 0–4 (rubric not decided), templates, journal, focus timer, Jira/GitLab/BCS, uploads.\n\n## Status legend\n`ready` = spec complete, builder may start · `needs-spec` = Claude writes the spec next · `blocked` = waiting for a decision (see questions) · `building` / `review` / `done`. Items marked **(human)** are steps for people; the builder skips them.\n\n'
TAIL = '\n## Background\n- [Feature list F01–F31](features/README.md)\n- [Consolidated backlog of all wishes](roadmap/PRODUCT_BACKLOG.md)\n- [Branch audit 2026-11-23](roadmap/BRANCH_AUDIT_2026-11-23.md)\n- [Integration and reuse plan (tinyops, BCS, Jira, GitLab)](architecture/INTEGRATION_AND_REUSE_PLAN.md)\n'


def features():
    out = {}
    for line in open(os.path.join(DOCS, "features", "README.md"), encoding="utf-8"):
        m = re.match(r"\| \[(F\d+)\]\(([^)]+)\)", line)
        if m:
            out[m.group(1)] = m.group(2)
    return out


def link(path, label):
    rel = path[len("docs/"):] if path.startswith("docs/") else "../" + path
    if os.path.exists(os.path.join(ROOT, path)):
        return "[%s](%s)" % (label, rel)
    return "%s (not written yet)" % label


def render(data):
    feat = features()
    phases = collections.OrderedDict()
    for item in data["items"]:
        phases.setdefault(item["phase"], []).append(item)
    lines = [INTRO.rstrip("\n"), ""]
    for phase, items in phases.items():
        lines += ["## " + phase, "", "| Item | Title | Feature | Depends on | Status | Spec |", "| --- | --- | --- | --- | --- | --- |"]
        for i in items:
            title = i["title"] + (" **(human)**" if i.get("owner") == "human" else "")
            fl = ", ".join("[%s](features/%s)" % (f, feat[f]) for f in i["feature"] if f in feat) or "—"
            dep = ", ".join("`%s`" % x for x in i["depends"]) or "—"
            st = i["status"] + (" (%s)" % i["blocked"] if i.get("blocked") else "")
            sp = link(i["spec"], "spec" if i["spec"].startswith("docs/specs/") else os.path.basename(i["spec"])) if i.get("spec") else "—"
            lines.append("| `%s` | %s | %s | %s | %s | %s |" % (i["id"], title, fl, dep, st, sp))
        lines.append("")
    openq = [q for q in data["questions"] if q["status"] == "open"]
    closed = [q for q in data["questions"] if q["status"] != "open"]
    lines += ["## Open questions for the product owner", "", "| Id | Question | Blocks |", "| --- | --- | --- |"]
    for q in openq:
        lines.append("| `%s` | %s Options: %s | %s |" % (q["id"], q["text"], " / ".join(q["options"]), ", ".join("`%s`" % x for x in q["items"])))
    if closed:
        lines += ["", "## Answered", "", "| Id | Question | Answer | Date |", "| --- | --- | --- | --- |"]
        for q in closed:
            lines.append("| `%s` | %s | %s | %s |" % (q["id"], q["text"], q.get("answer", ""), q.get("answered", "")))
    return "\n".join(lines) + "\n" + TAIL


if __name__ == "__main__":
    data = json.load(open(os.path.join(DOCS, "roadmap.json"), encoding="utf-8"))
    with open(os.path.join(DOCS, "ROADMAP.md"), "w", encoding="utf-8") as f:
        f.write(render(data))
