# F08 – Individueller Lernplan und Acht-Semester-Roadmap

| Release | Status | Schutzklassen | Abhängig von |
| --- | --- | --- | --- |
| v0.2 | Spezifiziert | B | [F07](F07-sieben-perspektiven.md) |

## Ziel
Jede/r Lernende hat einen gepflegten Plan über acht Semester mit Meilensteinen.

## User Stories
- Als Mentor plane ich Meilensteine pro Semester.
- Als Lernende/r sehe ich meinen Plan und den nächsten Meilenstein.

## Umfang
- `IndividualLearningPlan`, `Milestone`, Planänderungen mit Historie.

## Nicht im Umfang
- —

## Akzeptanzkriterien
- Fehlende Pflichtziele im Plan werden angezeigt.

## Datenschutz
Plan ist Klasse B, sichtbar für Lernende und zugeordnete Mentoren.

## Offene Fragen
- Wer veröffentlicht und versioniert Standard- und Betriebspläne; welche Rollen dürfen individuelle Soll-Stufen ändern und wer bestätigt Änderungen?
- Konkrete Soll-Matrix pro Ziel/Semester und Behandlung von Aufschub, Lehrzeitverkürzung, Übertritt und Katalogwechsel.
- Zeitpunkt/Stichtag, Karenzen und Ausnahmen sowie Änderungs-/Aufbewahrungsregeln.

## Entscheide
<!-- Datum – Entscheid – wer -->
- 2026-12-24 – **Fachlich entschieden (Product Owner, F11):** Standardlehrplan mit vordefinierten Soll-Stufen je Kompetenz und Semester; individuell durch Berufsbildner anpassbar. Die konkrete Matrix und technische/organisatorische Regeln bleiben Vorschläge.

## Quellen
- PRODUCT_VISION.md
- RELEASES.md v0.2

## Präzisierung: interner achtsemestriger Entwicklungsweg (2026-11-23)

Die nachfolgende Reihenfolge ist die **mit dem Product Owner besprochene betriebliche Orientierung**, **keine offizielle Semesterzuordnung der BiVo**. Der Plan wird je nach Schul-/üK-Terminen, Vorkenntnissen, Förderzielen und persönlichen Wünschen verschoben, ohne den Ursprung zu verlieren.

| Semester | Schwerpunkt | Erwarteter überprüfbarer Meilenstein |
| --- | --- | --- |
| S1 | Programmiergrundlagen, Java/OOP, Problemlösen | Kleine Lösung selbst erklären; erste Tests unter Anleitung |
| S2 | Daten, APIs/JSON, AI-Modelle kritisch benutzen, Git | Externe API fachlich erklären, Ergebnisse validieren und Fehlerfälle zeigen |
| S3 | Eigenständiges, isoliertes Projekt; erste produktnahe Aufgaben | Feature mit Plan, Tests und Review nachvollziehbar liefern |
| S4 | Testing, Debugging, Qualität und Code Review | Teststrategie und aussagekräftige Regressionstests begründen |
| S5 | Prompt Engineering, AI-Ergebnisse prüfen, Vorbereitung Tagesgeschäft | AI-Unterstützung kritisch einsetzen; Sicherheits-/Qualitätsgates einhalten |
| S6 | Tägliche Engineering-Arbeit in betreuten Teamaufgaben | Jira/MR/CI-Workflow und betriebliche Standards selbständig anwenden |
| S7 | Verantwortung, Security, Planung, Kommunikation | Eigenständigen Teilbereich planen, Risiken und Reviews vertreten |
| S8 | IPA/QV-Vorbereitung, Dokumentation, Fachgespräch | Probe-IPA mit prüfbaren Artefakten und Reflexion absolvieren |

**Planmodell:** Ausgangslage, individuelle Zielstufe, Voraussetzungen, semesterbezogene Meilensteine, Bearbeiter, Änderungsgrund, verschobene Termine und nachgewiesene Ziele. Die Umsetzung benötigt explizite Zuordnung zu F06/F07, Aufgaben aus F10/F29 und Nachweise aus F11.

