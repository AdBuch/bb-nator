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
- 2026-12-24 – **Fachlich entschieden (F11-C, Grundsatz):** Nachweisanforderungen richten sich nach konkreter Kompetenz und angestrebter Stufe. Kein globales fixes Minimum für alle Kompetenzen; ein geeigneter Nachweis kann bei einfachen Zielen genügen, höhere oder komplexere Anforderungen können mehrere unabhängige Beobachtungen erfordern. Konkrete Regeln pro Stufe und Kompetenz bleiben zur fachlichen Freigabe offen.
- 2026-12-24 – **Fachlich entschieden (Product Owner):** Standardlehrplan mit individuellen Anpassungen (C). Vordefinierte Soll-Stufen je Kompetenz und Semester; Berufsbildner können sie individuell anpassen. Offizielle Bildungsziele bleiben unverändert; Soll-Stufe und beobachtete Ist-Stufe sind getrennt. Konkrete Soll-Matrix, Freigabe-/Versionsregeln und Zuständigkeiten sind noch Vorschläge.
- **Noch offen:** genaue Nachweisarten und -qualitätsstandards je Stufe/Kompetenz; technische Unveränderlichkeit/Versionierung der Historie; Umgang mit ausbleibender Kenntnisnahme und Fristen; konkrete Bewertungskompetenzen/Zweitreview; finale Rubrikdefinition 0–4 als betriebliche Regel.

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

**Noch zu diskutieren:** konkrete Nachweisregeln und Historien-/Lernendenansicht (Vorschlag unten), Frist-/Eskalationsregel für ausstehende Kenntnisnahmen.

## Kompetenzabhängiger Nachweisstandard und Lernendenansicht (2026-12-24)

**Beschlossen:** Der Nachweisstandard unterscheidet Ziel und Stufe. **Die nachfolgenden Standardprofile, Historien- und UI-Regeln sind fachliche Vorschläge, nicht freigegebene Organisations- oder Datenschutzregeln.** Die Stufen sind interne Entwicklungsstufen.

| Stufe | Vorgeschlagenes Standardprofil | Beispiel: Unit-Tests |
| --- | --- | --- |
| 0 – nicht ausreichend belegt | Kein ausreichender Nachweis; keine automatische Aussage über fehlende Fähigkeit. Unbeurteilt vor erster Einschätzung separat kennzeichnen. | Noch keine überprüfbare Beobachtung |
| 1 – eng begleitet | Mindestens eine geeignete beobachtete Handlung, mit dokumentierter enger Anleitung. | Test mit Schritt-für-Schritt-Hilfe schreiben |
| 2 – mit gezielter Unterstützung | Ein geeignetes überprüftes Arbeitsergebnis oder eine dokumentierte Beobachtung; eigene Erklärung und benötigte Hilfe erfassen. | Tests zu bekannten Fällen mit einzelnen Hinweisen |
| 3 – weitgehend selbständig | Selbständig erarbeitetes Ergebnis mit Erklärung und Review; Wiederholung in einem anderen Kontext, falls Zielprofil dies verlangt. | Sinnvolle Tests inklusive Randfällen selbst schreiben und erklären |
| 4 – selbständig und reflektiert | Standardvorschlag: mehrere substantielle Beobachtungen in unterschiedlichen Situationen, mit begründeten Qualitäts-/Risiko-/Alternativentscheidungen; kompetenzabhängig konkretisieren. | Teststrategie transferieren, Grenzen erkennen und Alternativen begründen |

Ein Kompetenzprofil beschreibt je Stufe zulässige Nachweisarten, Qualitätskriterien, erforderliche Anzahl bzw. unterschiedliche Kontexte (falls nötig) und Begründungsanforderungen. Ein Artefakt darf mehrere Kompetenzen stützen, sofern jede Zuordnung separat begründet wird; mehrere Dateien derselben Tätigkeit sind nicht automatisch unabhängige Nachweise. Anzahl allein genügt nicht. Stufe 0 ist kein Nachweis-Mindestmengenfehler. Kein automatischer Stufenaufstieg oder Mittelwert. Erforderliche Nachweise müssen vom Mentor geprüft sein, bevor eine entsprechende Stufe fachlich bestätigt werden kann.

**Vorgeschlagene Nachweisarten:** Code/Artefakte und Doku (z.B. versionierter Commit/PR), Tests/Qualitätssicherung, Demo/Fachgespräch, datierte Mentorbeobachtung, Lernendenreflexion (allein in der Regel kein Beleg praktischer Ausführung). Für soziale/methodische Ziele können Beobachtung und Fachgespräch passender sein als Code. Externe Links nur mit zulässigem Zugriff; keine Pflicht zur Kopie interner Firmenartefakte ins Portal.

