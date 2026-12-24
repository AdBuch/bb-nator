# F06 – BiVo-2021-Zielkatalog (Import)

| Release | Status | Schutzklassen | Abhängig von |
| --- | --- | --- | --- |
| v0.2 | Spezifiziert | A | [F02](F02-mandantenfaehigkeit.md) |

## Ziel
Die offiziellen Handlungskompetenzen und Leistungsziele stehen versioniert und nachvollziehbar zur Verfügung.

## User Stories
- Als Admin importiere ich den Bildungsplan aus der offiziellen Datei und sehe Quelle, Version und Prüfsumme.
- Als Mentor finde ich Ziele nach Kompetenzbereich und Semester.

## Umfang
- Import beim Einrichten aus der veröffentlichten Quelldatei, mit Quelle, Version, Abrufdatum und Prüfsumme.
- Globaler, schreibgeschützter Katalog; neue Versionen ersetzen alte nicht, sondern werden daneben geführt.
- Im öffentlichen Repo nur Importer und synthetische Testdaten.

## Nicht im Umfang
- Bearbeitung offizieller Ziele

## Akzeptanzkriterien
- Erneuter Import derselben Datei ist idempotent.
- Ziel-IDs bleiben über Versionen nachvollziehbar.

## Datenschutz
Keine Personendaten.

## Offene Fragen
- Ist der vorliegende Bildungsplan vom 19.11.2020 noch die für die konkrete Kohorte gültige amtliche Fassung? Gibt es ein autorisiertes maschinenlesbares Originalformat?
- Ist Weiterverbreitung des Textes erlaubt?

## Entscheide
<!-- Datum – Entscheid – wer -->
- 2026-12-24 – **Fachlich entschieden (Product Owner, C):** Vollständige Zielhierarchie (offizielle Handlungskompetenzbereiche, Handlungskompetenzen, Leistungsziele) ergänzt durch separat versionierte betriebliche/technische Detailziele. Keine Änderung offizieller Ziele oder automatische Gleichsetzung. Importfreigabe, Rechte und konkrete Zuordnungen bleiben offen.

## Quellen
- ADR-0002 §4
- PRODUCT_VISION.md

## Präzisierung: Vollständigkeit und Nachvollziehbarkeit (2026-11-23)

- Ein Importpaket muss die **offizielle Herkunft**, Herausgeber, Dokumenttitel, Publikationsstand, Dateiprüfsumme, Abrufdatum, Geltungsbereich (Betrieb/Schule/üK) und erkennbare Ziel-IDs enthalten. PDF- oder Tabellenexport nur mit überprüfbarer Struktur, sonst manuelle Freigabe.
- Unterscheide Handlungskompetenzbereich, Handlungskompetenz, Leistungsziel und Lernort. Keine Vermengung von betrieblichem Nachweis mit schulischer Modulabsolvierung.
- Prüfe Importer anhand einer kleinen nachvollziehbaren Stichprobe aus der offiziell freigegebenen Quelle und zeige fehlende/mehrdeutige Ziele im Fehlerreport.
- Ein Zielkatalog ist versioniert und read-only; frühere Zuweisungen behalten ihren ursprünglichen Zielstand. Überleitungen zwischen Versionen sind eigene überprüfte Zuordnungen.
- **Offen:** Quellen und Textweitergaberechte juristisch/organisatorisch klären, bevor offizielle Volltexte im öffentlichen Repo erscheinen. Vorher nur synthetische Testdaten.

## Vorschlag zur fachlichen MVP-Freigabe (2026-11-23)

