# F19 – Berufsfachschule und üK

| Release | Status | Schutzklassen | Abhängig von |
| --- | --- | --- | --- |
| v0.4 | Idee | B, D | [F07](F07-sieben-perspektiven.md) |

## Ziel
Schul- und üK-Module werden mit dem Plan abgestimmt, ohne offizielle Register zu ersetzen.

## User Stories
- Als Mentor sehe ich anstehende Schul- und üK-Module.
- Als Lernende/r erfasse ich Resultate, wenn ich sie teilen will.

## Umfang
- Manuelle Erfassung und Import, Unterscheidung gemeldet/verifiziert, Herkunft pro Eintrag.

## Nicht im Umfang
- Schnittstellen zu Schulsystemen (erst bei Freigabe)

## Akzeptanzkriterien
- Fehlende Werte heissen 'nicht geliefert', nicht 'schlecht'.

## Datenschutz
Noten sind Klasse D.

## Offene Fragen
- keine

## Entscheide
<!-- Datum – Entscheid – wer -->
- —

## Quellen
- PRODUCT_VISION.md


## Vorweggenommene öffentliche Planungsreferenz (v0.2)
Die relevante Schule ist gemäss Product Owner die **BBW Berufsbildungsschule Winterthur**, nicht die TBZ Zürich. Der Ausbildungs-Kompass verwendet den [aktuell publizierten BBW-Modulplan](https://bbw.ch/wp-content/uploads/2024/11/Modulplaene-Applikationsentwickler-2026-V1.pdf) (verlinkt auf der [BBW-Berufsseite](https://bbw.ch/berufslehre/informatik/applikationsentwickler-in-efz/), visuell geprüft 19.12.2026). Alle vier Seiten: 2023–27 v4, 2024–28 v3, 2025–29 v2, 2026–30 v1; jeweils 28.04.2026. Die 24 IK-Modulnummern und sieben ÜK-Referenzen sind nach Lehrjahr bzw. Semesterpaar gruppiert, nicht einem festen Semester zugeordnet. Die BBW weist ausdrücklich auf Verschiebungen innerhalb des Schuljahres hin. Die UI erlaubt explizite Referenzauswahl; Voreinstellung neuester Plan, keine automatische Kohortenbindung. Kurze eigene Navigationslabels, keine amtlichen Volltexte, keine tatsächlichen Termine, Zuteilungen, Noten oder Kompetenzbewertungen. Die TBZ-Referenz wurde aus der Ansicht entfernt.
Noch offen: produktive Kohortenbindung, fachlich geprüfte Modul-Leistungsziel-Verknüpfungen, individuelle Stundenpläne und ÜK-Zuteilungen, Resultate und Produktivrollen.

## Konfigurierbarer Demo-Plan
Pro Demo-Lernendem wird eine explizite BBW-Planversion gespeichert; fiktive Seed-Profile nutzen 2024 und 2026. Berufsbildner-Demo kann individuelle Schul-/ÜK-Module einem Planungssemester zuordnen oder zur Referenz zurücksetzen. Originalverteilung bleibt unverändert, Abweichungen separat beschriftet. Atomare Revision und Mandanten-RLS, keine echte Rollenfreigabe oder Personen-/Schuldaten. Lernenden-Kompass zeigt die gespeicherte Version schreibgeschützt; andere Referenzen sind nur Vorschau. Keine tatsächliche Kursbuchung oder Leistung.
