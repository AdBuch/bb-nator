# F11 – Nachweise und Kompetenzbewertung

| Release | Status | Schutzklassen | Abhängig von |
| --- | --- | --- | --- |
| v0.2 – v0.6 | Spezifiziert | B | [F10](F10-aufgaben-assistent.md) |

## Ziel
Erledigte Aufgaben liefern mögliche Nachweise; erst der Mentor bewertet die Kompetenz.

## User Stories
- BB-05: Als Mentor prüfe ich Nachweise und erfasse eine Kompetenzstufe mit Begründung.

## Umfang
- Nachweisstatus: Fehlt / Eingereicht / Geprüft / Verifiziert / Nacharbeit.
- Kompetenzstufe 0–4 mit Bewerter, Datum, Nachweis, Zielstufe und Sicherheit.
- Zielstatus: nicht geplant / geplant / geübt / belegt / verifiziert.

## Nicht im Umfang
- Automatische Verifikation aus Aufgabenstatus

## Akzeptanzkriterien
- Aufgabe 'Erledigt' setzt kein Ziel auf 'verifiziert'.

## Datenschutz
Bewertungen: Mentor ist Autor, Lernende/r ist betroffene Person mit vollem Leserecht.

## Offene Fragen
- Definition jeder Stufe 0–4 und wer welche Stufe setzen darf.

## Entscheide
<!-- Datum – Entscheid – wer -->
- 2026-11-24 – **Fachlich entschieden:** Aufgabenfeedback und Kompetenzbewertung sind getrennte Vorgänge. Aufgabenfeedback enthält aufgabenspezifisch auswählbare Kriterien mit qualitativen Werten `erfüllt / teilweise erfüllt / Verbesserungsbedarf / nicht bewertet`, erläuternde Kommentare und eine **separate beobachtete Selbständigkeit 0–4**. Kein automatischer Kompetenzstufen-Transfer.
- 2026-12-23 – **Fachlich entschieden:** Lernende geben zuerst eine eigene Selbsteinschätzung mit Begründung und Nachweisen ab; der zuständige Mentor erstellt eine unabhängige Einschätzung. **Beide bestätigen die Kenntnisnahme**, um den gemeinsamen Bewertungsprozess abzuschliessen. **Übereinstimmung der Stufen ist nicht erforderlich**; abweichende Meinungen bleiben sichtbar, unverändert dokumentiert und können im Gespräch erläutert werden. Die fachliche Mentorbeurteilung bleibt als solche gekennzeichnet, sie ist keine automatisch vereinbarte oder amtliche Note.
- 2026-12-23 – **Fachlich entschieden:** Kompetenzbewertungen erfolgen **laufend bei relevanten Meilensteinen** und werden **einmal pro Semester konsolidiert**. Nicht jede erledigte Aufgabe erfordert eine Neubewertung.
- **Noch offen:** Nachweisarten und -qualitätsstandards; technische Unveränderlichkeit/Versionierung der Historie; Umgang mit ausbleibender Kenntnisnahme und Fristen; konkrete Bewertungskompetenzen/Zweitreview; finale Rubrikdefinition 0–4 als betriebliche Regel.

## Quellen
- BB_COCKPIT.md §4

## Präzisierung: von Tätigkeit zu Kompetenz (2026-11-23)

Ein Ticketstatus, bestandene Pipeline, Fokuszeit oder Quizpunktzahl ist **noch kein** Kompetenznachweis. Zwischen Ziel, Aufgabe, eingereichtem Artefakt, mentor-geprüftem Nachweis und einer pädagogischen Bewertung bestehen getrennte Zustände.

**Interne Entwicklungsrubrik 0–4 (Vorschlag, vor Einsatz formell zu beschliessen):**
0 = noch keine beobachtbaren Nachweise; 1 = unter enger Anleitung; 2 = mit gezielter Unterstützung; 3 = weitgehend selbständig und kann Entscheidungen erklären; 4 = selbständig, sicher und kann Qualität/Alternativen kritisch beurteilen. Diese Skala ist **keine offizielle QV-Note**.

- Jede Einschätzung enthält Ziel, beobachtete Aufgabe, Artefakt/Demo, Bewerter, Datum, Begründung, eventuell nächstes Förderziel; Lernende können begründet widersprechen oder eine Ergänzung einreichen.
- Automatische Fremdsystemverweise kommen zunächst als **potenzielle** Evidenz, nicht als Abschlussentscheidung.
- Statistiken zeigen immer **verifizierte Ziele / anwendbare Pflichtziele**, separat geplante und geübte Ziele; nicht ein undurchsichtiger Gesamtscore.
- **Akzeptanz:** Ein Jira-Ticket wechselt auf Done, der Lernzielstatus bleibt 'nicht verifiziert', bis berechtigter Mentor bewusst prüft. Berechtigungsgrenzen und Verifizierung ohne Begründung werden negativ getestet.

## Vorschlag zur fachlichen MVP-Freigabe (2026-11-23)