### Historie (Vorschlag)
- Pro Lernendem, Kompetenzziel und Katalogversion eine chronologische Liste bewerteter Meilensteine und Semesterstände; Entwurf, offen und beidseitig abgeschlossen klar unterscheiden.
- Revisionen referenzieren Vorgänger, Bewertungs-/Beobachtungsdatum, Rubrik-/Anforderungsstand, Nachweise, beide Einschätzungen samt Begründung, beide Kenntnisnahmen und Änderungsgrund. Korrektur oder Rückstufung erzeugt einen neuen Stand; frühere Stände werden nicht als aktuelle ausgegeben.
- Der letzte beidseitig abgeschlossene Mentorstand wird separat von der Selbsteinschätzung und einer laufenden Bewertung angezeigt; Abweichungen nicht mitteln. Fehlt ein abgeschlossener Stand, ausdrücklich so kennzeichnen.
- Semesterübersichten referenzieren die abgeschlossenen Revisionen zu einem Stichtag und zeigen offene Bewertungen getrennt. Keine stillschweigende Änderung früherer Semesterstände bei neuer Rubrik oder späterem Meilenstein.
- Aufbewahrung, Löschung, Umgang mit gelöschten Nachweisen, Einsichtsrechte weiterer Rollen und Ausnahmen bleiben in F03/F05 zur Freigabe offen; Historisierung ist kein unbegrenztes Aufbewahrungsversprechen.

### Lernendenansicht (Vorschlag für MVP)
- Kompetenzübersicht: gruppiert nach Bildungsplan und Semester, mit Zielstufe, letzter abgeschlossener Mentorbewertung, eigener Einschätzung und Status; nicht beurteilt / nicht belegt / offen separat darstellen. Keine Ranglisten und keine automatische Gesamtnote.
- Kompetenzdetail: verständlicher Stufentext, nächste Lernschritte, Anforderungen zur Zielstufe, zugeordnete Aufgaben und geprüfte/offene Nachweise; Lernende können passende Nachweise und Selbsteinschätzung einreichen.
- Chronologie je Kompetenz: Datum, Meilenstein, beide Werte und Gründe, Status der Kenntnisnahme und Nachweisreferenz. Sekundäre grafische Darstellung nur auf Basis tatsächlich bewerteter Stände; keine erfundenen Zwischenwerte.
- Beispiel: JUnit – Mentorstand 2/4, eigene Einschätzung 3/4, Ziel 3/4; offene Anforderung «Randfalltests selbständig begründen»; Unterschied und Gründe anzeigen, nicht als Konfliktfehler oder Durchschnitt 2,5.

### Zusätzliche Abnahmefälle (Vorschlag)
- Zwei Kompetenzen gleicher Zielstufe können verschiedene Nachweistypen und Mindestanforderungen haben; veraltete Regelstände bleiben historisch referenziert.
- Zwei Dateien derselben Tätigkeit erfüllen nicht automatisch eine Regel mit zwei unabhängigen Kontexten; ein Mentorreview prüft Qualität.
- Eine laufende Neubewertung ändert den letzten abgeschlossenen Stand nicht; eine abgeschlossene Rückstufung bleibt neben früheren Ständen nachvollziehbar.
- Lernende sehen nur die eigene autorisierte Historie; offene Kenntnisnahme ist sichtbar. Negative Zugriffs- und Korrekturtests sind Bestandteil der Abnahme.

**Nächste fachliche Entscheide:** Standardprofile und Kompetenzvarianten, Verantwortlichkeit und Versionierung der Profile, letzter abgeschlossener Stand vs. laufender Stand in der Übersicht, Historien-/Semesterumfang und UI-Abgrenzung.

## Soll-Stufen und Semesterplanung (2026-12-24)

**Beschlossen:** Standardlehrplan mit individuellen Anpassungen (C). Die Soll-Stufe wird pro Ziel und Semester geplant, nicht pauschal je Lehrjahr. F08 definiert den Plan und F06/F07 die Zielreferenzen; F11 liefert ausschliesslich die evidenzbasierte Ist-Bewertung. Eine individuelle Soll-Änderung erzeugt keine neue Ist-Bewertung und kann eine Pflichtziellücke nicht verschwinden lassen.

**Umsetzungsvorschlag:** Anzeige des Standard-Solls, individuellen Solls, letzten beidseitig abgeschlossenen Mentor-Ists, Selbsteinschätzung und offenen Bewertungen. Ist und Soll werden für dasselbe versionierte Ziel verglichen; ohne gültige Bewertung «nicht beurteilt», bei Stufe 0 «nicht ausreichend belegt», ohne planmässige Erwartung «noch nicht geplant», niemals als automatischer Misserfolg. Ein höheres Soll oder eine neu geplante Aufgabe führt ohne Nachweis nicht zum Stufenaufstieg. Eine vorzeitig belegte höhere Stufe bleibt erhalten. Am Semesterstichtag referenziert die Entwicklungsübersicht sowohl Planrevision als auch Bewertungsrevisionen; keine rückwirkende Änderung früherer Soll-/Ist-Stände. Siehe [F08](F08-lernplan.md#standardplan-und-individuelle-soll-stufen-2026-12-24).

**Offen:** konkrete Rubrik, Standard-Soll-Matrix, Regeln für Kompetenzprofile/Katalogüberleitung, Rollen und allfällige Zweitfreigaben sowie Datenschutz/Aufbewahrung.
