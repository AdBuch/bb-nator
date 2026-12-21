# F29 – Tagesrätsel (Daily Rebase, Daily Query und Daily Prompt)

| Release | Status | Schutzklassen | Abhängig von |
| --- | --- | --- | --- |
| v0.5 (vorgezogen, Demo) | Umgesetzt (Frontend, Demo) | – (nur lokal im Browser) | – ; später [F04](F04-einwilligungen.md), [F20](F20-gamification.md) |

## Ziel
Drei tägliche Übungsspiele, die Git-, SQL- und Prompting-Handwerk spielerisch trainieren – ohne Konkurrenz und ohne daraus Kompetenz abzuleiten.

## User Stories
- Als Lernende/r löse ich jeden Tag ein Git-Rätsel in einem simulierten Repository (Terminal, Commit-Graph und Zielgraph).
- Als Lernende/r löse ich jeden Tag ein SQL-Rätsel gegen eine echte PostgreSQL-Datenbank im Browser.
- Als Lernende/r schreibe ich jeden Tag einen Prompt für eine Situation aus der Lehre und erfahre, welche Bausteine fehlen und welche Daten nicht in einen Prompt gehören.
- Als Lernende/r wiederhole ich vergangene Rätsel im Archiv; im Übungsmodus sind alle Rätsel offen.

## Umfang
- **Daily Rebase (Git)**: 150 Rätsel in aufsteigender Schwierigkeit – Grundlagen, Branches, Merge (inkl. Konflikte, `--squash`, `-X`, `-s ours`), Rebase (`--onto`, Konflikte, `--skip/--abort`), History Rewriting (`rebase -i` mit pick/reword/edit/squash/fixup/drop, `--autosquash`, `--root`, Commit aufteilen), Cherry-Pick (Bereiche, `-m`, Konflikte), Reset/Revert/Restore/Amend, Stash, Tags, Reflog, Remote (fetch, pull `--rebase`, push, `--force-with-lease`, Refspecs) und Boss-Level.
- **Daily Query (SQL)**: 150 Rätsel vom ersten `SELECT` über WHERE, Funktionen, Aggregation, Joins (inkl. Self-, Anti- und Full Join), Subselects (korreliert, EXISTS, ANY/ALL, relationale Division), Mengenoperationen, CTE (auch rekursiv), Fensterfunktionen bis zu DML und Boss-Level.
- **Daily Prompt (Prompting)**: 30 Aufgaben zu Grundlagen (Kontext, Format, Rolle, Beispiele, Unsicherheit), Lernen (Hinweis statt Lösung, Quiz, Lernplan), Code (Tests, Refactoring, Review, Regex, SQL, Git, API), Kommunikation und Datenschutz (Anonymisieren, Passwörter, synthetische Testdaten). Einige Aufgaben enthalten bewusst Personendaten oder Geheimnisse im Material, die nicht in den Prompt gehören.
- Tagesrätsel: Am 18.12.2026 gibt es Nr. 1, danach jeden Tag die nächste Nummer; nach dem letzten Rätsel beginnt die Reihe von vorne.
- Serie (Streak) pro Spiel, gelöste Rätsel, Hinweise, Lösung nach drei Prüfversuchen.