**Akzeptanz:** Mentor kann Meilenstein verschieben, ohne dessen Historie zu verlieren; Lernende erkennen den nächsten machbaren Schritt. Fehlende Pflichtziele bleiben sichtbar, auch wenn optionale Vertiefungen erledigt sind.

## Standardplan und individuelle Soll-Stufen (2026-12-24)

**Fachlich entschieden:** Standardlehrplan mit individuellen Anpassungen. Die folgenden vier Schichten, Regeln und Beispiele sind ein **Umsetzungsvorschlag**; keine amtliche Semesterzuordnung, keine Datenschutzfreigabe.

1. **F06 offizieller Katalog:** unveränderliche, freigegebene Zielversion mit Hierarchie, Lernort und Herkunft. Nur bestätigte Quellangaben übernehmen; keine erfundenen Codes oder Stufenvorgaben.
2. **Standardplan je Beruf/Fachrichtung und Katalogversion:** acht Semester; für relevante Ziele semesterbezogene Soll-Stufe 1–4, erwarteter Meilenstein, optionale Voraussetzungen und passende Aufgaben-/Nachweisvorschläge. Eine fehlende Semesterzuordnung ist null/«nicht geplant» und nicht Stufe 0. Stufe 0 der Bewertung bedeutet fehlende Evidenz.
3. **Betriebsplan:** vorgeschlagene wiederverwendbare, versionierte Ableitung des Standardplans; erweitert ihn um betriebliche Ziele/Technologien und pädagogische Reihenfolge (F07). Offizielle Pflichtziele nicht entfernen, umdeuten oder als optional markieren. Lernort und offizieller Bezug bleiben sichtbar; Abweichungen begründen und auf Gültigkeit prüfen.
4. **Individualplan:** bei Eintritt zugewiesener Stand der Vorlage, Ausgangslage und Anpassungen je Lernendem. Berechtigter Berufsbildner kann Soll-Stufe, Semester/Fälligkeit, Meilenstein und Aufgaben ändern, z.B. für Vorwissen, Förderbedarf oder tatsächliche Lerngelegenheiten. Standard-Soll bleibt als Vergleich erhalten. Lernende können Wünsche vorschlagen; verbindliche Planänderung nicht automatisch durch Wunsch oder Abschluss einer Aufgabe.

| S | Betriebliche Orientierung (bereits dokumentierter Weg) | Illustrative Soll-Stufen ausgewählter interner Ziele |
| --- | --- | --- |
| 1 | Java/OOP, Problemlösen | OOP 1, Unit-Testing 1 |
| 2 | API/JSON, Git, kritische AI-Nutzung | OOP 2, REST 2, Git 2 |
| 3 | Isoliertes eigenständiges Projekt | OOP 3, Git 3, REST 3 |
| 4 | Testing, Debugging, Review | Unit-Testing 3, Debugging 3 |
| 5 | AI-Unterstützung kritisch nutzen | AI-Ergebnisprüfung 3 |
| 6 | Betreute produktive Teamarbeit | Git/CI 3, Teamworkflow 3 |
| 7 | Verantwortung, Kommunikation, Security | Planung 3, Security 3 |
| 8 | IPA/QV-Vorbereitung | Eigenständige Projektdurchführung 3, ausgewählte Vertiefungen 4 |

Die Beispiele sind **synthetische betriebliche Zielnamen und exemplarische Soll-Werte**, keine vollständige Soll-Matrix und keine amtlichen Leistungsziele. Nicht jede Kompetenz muss jedes Semester vorkommen oder Stufe 4 erreichen. Ein leeres Feld meint für dieses Semester keine zusätzliche Soll-Festlegung; zuvor belegte Ist-Stufen bleiben sichtbar. Offizielle Zielzuordnung und Abdeckung erst anhand des freigegebenen Katalogs fachlich prüfen.