[Versionierter BiVo-Katalog, Importschema, Validierungsworkflow und Akzeptanztests](../requirements/RELEASE_0_2_MVP_APPROVAL_PROPOSAL.md#3-f06--versionierter-offizieller-bivo-2021-katalog) sind als **Freigabevorschlag** präzisiert. Keine offiziellen Codes oder Volltexte werden ohne geprüfte Quelle und Weitergaberechte ins öffentliche Repository aufgenommen. Die konkrete Quelle, Version, Freigabeverantwortung und Behandlung von Quellfehlern bleiben offen.

## Schnittstelle zur Semesterplanung (2026-12-24)

Gemäss fachlich entschiedenem F11-Planungsgrundsatz (Standardlehrplan mit individuellen Soll-Stufen) liefert F06 unveränderliche offizielle Zielversionen als Referenz für [F08](F08-lernplan.md#standardplan-und-individuelle-soll-stufen-2026-12-24). Betriebliche Semesterzuordnung, interne Soll-Stufe (F11-Bewertungsskala 0–4; planbare Soll-Stufen vorgeschlagen 1–4) und Aufgaben gehören **nicht** in den amtlichen Katalog. Nur explizit in der Quelle vorhandene Lernort-/Zeitangaben werden als amtlich importiert; lokale Ableitungen getrennt kennzeichnen. Fehlende Zielzuordnungen bzw. unvollständiger Import bleiben sichtbar. Keine offizielle Zieltext-/Codeübernahme ohne geprüfte Herkunft und Rechte; die konkrete Quelle und fachliche Freigabe bleiben offen.

## Quellenabgleich und Zielhierarchie (2026-12-24)

**Beschlossen:** Vollständige Hierarchie mit technischen Detailzielen (C). **Quellenbefund aus den bereitgestellten Projektunterlagen**, kein Nachweis der aktuellsten amtlichen Publikation und keine Rechts-/Importfreigabe. Die folgende Modellierung ist ein Umsetzungsvorschlag.

| Quelle (bereitgestellte Datei) | Dokumentstand laut Quelle | Verwendung |
| --- | --- | --- |
| Bipla_88611_d-3.pdf | Bildungsplan zur SBFI-Verordnung, 19.11.2020, Berufsnummer 88611, Kap. 2.3, 3.2 und 4 | Primäre Referenz für Fachrichtungen, Hierarchie, betriebliche Leistungsziele, K-Taxonomie und Modulbeziehungen |
| Modul- und Fachplan INF APP2021 Version 1.2.pdf | BBZ Modul-/Fachplan Applikationsentwicklung, Lehrbeginn 2021, Version 1.2 vom 11.07.2024 | Separate schul-/anbieterbezogene Semesterplanung, nicht ein eidgenössisch einheitlicher betrieblicher Soll-Plan |
| Informatiker-EFZ_Ausfuehrungsbestimmungen_QV_202406121.pdf | Ausführungsbestimmungen zur Verordnung 2020 und Bildungsplan 2020, erlassen am 20.06.2024 | Separater QV-Referenzstand; F23/F25, keine F11-Stufenumrechnung |
| Ausfuehrungsbestimmungen_QV_Abschlusspruefung_Informatik-EFZ_BiVo-2014_DE.pdf | Ältere Ordnung, Berufsnummer 88600 und alte Fachrichtungen | Historische Quelle; nicht in BiVo-2021-Katalog mischen |
| INF_QV-Leitfaden_2026.pdf | Zürcher IPA-Leitfaden, PK19 | Separate kantonale QV-Referenz; keine zusätzlichen amtlichen Leistungsziele |
| Kriterienkatalog_QV_BiVO2021_DE-20251025.pdf | IPA-Beurteilungskriterien, Version 1.3, gültig ab 01.11.2025 | Eigenständiger Kriterienkatalog für QV, F25; nicht als F06-Leistungsziele importieren |

### Importstruktur
- Bildungsplan Kap. 3.2/4: gemeinsame Handlungskompetenzbereiche für beide Fachrichtungen sowie fachrichtungsspezifische Bereiche. Für Applikationsentwicklung sind fünf Bereiche verbindlich (drei gemeinsame plus zwei fachrichtungsspezifische). Extraktionsstichprobe: 25 unterschiedliche Handlungskompetenzkennungen und 144 unterschiedliche betriebliche Leistungszielkennungen; für den gesamten vorliegenden Bildungsplan 43 Handlungskompetenzen/238 betriebliche Leistungszielkennungen. Zählung basiert auf eindeutigen Kennungen am Zeilenanfang der PDF-Textextraktion; vor Import gegen die Originaltabellen und Kohortengültigkeit prüfen. Keine künstliche Auffüllung bei Abweichungen.
- Der Bildungsplan stellt in Kap. 4 unter jeder Handlungskompetenz betriebliche Leistungsziele und daneben zugeordnete Berufsfachschul-/üK-Module dar. Module sind **eigene versionierte Objekte mit Lernort** und Beziehungen zur Handlungskompetenz; keine künstliche 1:1-Zuordnung zum Leistungsziel aufgrund einer gemeinsamen Tabellenzeile. Wahlmodule separat markieren, nicht als allgemein verbindliche Pflicht deklarieren.
- Bildungsplan-K-Stufen K1–K6 (Bloom, Komplexitätsniveau, Kapitel 2.3) bleiben unverändert und **getrennt** von F11-Entwicklungsstufen 0–4 (beobachtete Selbständigkeit/Kompetenz). Kein Mapping K3 = Stufe 3, keine automatische Benotung.
- Separater Schul-/üK-Plan mit Anbieter, Fachrichtung, Ausgabe/Kohorte, Semester und Modulreferenz; Überlagerung des betrieblichen F08-Plans, keine Überschreibung der offiziellen Lernziele oder Ableitung amtlicher Semester-Soll-Stufen aus einem lokalen Modulplan.

### Objektmodell und Identitäten (Vorschlag)
- `CatalogVersion` (Beruf, amtlicher Dokumentstand, Sprache, Quelle, Prüfsumme, Freigabestatus); `CatalogNodeVersion` (Typ HKB/HK/betriebliches Leistungsziel, originale Kennung, Eltern-ID, Fachrichtungsanwendbarkeit, K-Stufe falls in Quelle, Quellseite).
- Gemeinsame Ziele nur einmal pro Katalogversion, Anwendbarkeit über Fachrichtungsbeziehung; eindeutige Kennung im Quellnamespace und Versionskontext, nicht aus Titel generieren.
- `ModuleVersion` (Quellnamespace, Modulnummer, Lernort, Titel, optional Wahlstatus); `CompetenceModuleRelation` (HK-Version, Modul-Version, Quelle, Prüfstatus); `SchoolScheduleVersion` (Anbieter/Ausgabe/Kohorte, Semester, Modul-Verweis). Keine Modulnummer als Leistungszielkennung interpretieren.
- `TechnicalGoalVersion` in F07: betriebliche/pädagogische Quelle, unabhängige interne ID, Beschreibung, Kriterien, Nachweisprofil, Version; n:m-Beziehung zu einer oder mehreren offiziellen Zielversionen mit Begründung und Prüfstatus. Ein technisches Ziel kann mehrere Ziele unterstützen; mehrere technische Ziele können zusammen ein offizielles Leistungsziel unterstützen. Nicht amtlicher Unterknoten, sondern sortierbare/verknüpfte Sicht.
- `SemesterTarget` in F08 referenziert offizielle oder interne Zielversion, Soll-Stufe, Semester und Meilenstein; `CompetenceAssessment` in F11 referenziert Zielversion und Nachweis. Verknüpfte Aufgabe/abgeschlossenes Modul/verifiziertes Detailziel sind keine automatische Bestätigung des offiziellen Leistungsziels.

### Betriebliche Beispielzuordnung (synthetische interne Ziele; amtliche Kennungen erst im freigegebenen Import)
| Internes Ziel | Passender fachlicher Bezug im Bildungsplan Kap. 4 (paraphrasiert) | Nachweisvorschlag |
| --- | --- | --- |
| TECH-JAVA-BACKEND | Backend-Implementierung im Bereich Applikationsentwicklung | Code-Review einer REST-Implementierung, Begründung, funktionale Tests |
| TECH-GIT-REVIEW | Versionsverwaltung und nachvollziehbare Ablage von Änderungen | PR, Commitverlauf, Erklärung von Branching und Review |
| TECH-JUNIT | Automatisierung von Testfällen und nachvollziehbare Testauswertung | JUnit-Tests, erwartete Ergebnisse, Testprotokoll |
| TECH-DOCKER-CI | Paketierung, Automatisierung und Artefaktverwaltung bei Auslieferung | Container-Build, CI-Konfiguration, reproduzierbarer Deployment-/Build-Nachweis |
| TECH-POSTGRES | Datenmodell und dessen Umsetzung in einem Datenspeicher | ERM, Migration, Datenbanktests |

Alle Zuordnungen sind **Vorschläge**, vor Nutzung fachlich zu prüfen; insbesondere belegt ein bestandenes Tool-Tutorial nicht automatisch das vollständige offizielle Leistungsziel. Kein amtlicher Volltext, keine echten Zielcode-Fixtures und keine Original-PDFs in den öffentlichen Branch übernehmen.

### Abnahmekriterien (Vorschlag)
1. Import prüft hierarchische Struktur, Ziele je Fachrichtung, Zielanzahl, Dubletten, Quellseiten, K-Stufen, Lernort und Modulrelationen. Warn-/Fehlerbericht und Freigabe bei Unsicherheiten. Quelltabellen visuell stichprobenweise abgleichen; keine zeilenbasierte künstliche Modul-Leistungsziel-Verknüpfung.
2. Filter Applikationsentwicklung zeigt gemeinsame und fachrichtungsspezifische Pflichtbereiche, nicht Pflichtbereiche anderer Fachrichtungen; fremde Fachrichtungen bleiben separat verwaltbar. Abdeckungsprüfung basiert auf anwendbaren offiziellen Leistungszielen, nicht Anzahl technischer Detailziele.
3. Ein und dasselbe technische Ziel unterstützt mehrere amtliche Ziele; die getrennten Bewertungen bleiben unverändert. Modulabschluss und K-Stufe setzen keine F11-Stufe.
4. Schulplanwechsel, neue Katalogversion oder neue Betriebszielversion ändern keine historischen Plan-/Bewertungsreferenzen. 2014- und 2021-Quellen bzw. QV-Kriterien können nicht versehentlich vermischt werden.
5. Synthetische CI-Fixtures; verifizierte Originalquelle nur im freigegebenen lokalen Import und anschliessende fachliche Prüfung. Keine echte Ausbildungsdatennutzung vor Datenschutz-/Sicherheitsfreigabe.

**Offen:** aktuelle amtliche Gültigkeit je Kohorte, autorisiertes Importformat, Text-/Weitergaberechte, Verantwortung der Import- und Mapping-Freigabe, tatsächliche vollständige Zuordnung und betriebliche Soll-Matrix, Modulanbieter/Schulplan je Lernendem. Die vorhandenen Dokumente wurden für Struktur und Stichprobe gelesen, nicht formal auf Vollständigkeit/Aktualität zertifiziert.
