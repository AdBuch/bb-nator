# F29 – Tagesrätsel (Daily Rebase und Daily Query)

| Release | Status | Schutzklassen | Abhängig von |
| --- | --- | --- | --- |
| v0.5 (vorgezogen, Demo) | Umgesetzt (Frontend, Demo) | – (nur lokal im Browser) | – ; später [F04](F04-einwilligungen.md), [F20](F20-gamification.md) |

## Ziel
Zwei tägliche Übungsspiele, die Git- und SQL-Handwerk spielerisch trainieren – ohne Konkurrenz und ohne daraus Kompetenz abzuleiten.

## User Stories
- Als Lernende/r löse ich jeden Tag ein Git-Rätsel in einem simulierten Repository (Terminal, Commit-Graph und Zielgraph).
- Als Lernende/r löse ich jeden Tag ein SQL-Rätsel gegen eine echte PostgreSQL-Datenbank im Browser.
- Als Lernende/r wiederhole ich vergangene Rätsel im Archiv; im Übungsmodus sind alle Rätsel offen.

## Umfang
- **Daily Rebase (Git)**: 150 Rätsel in aufsteigender Schwierigkeit – Grundlagen, Branches, Merge (inkl. Konflikte, `--squash`, `-X`, `-s ours`), Rebase (`--onto`, Konflikte, `--skip/--abort`), History Rewriting (`rebase -i` mit pick/reword/edit/squash/fixup/drop, `--autosquash`, `--root`, Commit aufteilen), Cherry-Pick (Bereiche, `-m`, Konflikte), Reset/Revert/Restore/Amend, Stash, Tags, Reflog, Remote (fetch, pull `--rebase`, push, `--force-with-lease`, Refspecs) und Boss-Level.
- **Daily Query (SQL)**: 150 Rätsel vom ersten `SELECT` über WHERE, Funktionen, Aggregation, Joins (inkl. Self-, Anti- und Full Join), Subselects (korreliert, EXISTS, ANY/ALL, relationale Division), Mengenoperationen, CTE (auch rekursiv), Fensterfunktionen bis zu DML und Boss-Level.
- Tagesrätsel: Am 18.12.2026 gibt es Nr. 1, danach jeden Tag die nächste Nummer; nach Nr. 150 beginnt die Reihe von vorne.
- Serie (Streak) pro Spiel, gelöste Rätsel, Hinweise, Lösung nach drei Prüfversuchen.

## Technik
- Code: `frontend/src/app/features/daily-puzzles/`.
- Git: eigener, deterministischer Simulator (`domain/git/git-engine.ts`). Commits speichern ganze Dateibäume; Merges arbeiten dateiweise (ein Konflikt entsteht, wenn beide Seiten dieselbe Datei verschieden ändern). Der Zielzustand wird aus der Referenzlösung berechnet und inhaltlich verglichen (Nachrichten, Dateien, Eltern – nicht die Hashes).
- SQL: PGlite (PostgreSQL als WebAssembly), lädt erst beim ersten Ausführen (~15 MB, aus `/pglite/` des eigenen Servers). Antworten laufen in einer Transaktion, die immer zurückgerollt wird; Abfrage-Rätsel laufen `READ ONLY`.
- Tests: Jede der 300 Referenzlösungen wird automatisch ausgeführt und geprüft (`npm run test:ci`).

## Nicht im Umfang
- Ranglisten, Vergleiche zwischen Personen
- Rätselresultate als Kompetenznachweis oder Note
- Speicherung auf dem Server

## Akzeptanzkriterien
- Jede Referenzlösung erreicht ihr Ziel; kein Rätsel ist im Startzustand schon gelöst. ✔ (Tests)
- Git-Lösungen sind unabhängig von konkreten Hashes prüfbar. ✔ (Test)
- SQL-Antworten können die Übungsdatenbank nicht dauerhaft verändern. ✔ (Test)

## Datenschutz
Der Fortschritt liegt nur im `localStorage` des Browsers (`bbnator.daily-puzzles.v1`). Der SQL-Datensatz ist vollständig erfunden. Es werden keine personenbezogenen Daten an den Server oder an Dritte übertragen.

## Offene Fragen
- Soll der Fortschritt später (mit Einwilligung nach F04) serverseitig pro Person gespeichert werden, z. B. als freiwilliger Nachweis in F11?
- Startdatum der Reihe pro Mandant konfigurierbar machen?
- Englische Fassung der Rätsel?

## Entscheide
<!-- Datum – Entscheid – wer -->
- 2026-12-18 – Zwei Tagesrätsel (Git, SQL) mit je 150 Aufgaben als Frontend-Feature; Fortschritt nur lokal – Product Owner

## Quellen
- F20 Gamification (keine Ranglisten, XP/Zeit kein Kompetenzmass)
- F21 Wissenschecks