Die vorgeschlagene [interne 0–4-Rubrik mit beobachtbaren Kriterien und Evidenzworkflow](../requirements/RELEASE_0_2_MVP_APPROVAL_PROPOSAL.md#2-f11--entwicklungsstufen-04-interne-rubrik-vorschlag) unterscheidet **0 = nicht ausreichend belegt** von fehlender Fähigkeit. Stufen sind ausdrücklich weder amtliche QV-Noten noch automatisch aus Tasks, Zeit oder XP ableitbar. Bewertungsrechte, Belegstandard und Freigabe sind **noch zu entscheiden**.

## Bewertungsworkflow nach fachlichen Entscheiden (Stand 2026-12-23)

### Zwei getrennte Bewertungsobjekte
- **TaskFeedback:** Aufgaben-/Bearbeitungs-ID, ausgewählte Kriterien, pro Kriterium `ERFUELLT`, `TEILWEISE_ERFUELLT`, `VERBESSERUNGSBEDARF` oder `NICHT_BEWERTET`, Kommentar, beobachtete Selbständigkeit `0..4` oder `nicht beobachtbar`, Autor, Zeitpunkt, optionale Lernendenreflexion. Die Auswahl ist flexibel je Aufgabentyp. `nicht bewertet` zählt **nicht** als Mangel.
- **CompetenceAssessment:** Lernender, konkretes Kompetenzziel samt Katalogversion, Selbsteinschätzung `0..4`, unabhängige Mentorbewertung `0..4`, verknüpfte Nachweise, je eine eigene Begründung, nächster Lernschritt, Datum/Meilenstein sowie zwei separate Bestätigungen. Keine automatische Mittelung, Gewichtung oder Score-Berechnung.

### Zustände (technischer Umsetzungsvorschlag, Statusnamen noch nicht beschlossen)
1. `SELF_ASSESSED`: Lernende erfassen ihre Einschätzung und referenzierte Nachweise; sie können vor dem Einreichen Entwürfe ändern.
2. `MENTOR_ASSESSED`: Berechtigter zugeordneter Mentor nimmt unabhängige Beurteilung vor; die Selbsteinschätzung wird nicht überschrieben.
3. `DISCUSSION`: beide Bewertungen werden verglichen, gegebenenfalls kommentiert; Abweichungen müssen **nicht** auf eine einheitliche Stufe reduziert werden.
4. `ACK_PENDING`: beide bestätigen je einzeln, dass die Rückmeldungen zur Kenntnis genommen und besprochen wurden. Kenntnisnahme ist **kein** Einverständnis mit der fremden Stufe.
5. `CLOSED`: beide Kenntnisnahmen vorhanden. Die dokumentierte Mentorbewertung und die Selbsteinschätzung bleiben als zwei Werte bestehen.

**Bei Uneinigkeit:** Abweichung mit beiden Begründungen und allfälliger ergänzender Stellungnahme speichern. Ein geschlossenes Gespräch bestätigt die Durchführung, nicht zwingend einen gemeinsamen numerischen Wert. **Bei fehlender zweiter Bestätigung bleibt die Bewertung offen**; Erinnerung, Eskalation und etwaige Ausnahmen sind fachlich noch zu entscheiden, keinesfalls stillschweigend automatisieren.

### Bewertungsrhythmus und Verlauf
- Nach einer Aufgabe: kurzes, flexibles TaskFeedback; es ist kein neuer Kompetenzentscheid erforderlich.
- Bei **relevantem Meilenstein / ausreichendem neuem Nachweis**: neue CompetenceAssessment-Version mit erneuter Selbsteinschätzung, Mentorbewertung und beiden Kenntnisnahmen.
- **Pro Semester**: konsolidierte Entwicklungsübersicht mit Quell-/Versionenständen und dem jüngsten bestätigten Bewertungsstand je Kompetenz; nicht belegte Ziele separat kennzeichnen. Bildungsbericht-Generierung bleibt F23.
- Frühere Bewertungen, Beobachtungen, Nachweise, Begründungen, Bestätigungen und Abweichungen **nicht stillschweigend überschreiben**. Änderungen durch neue historisierte Revision mit Actor, Datum und Grund.
- Beteiligte dürfen nur ihre eigene Einschätzung und Kenntnisnahme ausstellen; fremde Rollen/Mandanten und unzugeordnete Mentoren sind ausgeschlossen. Die Lernenden können die eigene Historie lesen.

### Neue F11-Akzeptanzfälle
1. Eine abgeschlossene Aufgabe mit positivem Feedback verändert den Kompetenzstand **nicht automatisch**.
2. Individuelle Kriterien können auf `NICHT_BEWERTET` stehen, ohne dass der Durchschnitt oder das Urteil automatisch negativ wird.
3. Die Selbständigkeit 0–4 im TaskFeedback ist **nicht** dieselbe Stufe wie die zielbezogene Kompetenzbewertung 0–4.
4. Lernende und Mentor geben verschiedene Stufen ab; beide dokumentieren ihre Begründungen; **beide können Kenntnisnahme bestätigen und die Bewertung schliessen**, ohne die Divergenz zu löschen.
5. Nur eine Bestätigung vorhanden → **offen**, keine Anzeige als beidseitig abgeschlossen.
6. Neuer Meilenstein erzeugt neue Revision; älterer Stand und Semesterübersicht bleiben historisch nachvollziehbar.
7. Unzugeordneter Mentor, fremde Person oder fremder Tenant darf keine Einschätzungen oder Kenntnisnahmen abgeben.

**Noch zu diskutieren:** evidenztaugliche Nachweisarten (Code, Reviews, Tests, Demos, Reflexion, Beobachtung), notwendige Mindestbelege, die für die jeweilige Lernphase sinnvolle Historienansicht und die Frist-/Eskalationsregel für ausstehende Kenntnisnahmen.
