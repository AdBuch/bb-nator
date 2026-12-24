# F07 – Sieben Perspektiven und Zielmodell

| Release | Status | Schutzklassen | Abhängig von |
| --- | --- | --- | --- |
| v0.2 | Spezifiziert | B | [F06](F06-bivo-import.md) |

## Ziel
Ziele aus BiVo, Betrieb, Berufsbildner, Lernendenwünschen, Lehrpfad, üK und Schule fliessen in einen gemeinsamen Plan.

## User Stories
- Als Mentor erfasse ich Betriebs- und Visionsziele.
- Als Lernende/r schlage ich eigene Ziele vor.
- Als Mentor verknüpfe ich Ziele verschiedener Quellen bewusst (keine automatische Gleichsetzung).

## Umfang
- `GoalSource`, `Goal`, `GoalVersion`, `GoalRelation` (n:m, geprüft, mit Herkunft).
- Lernendenwünsche sind von Lernenden vorschlag- und änderbar.

## Nicht im Umfang
- Automatische Zuordnung über ähnliche Namen

## Akzeptanzkriterien
- Ein fiktiver Lernplan zeigt alle sieben Perspektiven (Release-Gate v0.2).

## Datenschutz
Lernendenwünsche gehören den Lernenden (Klasse B, Sichtbarkeit nach F03).

## Offene Fragen
- Semantik von `GoalRelation`: gleichwertig, unterstützt, setzt voraus?

## Entscheide
<!-- Datum – Entscheid – wer -->
- —

## Quellen
- PRODUCT_VISION.md
- BB_COCKPIT.md §2

## Präzisierung: Zielbeziehungen und Mitwirkung (2026-11-23)

Jede Perspektive bekommt eigene Quelle, Berechtigung und Verantwortlichkeit. Mindestens die Relationen **unterstützt**, **setzt voraus**, **wurde zugeordnet** und **möglicherweise gleichwertig** müssen semantisch getrennt sein. Die letzte Relation erfordert manuelle Bestätigung und Herkunftsverweis; dieselbe Bezeichnung ist kein Nachweis für Gleichwertigkeit.

- Mentor kann den betrieblichen und pädagogischen Zielbestand pflegen; Lernende können Wünsche/Vertiefungen vorschlagen, priorisieren und im Gespräch bestätigen lassen.
- Externe Schul-/üK-Angaben sind als gemeldet/nachgewiesen gekennzeichnet und können offiziellen BiVo-Nachweisen nicht stillschweigend gleichgesetzt werden.
- Jede Zielverknüpfung hat Bearbeiter, Datum, Quelle und Version; Änderungen bleiben historisiert.
- **Akzeptanz:** Ein Demo-Lernprojekt kann gleichzeitig einem BiVo-Ziel, Firmenziel und persönlichem Wunsch zugeordnet sein, ohne dass ein Ziel automatisch als verifiziert gilt.

## Schnittstelle zur Standard- und Individualplanung (2026-12-24)

F07 hält die sieben Zielperspektiven als getrennte, versionierte Quellen. Gemäss entschiedenem F11-Grundsatz können Standard-Soll-Stufen je Ziel und Semester individuell angepasst werden; [F08](F08-lernplan.md#standardplan-und-individuelle-soll-stufen-2026-12-24) beschreibt den vorgeschlagenen Planaufbau. Eine betriebliche Technologie (z.B. JUnit) kann mehreren offiziellen Leistungszielen zugeordnet sein und umgekehrt. Diese geprüfte n:m-Zuordnung ersetzt weder die offiziellen Ziele noch eine Kompetenzbewertung. Persönliche Wünsche bleiben als Vorschläge gekennzeichnet; keine automatische Änderung der Pflichtziele. Die Verantwortlichkeit für Zuordnungsfreigabe und konkrete Semantik bleibt offen.

## Offizielle Hierarchie und technische Detailziele (2026-12-24)

**Fachlich entschieden (F06-C):** vollständige offizielle Hierarchie mit zusätzlichen separat versionierten technischen/betrieblichen Zielen. [F06](F06-bivo-import.md#quellenabgleich-und-zielhierarchie-2026-12-24) enthält Quellenabgleich und Zuordnungsbeispiele. F07 modelliert technische Ziele mit eigener ID und n:m-Relation `supports` (Vorschlag mit Begründung, Quelle, Prüfstatus). Detailziele können für die UI unter mehreren offiziellen Zielen erscheinen, sind aber keine amtlichen Unterknoten. Ein verifiziertes Detailziel oder eine abgeschlossene Aufgabe verifiziert offizielle Ziele nicht automatisch. Die konkrete Mapping-Matrix, Kurations-/Freigaberolle und Weiterverwendung der Quelle bleiben offen.