### Semesterzyklus (Vorschlag)
- Eintritt: Beruf/Fachrichtung, gültige Katalogversion, Standard-/Betriebsplanstand auswählen; vorhandene Nachweise separat prüfen; individuellen Startstand festhalten.
- Semesterstart: Soll-Ziele und Meilensteine mit dem Lernenden besprechen, Aufgaben bzw. Projekte zuordnen; vorherige Lücken und allfällige Vorausleistungen sichtbar machen.
- Laufend: Soll-/Ist-Übersicht; Meilensteine bewerten (F11); Anpassungen mit Autor, Zeitpunkt, Grund und vorherigem Wert dokumentieren. Ungeplante, nicht beurteilte, nicht belegte, laufende und erreichte Ziele unterscheiden.
- Semesterabschluss: konsolidierte Momentaufnahme mit gültiger Planrevision, letzten abgeschlossenen Bewertungen und offenen Bewertungen; offene Pflichtziele sichtbar in Folgeplanung übernehmen, ohne früheren Stand zu ändern. Keine automatische Versetzung, Note oder Verifikation; formaler Bildungsbericht F23.
- Vorlagenwechsel: bestehende Individualpläne nicht stillschweigend aktualisieren. Vorschau und explizite Übernahme von Änderungen; offizielle Katalogüberleitung fachlich prüfen. Alte Ziel-, Plan- und Bewertungsreferenzen behalten (vorbehaltlich F05).

**Datenmodell-Vorschlag:** `TrainingPlanTemplateVersion` (Beruf, Fachrichtung, Katalogversion, optional tenantbezogene Ableitung, Freigabe); `SemesterTarget` (zielversion, semester 1..8, Soll-Stufe 1..4 oder keine Festlegung, Meilenstein, Quelle); `IndividualPlanRevision` (Vorlagenversion, Lernender, individuelle Änderungen mit Grund/Actor/Zeit, individueller Soll-Wert separat); `SemesterSnapshot` (Stichtag, Planrevision, Bewertungsrevisionen, offene Ziele). Aufgaben und Nachweise referenzieren die Zielversion; kein Kopieren amtlicher Zieltexte in persönliche Pläne.

### Akzeptanzfälle (Vorschlag)
- Zwei Lernende starten aus derselben Vorlage; individuelle Änderung wirkt nur auf den gewählten Plan und nicht auf die Vorlage oder Ist-Bewertung.
- Eine Vorlage veröffentlicht eine neue Version; existierende Pläne bleiben unverändert, bis berechtigt übernommen.
- Pflichtziel ohne Planung oder mit verschobener Fälligkeit bleibt in der Abdeckungsprüfung sichtbar; optionale Vertiefungen ersetzen es nicht.
- Ein Ziel mit Soll 3, abgeschlossenem Mentor-Ist 2 und Selbsteinschätzung 3 zeigt alle drei Werte; keine automatische Mittelung.
- Semesterstichtag ist aus Plan- und Bewertungsrevision nachvollziehbar; Änderung danach modifiziert nicht den historischen Fachstand. Offene Kenntnisnahmen werden getrennt aufgeführt.
- F06-Ziele bleiben unverändert; Betrieb und Individualplan referenzieren sie, ohne offiziellen Lernort zu manipulieren. Zugriffe auf fremde Pläne sind abgewiesen.

**Offen für fachliche Freigabe:** Struktur und Eigentümer der Standard-/Betriebsvorlagen, konkrete BiVo-Abdeckungsmatrix und Soll-Stufen, Rechte und Freigabe von Änderungen, Behandlung nicht regulärer Lehrverläufe und Datenschutz. F06/F07/F11 bleiben getrennt.

## Quellenbasierte Planüberlagerung (2026-12-24)

Der [F06-Quellenabgleich](F06-bivo-import.md#quellenabgleich-und-zielhierarchie-2026-12-24) unterscheidet amtliche betriebliche Leistungsziele, Lernort-Module sowie den bereitgestellten BBZ-Modul-/Fachplan 2021 (V1.2, 11.07.2024). **Vorschlag:** Schul-/üK-Termine und Modulsemester aus dem jeweiligen dokumentierten Anbieter-/Kohortenplan als separate Perspektiven anzeigen, nicht als allgemeingültiges betriebliches Soll übernehmen. Technische Ziele (F07) und offizielle Ziele erhalten getrennte Soll-/Ist-Einträge; Pflichtabdeckung basiert ausschliesslich auf anwendbaren offiziellen Leistungszielen. Kein automatischer Stufenaufstieg bei Modulabschluss; Bloom-K-Stufen sind keine internen Soll-Werte.
