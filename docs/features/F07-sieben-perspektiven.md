# F07 – Sieben Perspektiven und Zielmodell

| Release | Status | Schutzklassen | Abhängig von |
| --- | --- | --- | --- |
| v0.2 | Synthetischer individueller Plan implementiert; produktive Rollen und versionierte Beziehungen offen | B | [F06](F06-bivo-import.md) |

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

## Demo-Inkrement
Sechs ergänzende Perspektiven pro fiktiver Person, zusätzlich zu BiVo. Ziele können erstellt, revidiert und archiviert werden, mit optionalem BiVo-Referenzlink und Planungsdatum. Persönliche Ziele starten als Vorschlag. Schule/üK zeigen künftige eingegebene Demo-Planungsdaten, keine echten Termine, Resultate oder Noten. Optimistische Revision und RLS; echte Rollen/Zuordnungen bleiben gesperrt. Keine Kompetenzbewertung. Weitere n:m-Beziehungen, produktive Sichtbarkeit und Kohorten-Versionierung sind noch offen.