## Technik
- Code: `frontend/src/app/features/daily-puzzles/`.
- Git: eigener, deterministischer Simulator (`domain/git/git-engine.ts`). Commits speichern ganze Dateibäume; Merges arbeiten dateiweise (ein Konflikt entsteht, wenn beide Seiten dieselbe Datei verschieden ändern). Der Zielzustand wird aus der Referenzlösung berechnet und inhaltlich verglichen (Nachrichten, Dateien, Eltern – nicht die Hashes).
- Git-Referenz: `domain/git/real-git-oracle.ts` spielt jedes Setup und jede Referenzlösung zusätzlich in einem echten Git-Repository (mit Bare-Repository als origin) nach. Start- und Zielzustand müssen übereinstimmen (Commits inhaltlich, Branches, Tags, origin, Tracking-Branches, Index, Arbeitsverzeichnis, Stash, offener Vorgang). Der Test läuft in CI, wenn `git` verfügbar ist (~20 s).
- SQL: PGlite (PostgreSQL als WebAssembly) in einem Web Worker (`infrastructure/sql.worker.ts`), lädt erst beim ersten Ausführen (~15 MB, aus `/pglite/` des eigenen Servers). Antworten laufen in einer Transaktion, die immer zurückgerollt wird; Abfrage-Rätsel laufen `READ ONLY`. PGlite beachtet `statement_timeout` nicht; deshalb beendet die Seite den Worker nach 5 s und startet beim nächsten Versuch eine frische Datenbank. Eine Endlosabfrage friert so die Seite nicht mehr ein.
- Prompt: lokale Prüfung (`domain/prompt/prompt-check.ts`) auf verlangte Bausteine, Mindestlänge, wörtlich kopierten Aufgabentext und Datenschutz-Fallen (E-Mail, AHV-Nummer, IBAN, Passwort, Token, aufgabenspezifische Namen). **Es wird nichts an eine KI geschickt**; die Prüfung bewertet den Aufbau, nicht die Antwortqualität einer KI. Musterprompt nach dem Lösen oder nach drei Versuchen.
- Tests: Jede der 300 Git-/SQL-Referenzlösungen wird automatisch ausgeführt und geprüft, die Git-Lösungen zusätzlich gegen echtes Git; jeder Musterprompt muss seine Aufgabe lösen, der Aufgabentext allein nicht (`npm run test:ci`).

## Nicht im Umfang
- Ranglisten, Vergleiche zwischen Personen
- Rätselresultate als Kompetenznachweis oder Note
- Speicherung auf dem Server

## Akzeptanzkriterien
- Jede Referenzlösung erreicht ihr Ziel; kein Rätsel ist im Startzustand schon gelöst. ✔ (Tests)
- Git-Lösungen sind unabhängig von konkreten Hashes prüfbar. ✔ (Test)
- Der Git-Simulator verhält sich bei allen 150 Rätseln wie echtes Git (Start und Ziel). ✔ (Test gegen git 2.43)
- Eine endlose SQL-Abfrage blockiert die Seite höchstens 5 s und hinterlässt eine frische Übungsdatenbank. ✔ (Test mit Worker-Attrappe)
- Daily Prompt: Musterprompt löst jede Aufgabe; Personendaten aus dem Material verhindern das Lösen. ✔ (Test)
- SQL-Antworten können die Übungsdatenbank nicht dauerhaft verändern. ✔ (Test)

## Datenschutz
Der Fortschritt liegt nur im `localStorage` des Browsers (`bbnator.daily-puzzles.v1`). Der SQL-Datensatz und alle Personen in den Prompt-Aufgaben sind vollständig erfunden. Prompts werden weder gespeichert noch übertragen; geteilt werden kann in der Demo nur die Rätselnummer. Es werden keine personenbezogenen Daten an den Server oder an Dritte übertragen.

## Offene Fragen
- Soll der Fortschritt später (mit Einwilligung nach F04) serverseitig pro Person gespeichert werden, z. B. als freiwilliger Nachweis in F11?
- Startdatum der Reihe pro Mandant konfigurierbar machen?
- Englische Fassung der Rätsel?

## Entscheide
<!-- Datum – Entscheid – wer -->
- 2026-12-18 – Zwei Tagesrätsel (Git, SQL) mit je 150 Aufgaben als Frontend-Feature; Fortschritt nur lokal – Product Owner
- 2026-12-21 – Git bleibt ein Simulator im Browser (kein Server-Repository, keine Ausführung fremder Befehle auf dem Server); Korrektheit wird gegen echtes Git getestet. SQL bleibt bei PostgreSQL (PGlite) statt SQLite/H2, weil das Backend PostgreSQL nutzt. Drittes Spiel Daily Prompt mit lokaler Prüfung ohne KI-Aufruf – Vorschlag, Freigabe Product Owner offen

## Quellen
- F20 Gamification (keine Ranglisten, XP/Zeit kein Kompetenzmass)
- F21 Wissenschecks
