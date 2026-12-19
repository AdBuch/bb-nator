# Offline BiVo catalogue installation (v0.2)

The 25 existing demo references remain the navigation layer. The new global
`education_catalog` schema stores immutable version snapshots of workplace
performance goals, with a SQL view keyed by version and the original goal ID.
The application role can read, never insert/update/delete them. No official full
text or source file is included in the public repository.

## Install only after local source review

1. Obtain the approved official PDF via the [ICT download index](https://www.ict-berufsbildung.ch/services/download-center). Verify profession, specialisation, date, publication status and redistribution constraints; store the PDF outside the checkout. The 19 November 2020 source has workplace goal IDs like `a1.1` and K-levels, with associated school and üK modules. Do not invent missing labels, levels or links.
2. Extract the applicable workplace goals (a/b/c/g/h) into JSON **outside the repository**, checking each text, page number, K-level and module relationship against the source. Prepare an independently checked list of all performance-goal IDs. The tool checks the exact inventory and all 25 parent competencies; it cannot establish that a manually prepared inventory matches the PDF. Human verification is mandatory. This is not an automated PDF table parser.
3. Required JSON properties: `version_key`, `source_url` (HTTPS), `source_sha256` (hash of the PDF bytes), `retrieved_on` (ISO date), `reviewed_goal_ids` (list of IDs), `goals` (array). Each goal: `id`, `competence`, `text`, `k_level` (integer 1–6), `page`, `school_modules`, `uek_modules` (arrays of three-digit strings; empty if absent). Use a new version key for corrected source content. Do not add approximate semester mappings.
4. Run validation (no database access):

```sh
python3 scripts/import_bivo.py --source /approved/bildungsplan.pdf --manifest /approved/bivo.json
```

5. Once Flyway has migrated the database and the owner has configured the approved local PostgreSQL connection via libpq PG* environment and a protected password file, run the same command with `--apply`. The importer uses psql without a shell, a single transaction, no network fetch, and no credentials in CLI arguments. Existing matching versions are a no-op; altered contents under the same key are rejected. The original retrieval date remains intact.

```sql
SELECT version_key, source_sha256, retrieved_on, imported_at FROM education_catalog.version;
SELECT version_key, competence, count(*) FROM education_catalog.performance_goal GROUP BY 1,2 ORDER BY 1,2;
```

## Boundaries

No actual source PDF/verified extraction has been installed in this PR. The
synthetic UI continues to show short navigation references until a subsequent
read-only catalogue projection and cohort version pin are implemented. The
installer is not enabled through a public HTTP route, and does not import
personal data. Tests use invented text and a synthetic PDF header only.
