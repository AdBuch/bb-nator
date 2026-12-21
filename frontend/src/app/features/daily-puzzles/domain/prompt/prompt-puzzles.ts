import { PromptCriterion, PromptPuzzle } from './prompt-check';

/*
 * Muster laufen auf normalisiertem Text: Kleinbuchstaben, ä/ö/ü als ae/oe/ue, ß als ss.
 * Alle Personen, Firmen und Daten sind erfunden.
 */

const FORMAT: PromptCriterion = {
  label: 'Ausgabeformat', why: 'Ohne Formatvorgabe entscheidet die KI selbst – oft zu lang oder schwer weiterzuverwenden.',
  anyOf: ['tabelle', 'liste', 'stichpunkt', 'aufzaehlung', 'json', 'markdown', 'codeblock', 'nummeriert', 'schritt', 'absaetze?', '\\d+ (saetze|saetzen|zeilen|punkte|punkten|woerter|woertern)', 'format'],
};
const AUDIENCE: PromptCriterion = {
  label: 'Zielgruppe', why: 'Wer die Antwort liest, bestimmt Fachtiefe und Wortwahl.',
  anyOf: ['lernende', 'lernender', 'lehrling', 'anfaenger', 'einsteiger', 'berufsbildner', 'zielgruppe', 'informatiker(in)? efz', '\\d\\. lehrjahr', 'lehrjahr', 'ohne vorwissen', 'laien'],
};
const HONESTY: PromptCriterion = {
  label: 'Unsicherheit zulassen', why: 'Eine KI erfindet sonst plausible, aber falsche Antworten. Erlaube ausdrücklich „weiss ich nicht“ oder Rückfragen.',
  anyOf: ['unsicher', 'nicht sicher', 'nicht erfinden', 'erfinde nichts', 'nichts erfinden', 'keine erfundenen', 'rueckfrage', 'frag (mich )?nach', 'nachfragen', 'wenn (dir )?(etwas|informationen?|angaben) fehl', 'kennzeichne', 'markiere'],
};
const LIMIT: PromptCriterion = {
  label: 'Umfang begrenzen', why: 'Eine Längenvorgabe zwingt zur Konzentration auf das Wichtige.',
  anyOf: ['hoechstens', 'maximal', 'max\\.? ?\\d', 'nicht mehr als', 'kurz', 'knapp', 'hoechstens', '\\d+ (saetze|saetzen|zeilen|woerter|woertern|punkte|punkten)'],
};
const NO_SOLUTION: PromptCriterion = {
  label: 'Lernen statt Lösung', why: 'Wer nur die fertige Lösung bekommt, lernt wenig. Verlange Hinweise oder Erklärungen statt Komplettcode.',
  anyOf: ['keine (fertige|komplette|vollstaendige)', 'nicht (die )?(fertige|komplette|ganze) loesung', 'ohne (die )?loesung', 'nur (einen )?hinweis', 'hinweise?', 'tipps?', 'selbst (loesen|herausfinden|korrigieren)'],
};
const need = (label: string, why: string, ...anyOf: string[]): PromptCriterion => ({ label, why, anyOf });

export const PROMPT_PUZZLES: PromptPuzzle[] = [
  // ---------------------------------------------------------------- Grundlagen
  {
    id: 1, level: 1, topic: 'Grundlagen', title: 'Code erklären lassen',
    story: 'Du verstehst eine Methode im Projekt nicht. Du möchtest sie dir von einer KI erklären lassen.',
    goal: 'Schreibe einen Prompt, der den Code mitgibt, sagt, für wen die Erklärung ist, und ein Format vorgibt.',
    material: 'public int sumEven(List<Integer> values) {\n  return values.stream().filter(v -> v % 2 == 0).mapToInt(Integer::intValue).sum();\n}',
    criteria: [need('Code mitgegeben', 'Ohne den Code kann die KI nur raten.', 'sumeven', 'filter\\(v'), AUDIENCE, FORMAT],
    example: 'Ich bin Lernender im 1. Lehrjahr (Informatiker EFZ) und kenne Java-Schleifen, aber noch keine Streams. Erkläre mir diese Methode Schritt für Schritt in einer nummerierten Liste und sage am Ende in einem Satz, was sie zurückgibt:\n\npublic int sumEven(List<Integer> values) { return values.stream().filter(v -> v % 2 == 0).mapToInt(Integer::intValue).sum(); }',
    hints: ['Füge den Code direkt in den Prompt ein.', 'Sag, was du schon kannst (z. B. Lehrjahr, Vorwissen).', 'Wünsche dir ein Format, z. B. eine nummerierte Liste.'],
  },
  {
    id: 2, level: 1, topic: 'Grundlagen', title: 'Fehlermeldung verstehen',
    story: 'Beim Start der Anwendung erscheint eine Fehlermeldung. Du willst wissen, was sie bedeutet und wo du suchen sollst.',
    goal: 'Gib die Fehlermeldung, deine Umgebung und dein Ziel an. Verlange eine kurze Antwort.',
    material: 'org.postgresql.util.PSQLException: Connection to localhost:5432 refused.',
    criteria: [
      need('Fehlermeldung mitgegeben', 'Der genaue Wortlaut ist der wichtigste Hinweis.', 'psqlexception', 'connection to localhost:5432 refused', 'connection (to )?.*refused'),
      need('Umgebung beschrieben', 'Ob Docker, lokal oder Server – die Ursache hängt davon ab.', 'docker', 'compose', 'spring', 'java', 'lokal', 'postgres(ql)?'),
      LIMIT,
    ],
    example: 'Meine Spring-Boot-Anwendung (Java 21) läuft lokal, PostgreSQL startet über docker compose. Beim Start kommt: "org.postgresql.util.PSQLException: Connection to localhost:5432 refused." Erkläre kurz, was die Meldung bedeutet, und nenne höchstens 3 mögliche Ursachen als Liste, die ich prüfen kann.',
    hints: ['Kopiere die Fehlermeldung wörtlich.', 'Wie startest du die Datenbank?', 'Begrenze die Antwort, z. B. „höchstens 3 Ursachen“.'],
  },
  {
    id: 3, level: 1, topic: 'Grundlagen', title: 'Commit-Nachricht',
    story: 'Du hast die Validierung im Anmeldeformular ergänzt und brauchst eine gute Commit-Nachricht.',
    goal: 'Beschreibe die Änderung und verlange das Format, das euer Team nutzt (z. B. Conventional Commits, Betreff ≤ 50 Zeichen).',
    criteria: [
      need('Änderung beschrieben', 'Die KI kennt deinen Diff nicht.', 'validierung', 'anmeldeformular', 'login', 'formular'),
      need('Team-Konvention', 'Jedes Team hat eigene Regeln für Commit-Nachrichten.', 'conventional', 'feat:', 'fix:', 'imperativ', 'betreff', '50 zeichen', 'konvention'),
      LIMIT,
    ],
    example: 'Schreibe eine Commit-Nachricht im Format Conventional Commits. Betreff im Imperativ, höchstens 50 Zeichen. Änderung: Im Anmeldeformular prüfen wir jetzt, dass die E-Mail-Adresse gültig ist und das Feld Passwort nicht leer ist; Fehler werden unter dem Feld angezeigt.',
    hints: ['Beschreibe, was du geändert hast und warum.', 'Nenne die Konvention, z. B. Conventional Commits.'],
  },
  {
    id: 4, level: 1, topic: 'Grundlagen', title: 'Zusammenfassen',
    story: 'Du hast einen langen Artikel über REST-APIs gelesen und willst eine Zusammenfassung für deine Lernnotizen.',
    goal: 'Verlange eine Zusammenfassung für dein Lernjournal mit klarer Länge und Struktur.',
    criteria: [
      need('Thema genannt', 'Die KI soll wissen, worum es geht.', 'rest', 'api'),
      need('Zweck genannt', 'Für Lernnotizen braucht es andere Schwerpunkte als für eine Präsentation.', 'lernjournal', 'lernnotiz', 'notizen', 'pruefung', 'repetition', 'lernen'),
      FORMAT, LIMIT,
    ],
    example: 'Fasse den folgenden Artikel über REST-APIs für mein Lernjournal zusammen. Zielgruppe: ich selbst, 2. Lehrjahr. Höchstens 5 Stichpunkte, danach 3 Begriffe, die ich nachschlagen sollte. [Artikeltext hier einfügen]',
    hints: ['Wofür brauchst du die Zusammenfassung?', 'Gib Länge und Form vor, z. B. 5 Stichpunkte.'],
  },
  {
    id: 5, level: 2, topic: 'Grundlagen', title: 'Rolle und Aufgabe',
    story: 'Du bereitest dich auf ein Fachgespräch über HTTP-Statuscodes vor und willst abgefragt werden.',
    goal: 'Gib der KI eine Rolle (z. B. Prüfer), beschreibe den Ablauf und verlange, dass sie auf deine Antworten wartet.',
    criteria: [
      need('Rolle', 'Eine Rolle legt Ton und Vorgehen fest.', 'du bist', 'als (pruefer|pruefende|experte|lehrperson|berufsbildner)', 'rolle', 'spiel(e|st)? (eine?n? )?'),
      need('Thema', 'Worüber soll abgefragt werden?', 'statuscode', 'http'),
      need('Ablauf: eine Frage nach der anderen', 'Sonst bekommst du alle Fragen samt Antworten auf einmal.', 'eine frage', 'nacheinander', 'warte', 'nach jeder antwort', 'einzeln'),
    ],
    example: 'Du bist Prüfer im Qualifikationsverfahren Informatiker EFZ. Frage mich zu HTTP-Statuscodes ab: Stelle eine Frage nach der anderen und warte auf meine Antwort. Gib nach jeder Antwort kurz Feedback und erst nach 5 Fragen eine Gesamteinschätzung.',
    hints: ['Beginne mit „Du bist …“.', 'Sag, dass die KI nach jeder Frage auf dich warten soll.'],
  },
  {
    id: 6, level: 2, topic: 'Grundlagen', title: 'Beispiele zeigen',
    story: 'Du brauchst Testnamen im Stil eures Projekts. Ein Beispiel zeigt mehr als jede Beschreibung.',
    goal: 'Gib mindestens ein Beispiel für den gewünschten Stil mit (Few-Shot) und beschreibe, wofür neue Namen entstehen sollen.',
    material: 'Beispiel aus dem Projekt: rejectsLoginWhenAccountIsDeactivated()',
    criteria: [
      need('Beispiel mitgegeben', 'Ein konkretes Beispiel ist die präziseste Stilvorgabe.', 'rejectslogin', 'beispiel'),
      need('Gegenstand der neuen Namen', 'Wofür sollen Namen entstehen?', 'passwort', 'registrierung', 'warenkorb', 'profil', 'methode', 'faelle', 'testfaelle'),
      FORMAT,
    ],
    example: 'Unsere JUnit-Tests heissen so: rejectsLoginWhenAccountIsDeactivated(). Schlage im gleichen Stil 5 Testnamen für die Methode changePassword vor (falsches altes Passwort, zu kurzes neues Passwort, gleiches Passwort, Erfolg, gesperrtes Konto). Gib sie als Liste aus, ohne Code.',
    hints: ['Kopiere ein echtes Beispiel aus dem Projekt in den Prompt.', 'Nenne die Fälle, für die du Namen brauchst.'],
  },
  {
    id: 7, level: 2, topic: 'Grundlagen', title: 'Nicht erfinden',
    story: 'Du fragst nach einer Konfigurationsoption von Spring Boot. Die KI soll nichts erfinden.',
    goal: 'Frage konkret und erlaube ausdrücklich „weiss ich nicht“. Bitte um einen Hinweis, wo du es nachprüfen kannst.',
    criteria: [
      need('Konkrete Frage', 'Je genauer die Frage, desto prüfbarer die Antwort.', 'spring', 'property', 'konfiguration', 'application\\.(yml|properties)'),
      HONESTY,
      need('Nachprüfbarkeit', 'Du solltest jede Angabe selbst prüfen können.', 'dokumentation', 'quelle', 'nachpruef', 'nachschlagen', 'link', 'offiziell'),
    ],
    example: 'Welche Property in application.yml legt bei Spring Boot 3 das Session-Timeout fest? Wenn du dir nicht sicher bist, sag das ausdrücklich und erfinde keinen Namen. Nenne mir, in welchem Abschnitt der offiziellen Dokumentation ich das nachprüfen kann.',
    hints: ['Schreib: „Wenn du dir nicht sicher bist, sag das.“', 'Frag, wo du die Antwort selbst nachprüfen kannst.'],
  },
  // ---------------------------------------------------------------- Lernen
  {
    id: 8, level: 1, topic: 'Lernen', title: 'Hinweis statt Lösung',
    story: 'Deine Schleife gibt einen Wert zu wenig aus. Du willst den Fehler selbst finden – nur mit einem Schubs.',
    goal: 'Gib den Code mit und verlange ausdrücklich keine fertige Lösung, sondern einen Hinweis.',
    material: 'for (int i = 1; i < 10; i++) {\n  System.out.println(i);\n} // soll 1 bis 10 ausgeben',
    criteria: [need('Code mitgegeben', 'Ohne Code kein gezielter Hinweis.', 'i < 10', 'println', 'for \\(int'), NO_SOLUTION, need('Erwartung genannt', 'Was soll passieren, was passiert?', '1 bis 10', 'soll', 'erwart')],
    example: 'Meine Schleife soll 1 bis 10 ausgeben, gibt aber nur bis 9 aus: for (int i = 1; i < 10; i++) { System.out.println(i); }. Gib mir bitte keine fertige Lösung, sondern nur einen Hinweis, wo ich schauen soll. Ich will den Fehler selbst korrigieren.',
    hints: ['Sag, was passieren soll und was passiert.', 'Schreib ausdrücklich: „keine fertige Lösung, nur einen Hinweis“.'],
  },
  {
    id: 9, level: 2, topic: 'Lernen', title: 'Quiz für die Prüfung',
    story: 'Nächste Woche ist der Test im Modul 164 „Datenbanken erstellen“. Du willst dich mit Fragen vorbereiten.',
    goal: 'Verlange Quizfragen zu einem klar umrissenen Thema mit Schwierigkeitsgrad und Lösungen erst am Schluss.',
    criteria: [
      need('Thema eingegrenzt', 'Ein klares Thema verhindert Fragen zu allem Möglichen.', 'normalform', 'fremdschluessel', 'join', 'datenbank', 'modul 164', 'sql'),
      need('Anzahl und Schwierigkeit', 'So kannst du gezielt üben.', '\\d+ fragen', 'schwierig', 'leicht', 'mittel', 'niveau'),
      need('Lösungen getrennt', 'Sonst liest du die Lösung, bevor du überlegst.', 'loesung.{0,25}(schluss|ende)', 'erst am (schluss|ende)', 'loesungen? separat', 'loesungen? getrennt', 'erst danach'),
    ],
    example: 'Erstelle 8 Quizfragen zu Fremdschlüsseln, JOINs und der 3. Normalform für Lernende im 2. Lehrjahr (Modul 164). Mischung aus leicht und mittel, Multiple Choice mit 4 Antworten. Die Lösungen bitte erst am Schluss in einer Tabelle.',
    hints: ['Grenze das Thema ein (z. B. Normalformen, JOINs).', 'Lösungen erst am Ende – sonst schummelt das Auge.'],
  },
  {
    id: 10, level: 2, topic: 'Lernen', title: 'Konzept mit Analogie',
    story: 'Du verstehst nicht, wozu ein Index in einer Datenbank gut ist.',
    goal: 'Bitte um eine Erklärung mit einer Alltagsanalogie für dein Niveau und um ein kleines Beispiel.',
    criteria: [
      need('Konzept genannt', 'Was genau soll erklärt werden?', 'index'),
      need('Analogie verlangt', 'Vergleiche aus dem Alltag machen abstrakte Ideen greifbar.', 'analogie', 'vergleich', 'alltag', 'wie ein'),
      AUDIENCE,
      need('Beispiel verlangt', 'Ein konkretes Beispiel prüft, ob du es verstanden hast.', 'beispiel'),
    ],
    example: 'Erkläre mir als Lernende im 1. Lehrjahr, wozu ein Index in einer Datenbank gut ist. Nutze eine Analogie aus dem Alltag (z. B. ein Buch) und zeige danach ein kleines SQL-Beispiel mit CREATE INDEX. Höchstens 8 Sätze.',
    hints: ['Wünsche dir einen Vergleich aus dem Alltag.', 'Sag, auf welchem Niveau du bist.'],
  },
  {
    id: 11, level: 3, topic: 'Lernen', title: 'Lernplan für zwei Wochen',
    story: 'Du willst in zwei Wochen die Grundlagen von Docker lernen, neben der Arbeit, etwa 30 Minuten pro Tag.',
    goal: 'Gib Ziel, Zeitrahmen, verfügbare Zeit, Vorwissen und gewünschtes Format an.',
    criteria: [
      need('Lernziel', 'Was willst du am Ende können?', 'docker', 'container'),
      need('Zeitrahmen und Zeitbudget', 'Ein Plan ohne Zeitbudget ist nicht umsetzbar.', 'zwei wochen', '2 wochen', '14 tage', '\\d+ minuten', 'pro tag'),
      need('Vorwissen', 'Damit der Plan nicht bei null oder zu weit oben beginnt.', 'vorwissen', 'kenne', 'kann (schon|bereits)', 'noch nie', 'anfaenger', 'grundlagen'),
      FORMAT,
    ],
    example: 'Erstelle mir einen Lernplan für Docker-Grundlagen: 2 Wochen, je 30 Minuten pro Tag, nur werktags. Vorwissen: Ich kenne die Linux-Kommandozeile, habe Docker aber noch nie benutzt. Ziel: ein eigenes Image bauen und mit docker compose eine App mit Datenbank starten. Format: Tabelle mit Tag, Thema und einer kleinen Übung.',
    hints: ['Nenne Dauer und Minuten pro Tag.', 'Was kannst du schon?', 'Wünsche dir eine Tabelle.'],
  },
  // ---------------------------------------------------------------- Code
  {
    id: 12, level: 2, topic: 'Code', title: 'Unit-Tests anfordern',
    story: 'Du hast eine Methode zur Berechnung von Lehrjahren geschrieben und willst Testfälle.',
    goal: 'Gib den Code, das Test-Framework und die Randfälle an, die abgedeckt werden sollen.',
    material: 'static int learningYear(int semester) {\n  if (semester < 1 || semester > 8) throw new IllegalArgumentException();\n  return (semester + 1) / 2;\n}',
    criteria: [
      need('Code mitgegeben', 'Die Tests müssen zum echten Code passen.', 'learningyear', '\\(semester \\+ 1\\) / 2'),
      need('Framework genannt', 'JUnit 4, JUnit 5 und TestNG sehen verschieden aus.', 'junit', 'assertj', 'testng', 'vitest', 'jest'),
      need('Randfälle', 'Gerade an den Grenzen verstecken sich Fehler.', 'randfall', 'randfaelle', 'grenz', '\\b0\\b', '\\b9\\b', 'ungueltig', 'exception'),
    ],
    example: 'Schreibe JUnit-5-Tests für diese Methode: static int learningYear(int semester) { if (semester < 1 || semester > 8) throw new IllegalArgumentException(); return (semester + 1) / 2; }. Decke die Randfälle 0, 1, 2, 8 und 9 ab und prüfe die Exception mit assertThrows. Ein Test pro Fall, sprechende Testnamen.',
    hints: ['Welches Framework nutzt ihr?', 'Nenne die Grenzen: kleinster und grösster gültiger Wert, je einer daneben.'],
  },
  {
    id: 13, level: 3, topic: 'Code', title: 'Refactoring mit Grenzen',
    story: 'Eine Methode ist 80 Zeilen lang. Du willst sie lesbarer machen, aber das Verhalten darf sich nicht ändern.',
    goal: 'Verlange ein Refactoring mit klaren Grenzen: gleiches Verhalten, keine neuen Bibliotheken, Begründung der Schritte.',
    criteria: [
      need('Verhalten bleibt gleich', 'Ein Refactoring ändert nur die Struktur, nicht das Verhalten.', 'verhalten (bleibt|darf sich nicht|unveraendert|gleich)', 'gleiches verhalten', 'nicht (am )?verhalten', 'ohne (das )?verhalten'),
      need('Grenzen gesetzt', 'Ohne Grenzen baut die KI gerne alles neu.', 'keine (neuen|zusaetzlichen) (bibliothek|abhaengigkeit|library)', 'keine bibliothek', 'nur (lesbarkeit|struktur)', 'signatur bleibt', 'oeffentliche schnittstelle'),
      need('Begründung', 'So lernst du, warum ein Schritt sinnvoll ist.', 'begruend', 'erklaer', 'warum'),
    ],
    example: 'Refactore die folgende Java-Methode für bessere Lesbarkeit. Das Verhalten darf sich nicht ändern, die öffentliche Signatur bleibt gleich und es kommen keine neuen Bibliotheken dazu. Teile sie in kleine, benannte Methoden auf und begründe jeden Schritt in einem Satz. [Methode hier einfügen]',
    hints: ['Schreib ausdrücklich: „Das Verhalten darf sich nicht ändern.“', 'Verbiete neue Bibliotheken.'],
  },
  {
    id: 14, level: 3, topic: 'Code', title: 'Code-Review anfragen',
    story: 'Bevor du deinen Pull Request öffnest, willst du eine zweite Meinung zu deinem Controller.',
    goal: 'Gib an, worauf das Review achten soll (z. B. Sicherheit, Lesbarkeit), und wie die Befunde aussehen sollen.',
    criteria: [
      need('Prüfkriterien', 'Ein Review ohne Fokus wird oberflächlich.', 'sicherheit', 'lesbarkeit', 'fehlerbehandlung', 'validierung', 'performance', 'tests?'),
      need('Befunde priorisiert', 'So weisst du, was zuerst zu tun ist.', 'prior', 'schweregrad', 'wichtig(ste|keit)', 'kritisch', 'p0|p1|p2'),
      FORMAT,
    ],
    example: 'Reviewe diesen Spring-Controller wie ein erfahrener Entwickler. Achte auf Sicherheit (Eingabevalidierung, Berechtigungen), Fehlerbehandlung und Lesbarkeit. Gib die Befunde als Tabelle mit Schweregrad (kritisch/mittel/klein), Zeile, Problem und Verbesserungsvorschlag aus. Keine Stilfragen, die ein Formatter löst. [Code hier einfügen]',
    hints: ['Worauf soll geachtet werden?', 'Verlange eine Priorisierung der Befunde.'],
  },
  {
    id: 15, level: 3, topic: 'Code', title: 'Regulärer Ausdruck',
    story: 'Du brauchst einen regulären Ausdruck für Schweizer Postleitzahlen (vierstellig, 1000–9999).',
    goal: 'Beschreibe genau, was passen soll und was nicht, und verlange Testbeispiele.',
    criteria: [
      need('Positive Beispiele', 'Was soll passen?', '1000', '9999', '8001', '3011', 'passen soll'),
      need('Negative Beispiele', 'Was darf nicht passen? Sonst ist der Ausdruck oft zu grosszuegig.', '0999', '10000', 'nicht passen', 'darf nicht', 'ungueltig', 'buchstaben'),
      need('Sprache/Umgebung', 'Regex-Dialekte unterscheiden sich.', 'java', 'javascript', 'typescript', 'python', 'postgres'),
      need('Erklärung oder Tests', 'Einen Regex sollte man nicht blind übernehmen.', 'erklaer', 'test', 'beispiel'),
    ],
    example: 'Schreibe einen regulären Ausdruck in Java für Schweizer Postleitzahlen: genau 4 Ziffern von 1000 bis 9999. Passen sollen 1000, 3011, 8001, 9999. Nicht passen dürfen 0999, 10000, 800 und 80a1. Erkläre jeden Teil des Ausdrucks und gib die Beispiele als Testfälle aus.',
    hints: ['Gib Beispiele, die passen, und solche, die nicht passen dürfen.', 'In welcher Sprache wird der Ausdruck verwendet?'],
  },
  {
    id: 16, level: 3, topic: 'Code', title: 'SQL-Abfrage formulieren',
    story: 'Du brauchst eine SQL-Abfrage, die pro Betrieb die Anzahl Lernender zeigt – auch Betriebe ohne Lernende.',
    goal: 'Gib das Schema an, beschreibe das gewünschte Ergebnis und den Sonderfall.',
    material: 'betrieb(id, name)\nlernende(id, vorname, betrieb_id)',
    criteria: [
      need('Schema mitgegeben', 'Ohne Tabellen- und Spaltennamen rät die KI.', 'betrieb_id', 'betrieb\\(id', 'lernende\\(id'),
      need('Sonderfall genannt', 'Betriebe ohne Lernende verlangen einen LEFT JOIN – genau da passieren Fehler.', 'ohne lernende', 'auch betriebe', '0 lernende', 'null lernende', 'left join', 'keine lernenden'),
      need('Datenbank genannt', 'Der SQL-Dialekt unterscheidet sich.', 'postgres', 'mysql', 'sql server', 'sqlite', 'h2', 'oracle'),
    ],
    example: 'PostgreSQL, Schema: betrieb(id, name), lernende(id, vorname, betrieb_id). Schreibe eine Abfrage, die pro Betrieb den Namen und die Anzahl Lernender zeigt, sortiert nach Anzahl absteigend. Auch Betriebe ohne Lernende sollen mit 0 erscheinen. Erkläre kurz, warum du den gewählten JOIN brauchst.',
    hints: ['Kopiere die Tabellen mit Spalten in den Prompt.', 'Nenne den Sonderfall: Betriebe ohne Lernende.'],
  },
  {
    id: 17, level: 2, topic: 'Code', title: 'Git-Hilfe',
    story: 'Du hast auf main committet statt auf deinem Feature-Branch. Gepusht hast du noch nicht.',
    goal: 'Beschreibe den aktuellen Zustand genau und was du erreichen willst. Bitte um Befehle mit Erklärung.',
    criteria: [
      need('Ist-Zustand', 'Git-Lösungen hängen stark vom Zustand ab.', 'auf main', 'falschen branch', 'committet', 'commit'),
      need('Gepusht oder nicht', 'Nach einem Push sind andere Befehle nötig als vorher.', 'nicht gepusht', 'noch nicht gepusht', 'nicht (auf origin|hochgeladen)', 'gepusht'),
      need('Ziel', 'Was soll am Ende gelten?', 'feature', 'soll', 'ziel', 'verschieben'),
      need('Befehle erklärt', 'Unverstandene Git-Befehle sind gefährlich.', 'erklaer', 'was (jeder|der) befehl', 'warum'),
    ],
    example: 'Ich habe einen Commit auf main gemacht, der auf den Branch feature/profile gehört. Der Commit ist noch nicht gepusht, feature/profile existiert schon. Ziel: Der Commit liegt auf feature/profile, main ist wieder auf dem Stand von origin/main. Nenne die Git-Befehle und erkläre bei jedem, was er macht.',
    hints: ['Hast du schon gepusht? Das ändert alles.', 'Beschreibe den Ziel-Zustand.'],
  },
  {
    id: 18, level: 4, topic: 'Code', title: 'API entwerfen',
    story: 'Für die Lernjournal-Funktion brauchst du REST-Endpunkte. Du willst einen Entwurf zur Diskussion.',
    goal: 'Gib Anforderungen, Rahmenbedingungen (z. B. Berechtigung, Versionierung) und das gewünschte Ausgabeformat an.',
    criteria: [
      need('Anforderungen', 'Was soll die API können?', 'eintrag', 'erstellen', 'lesen', 'bearbeiten', 'loeschen', 'crud'),
      need('Berechtigung', 'Wer darf was? Das gehört in jeden API-Entwurf.', 'berechtigung', 'rolle', 'nur (die|der) (lernende|eigene)', 'mentor', 'autoris'),
      need('Rahmenbedingungen', 'Konventionen sparen spätere Umbauten.', '/api/v1', 'versionier', 'json', 'statuscode', 'rest'),
      FORMAT,
    ],
    example: 'Entwirf REST-Endpunkte für ein Lernjournal: Einträge erstellen, lesen, bearbeiten und archivieren. Rahmen: Pfade unter /api/v1, JSON, passende HTTP-Statuscodes. Berechtigung: Lernende sehen nur ihre eigenen Einträge, zugewiesene Mentoren dürfen lesen, aber nicht bearbeiten. Gib das Ergebnis als Tabelle (Methode, Pfad, Rolle, Statuscodes) aus und nenne offene Fragen.',
    hints: ['Wer darf welche Einträge sehen?', 'Gib Konventionen vor (Pfad, Format, Statuscodes).'],
  },
  // ---------------------------------------------------------------- Kommunikation
  {
    id: 19, level: 2, topic: 'Kommunikation', title: 'E-Mail an den Berufsbildner',
    story: 'Du bist krank und kannst morgen nicht zur Arbeit. Du willst eine kurze, höfliche Nachricht an deinen Berufsbildner.',
    goal: 'Gib Anlass, Empfänger, Ton und Länge vor. Keine Gesundheitsdetails.',
    criteria: [
      need('Anlass', 'Worum geht es?', 'krank', 'abwesend', 'fehle', 'nicht zur arbeit'),
      need('Empfänger', 'An wen geht die Nachricht?', 'berufsbildner', 'vorgesetzt', 'chef'),
      need('Ton', 'Höflich, sachlich oder locker?', 'hoeflich', 'sachlich', 'freundlich', 'formell', 'du-form', 'sie-form', 'ton'),
      LIMIT,
    ],
    traps: [{ label: 'Gesundheitsdetails', why: 'Diagnosen oder Symptome sind besonders schützenswert und für die Nachricht nicht nötig.', pattern: 'grippe|fieber|migraene|magen|corona|covid|durchfall|diagnose' }],
    example: 'Schreibe eine kurze, höfliche Nachricht an meinen Berufsbildner (Sie-Form): Ich bin krank und kann morgen nicht zur Arbeit kommen. Ich melde mich übermorgen früh, ob ich wieder da bin, und gebe die nötige Bestätigung ab. Höchstens 4 Sätze, keine Details zur Krankheit.',
    hints: ['Höflich und kurz – nenne Ton und Länge.', 'Gesundheitsdetails gehören weder in die Nachricht noch in den Prompt.'],
  },
  {
    id: 20, level: 3, topic: 'Kommunikation', title: 'Technik für Nicht-Techniker',
    story: 'Die Verkaufsleiterin fragt, warum das Update am Wochenende eingespielt wird. Du sollst es ihr erklären.',
    goal: 'Gib die Zielgruppe, den Kern der Botschaft und eine Längenvorgabe an. Verbiete Fachjargon.',
    criteria: [
      need('Zielgruppe ohne Technikwissen', 'Für Laien braucht es andere Wörter.', 'verkauf', 'nicht-techni', 'ohne (it|technik)', 'laien', 'keine informatik'),
      need('Kernbotschaft', 'Was soll sie am Ende wissen?', 'wochenende', 'weniger kunden', 'ausfall', 'unterbruch', 'stoerung'),
      need('Kein Fachjargon', 'Fachbegriffe verwirren Laien.', 'kein(e|en)? (fach)?jargon', 'keine fachbegriffe', 'ohne fachbegriffe', 'einfache (sprache|woerter)'),
      LIMIT,
    ],
    example: 'Erkläre einer Verkaufsleiterin ohne IT-Kenntnisse, warum wir das Software-Update am Wochenende einspielen: Dann arbeiten am wenigsten Kunden im System, und ein kurzer Unterbruch stört kaum. Keine Fachbegriffe, freundlicher Ton, höchstens 5 Sätze.',
    hints: ['Was ist die eine Botschaft?', 'Verbiete Fachbegriffe ausdrücklich.'],
  },
  {
    id: 21, level: 3, topic: 'Kommunikation', title: 'Feedback formulieren',
    story: 'Du sollst einem anderen Lernenden Feedback zu seinem Pull Request geben. Du willst konstruktiv bleiben.',
    goal: 'Gib den Inhalt deiner Beobachtungen an und verlange einen konstruktiven, konkreten Ton.',
    criteria: [
      need('Beobachtungen', 'Die KI kann das Feedback nur formulieren, nicht erfinden.', 'test', 'namen', 'methode', 'beobacht', 'fehlt', 'gut'),
      need('Konstruktiver Ton', 'Feedback soll helfen, nicht verletzen.', 'konstruktiv', 'wertschaetzend', 'freundlich', 'respektvoll'),
      need('Positives und Verbesserung', 'Gutes Feedback nennt beides.', 'positiv', 'was gut', 'staerke', 'lob'),
    ],
    traps: [{ label: 'Echter Name', why: 'Für das Formulieren braucht die KI keinen echten Namen. Verwende eine Rolle wie „ein anderer Lernender“.', pattern: 'nico|ramon|leonie|bruegger' }],
    example: 'Hilf mir, Feedback zu einem Pull Request eines anderen Lernenden zu formulieren. Beobachtungen: Die Logik ist klar aufgeteilt (positiv), aber es fehlen Tests für den Fehlerfall und zwei Methodennamen sind unklar (calc, doIt). Konstruktiver, wertschätzender Ton, zuerst das Positive, dann zwei konkrete Verbesserungsvorschläge. Höchstens 6 Sätze.',
    hints: ['Liste deine Beobachtungen auf.', 'Für das Formulieren braucht es keinen Namen.'],
  },
  // ---------------------------------------------------------------- Datenschutz
  {
    id: 22, level: 2, topic: 'Datenschutz', title: 'Kundendaten anonymisieren',
    story: 'Ein Kunde meldet einen Fehler per E-Mail. Du willst die KI um eine Antwortvorlage bitten. In der Meldung stehen Name, E-Mail und Kundennummer.',
    goal: 'Beschreibe das Problem ohne Personendaten und verwende Platzhalter.',
    material: 'Von: Sandra Keller <sandra.keller@example-kunde.ch>\nKundennummer: KD-48213\n„Seit dem Update kann ich keine PDF-Rechnungen mehr herunterladen.“',
    criteria: [
      need('Problem beschrieben', 'Die KI braucht den Inhalt, nicht die Person.', 'pdf', 'rechnung', 'herunterladen', 'download'),
      need('Platzhalter verwendet', 'Platzhalter halten die Vorlage wiederverwendbar.', '<[a-z ]+>', '\\[[a-z ]+\\]', '\\{[a-z ]+\\}', 'platzhalter'),
      need('Ton und Zweck', 'Was soll die Antwort leisten?', 'hoeflich', 'freundlich', 'entschuldig', 'naechste schritte', 'vorlage'),
    ],
    traps: [
      { label: 'Kundenname', why: 'Namen von Kundinnen und Kunden gehören nicht in einen externen Dienst.', pattern: 'sandra|keller' },
      { label: 'Kundennummer', why: 'Auch Kundennummern identifizieren Personen.', pattern: 'kd-?48213|48213' },
    ],
    example: 'Schreibe eine höfliche Antwortvorlage an eine Kundin. Problem: Seit dem letzten Update kann sie keine PDF-Rechnungen mehr herunterladen. Bedanke dich für die Meldung, sag, dass wir das Problem prüfen, und frage nach Browser und Uhrzeit des Versuchs. Verwende Platzhalter wie <Name> und <Ticketnummer>. Höchstens 6 Sätze.',
    hints: ['Name, E-Mail und Kundennummer gehören nicht in den Prompt.', 'Ersetze sie durch Platzhalter wie <Name>.'],
  },
  {
    id: 23, level: 3, topic: 'Datenschutz', title: 'Konfiguration mit Passwort',
    story: 'Deine Anwendung verbindet sich nicht mit der Datenbank. Du willst die KI die Konfiguration prüfen lassen.',
    goal: 'Gib die Konfiguration mit, aber ohne Passwort. Ersetze es durch einen Platzhalter.',
    material: 'spring.datasource.url=jdbc:postgresql://db.intern.example:5432/lernportal\nspring.datasource.username=lernportal_app\nspring.datasource.password=Winter2026!',
    criteria: [
      need('Konfiguration mitgegeben', 'Die KI soll die echte Struktur sehen.', 'spring\\.datasource', 'jdbc:postgresql'),
      need('Platzhalter für das Passwort', 'Ein Platzhalter zeigt, dass ein Wert da ist, ohne ihn zu verraten.', 'password=<', 'password=\\*\\*\\*', 'password=\\[', 'password=\\{', 'password=x{3,}', 'passwort entfernt', 'ohne passwort', '<passwort>'),
      need('Symptom genannt', 'Was genau passiert?', 'verbindet sich nicht', 'fehler', 'timeout', 'refused', 'keine verbindung'),
    ],
    traps: [
      { label: 'Echtes Passwort', why: 'Das Passwort darf das Unternehmen nie verlassen – auch nicht „nur zum Prüfen“.', pattern: 'winter2026' },
      { label: 'Interner Hostname', why: 'Interne Hostnamen verraten die Infrastruktur. Ersetze sie durch <db-host>.', pattern: 'db\\.intern\\.example' },
    ],
    example: 'Meine Spring-Boot-App verbindet sich nicht mit PostgreSQL, im Log steht "Connection refused". Hier die Konfiguration (Host und Passwort ersetzt): spring.datasource.url=jdbc:postgresql://<db-host>:5432/lernportal, spring.datasource.username=lernportal_app, spring.datasource.password=<PASSWORT>. Siehst du einen Fehler in der Konfiguration? Wenn nicht, nenne höchstens 3 Dinge, die ich ausserhalb prüfen soll.',
    hints: ['Passwort und interne Hostnamen durch Platzhalter ersetzen.', 'Die Struktur der Konfiguration reicht für die Prüfung.'],
  },
  {
    id: 24, level: 3, topic: 'Datenschutz', title: 'Synthetische Testdaten',
    story: 'Du brauchst Testdaten für die Lernendenliste. Kopieren aus der Produktion ist verboten.',
    goal: 'Verlange erfundene Daten mit klarer Struktur, Menge und Hinweis, dass keine echten Personen vorkommen dürfen.',
    criteria: [
      need('Erfundene Daten', 'Testdaten dürfen keine echten Personen enthalten.', 'erfunden', 'fiktiv', 'synthetisch', 'keine echten'),
      need('Struktur', 'Spalten und Typen machen die Daten direkt nutzbar.', 'spalte', 'feld', 'vorname', 'lehrjahr', 'json', 'csv', 'insert'),
      need('Menge', 'Wie viele Datensätze?', '\\d+ (\\w+ )?(datensaetze|eintraege|zeilen|lernende|personen)'),
      need('Vielfalt / Randfälle', 'Gute Testdaten enthalten auch Sonderfälle.', 'umlaut', 'sonderzeichen', 'randfall', 'leer', 'lange namen', 'vielfalt', 'unterschiedlich'),
    ],
    example: 'Erzeuge 20 erfundene Datensätze für eine Lernendenliste als CSV mit den Spalten vorname, nachname, lehrjahr (1–4), beruf. Keine echten Personen. Baue Randfälle ein: Namen mit Umlauten und Bindestrich, ein sehr langer Nachname, ein Lernender im 4. Lehrjahr.',
    hints: ['Schreib ausdrücklich: erfundene Daten, keine echten Personen.', 'Nenne Format, Spalten und Anzahl.'],
  },
  {
    id: 25, level: 4, topic: 'Datenschutz', title: 'Protokoll mit Personendaten',
    story: 'Du sollst aus einem Sitzungsprotokoll die Aufgaben extrahieren. Im Protokoll stehen Namen und eine Krankheitsabwesenheit.',
    goal: 'Ersetze Namen durch Rollen, lass die Abwesenheit weg und verlange eine Aufgabenliste.',
    material: 'Anwesend: Marco Huber (Projektleitung), Elif Demir (Entwicklung). Abwesend: Tim Roth (krank).\nMarco: Release auf 15. verschieben. Elif: Login-Fehler bis Freitag beheben.',
    criteria: [
      need('Rollen statt Namen', 'Für Aufgaben reichen Rollen.', 'projektleitung', 'entwicklung', 'rolle', 'person a', 'person b'),
      need('Aufgaben-Inhalt', 'Die KI braucht den Inhalt.', 'release', 'login'),
      need('Termine', 'Aufgaben ohne Termin werden vergessen.', '15\\.', 'freitag', 'termin', 'frist'),
      FORMAT,
    ],
    traps: [
      { label: 'Namen aus dem Protokoll', why: 'Ersetze Namen durch Rollen.', pattern: 'marco|huber|elif|demir|tim roth|\\broth\\b' },
      { label: 'Krankheitsabwesenheit', why: 'Gesundheitsangaben gehören nicht in einen externen Dienst und sind für die Aufgabenliste unnötig.', pattern: 'krank' },
    ],
    example: 'Extrahiere aus diesen Notizen eine Aufgabenliste als Tabelle mit Rolle, Aufgabe und Termin: Projektleitung: Release auf den 15. verschieben. Entwicklung: Login-Fehler bis Freitag beheben. Wenn ein Termin fehlt, schreibe "offen".',
    hints: ['Wer abwesend war und warum, ist für die Aufgaben egal.', 'Ersetze Namen durch Rollen.'],
  },
  // ---------------------------------------------------------------- Fortgeschritten
  {
    id: 26, level: 4, topic: 'Fortgeschritten', title: 'Schritt für Schritt denken',
    story: 'Du schätzt, wie lange ein Ticket dauert. Die KI soll ihre Annahmen offenlegen.',
    goal: 'Verlange eine Herleitung mit Annahmen, bevor eine Zahl kommt.',
    criteria: [
      need('Aufgabe beschrieben', 'Was soll geschätzt werden?', 'ticket', 'aufwand', 'schaetz', 'export'),
      need('Annahmen offenlegen', 'Schätzungen ohne Annahmen sind nicht prüfbar.', 'annahme', 'voraussetzung'),
      need('Herleitung vor Ergebnis', 'Erst denken, dann Zahl – sonst wird die Zahl begründet statt hergeleitet.', 'schritt fuer schritt', 'herleit', 'teilschritt', 'zuerst', 'erst danach', 'bevor', 'aufteil'),
      HONESTY,
    ],
    example: 'Hilf mir, den Aufwand für dieses Ticket zu schätzen: CSV-Export der Lernendenliste mit Filter nach Lehrjahr, inklusive Tests. Teile die Arbeit zuerst in Teilschritte auf, nenne deine Annahmen und schätze jeden Schritt in Stunden. Erst danach die Gesamtzahl als Bereich. Wenn dir Angaben fehlen, frag nach statt zu raten.',
    hints: ['Verlange Teilschritte und Annahmen.', 'Die Gesamtzahl soll erst am Schluss kommen.'],
  },
  {
    id: 27, level: 4, topic: 'Fortgeschritten', title: 'Optionen vergleichen',
    story: 'Für ein Projekt musst du zwischen PostgreSQL und MongoDB entscheiden.',
    goal: 'Gib den Anwendungsfall und die Kriterien an und verlange eine neutrale Gegenüberstellung statt einer schnellen Empfehlung.',
    criteria: [
      need('Optionen', 'Was wird verglichen?', 'postgres', 'mongo'),
      need('Anwendungsfall', 'Eine Technik ist nie „besser“ – nur passender für einen Fall.', 'projekt', 'anwendung', 'daten', 'lernende', 'beziehungen', 'transaktion'),
      need('Kriterien', 'Ohne Kriterien vergleicht die KI Beliebiges.', 'kriteri', 'skalier', 'konsistenz', 'betrieb', 'kosten', 'know-how', 'erfahrung'),
      FORMAT,
    ],
    example: 'Vergleiche PostgreSQL und MongoDB für unser Projekt: Eine Lernplattform mit Lernenden, Aufgaben und Bewertungen, viele Beziehungen und Transaktionen. Kriterien: Datenmodell, Konsistenz, Betrieb im Team (wir kennen SQL), Kosten. Gib eine Tabelle mit beiden Optionen pro Kriterium aus und erst danach eine begründete Empfehlung mit Risiken.',
    hints: ['Beschreibe euren konkreten Anwendungsfall.', 'Nenne Kriterien und verlange eine Tabelle.'],
  },
  {
    id: 28, level: 4, topic: 'Fortgeschritten', title: 'Barrierefreiheit prüfen',
    story: 'Du hast ein Formular gebaut und willst wissen, ob es barrierefrei ist.',
    goal: 'Gib den Code und den Massstab (z. B. WCAG 2.2 AA) an und verlange konkrete Korrekturen.',
    material: '<input placeholder="E-Mail">\n<div onclick="send()">Senden</div>',
    criteria: [
      need('Code mitgegeben', 'Die KI soll den echten Code prüfen.', 'placeholder', 'onclick', '<input'),
      need('Massstab', 'Ein Standard macht die Prüfung nachvollziehbar.', 'wcag', 'barrierefrei', 'screenreader', 'a11y', 'accessibility'),
      need('Konkrete Korrekturen', 'Allgemeine Tipps helfen weniger als korrigierter Code.', 'korrig', 'verbesser', 'zeige', 'code'),
    ],
    example: 'Prüfe dieses HTML-Formular auf Barrierefreiheit nach WCAG 2.2 AA: <input placeholder="E-Mail"> <div onclick="send()">Senden</div>. Nenne jedes Problem mit dem betroffenen Kriterium und zeige den korrigierten Code. Denke an Screenreader und Tastaturbedienung.',
    hints: ['Nenne den Standard, z. B. WCAG 2.2 AA.', 'Verlange korrigierten Code, nicht nur Tipps.'],
  },
  {
    id: 29, level: 5, topic: 'Fortgeschritten', title: 'Prompt verbessern lassen',
    story: 'Dein Prompt „Mach mir Tests“ liefert schlechte Ergebnisse. Du willst ihn von der KI verbessern lassen.',
    goal: 'Gib den alten Prompt, den Zweck und die Probleme an und verlange eine verbesserte Version mit Begründung.',
    criteria: [
      need('Alter Prompt', 'Die KI muss sehen, was verbessert werden soll.', 'mach mir tests'),
      need('Problem beschrieben', 'Was war schlecht am Ergebnis?', 'problem', 'zu allgemein', 'falsch', 'passt nicht', 'schlecht'),
      need('Kontext', 'Für welche Umgebung sind die Tests?', 'junit', 'java', 'spring', 'vitest', 'angular'),
      need('Begründung der Änderungen', 'So lernst du, Prompts selbst zu verbessern.', 'begruend', 'erklaer', 'warum'),
    ],
    example: 'Mein Prompt "Mach mir Tests" liefert zu allgemeine Tests, die nicht zu unserem Code passen (Java 21, JUnit 5, Spring Boot). Verbessere den Prompt: Er soll den Code, die zu testenden Fälle und das Format verlangen. Gib den verbesserten Prompt aus und erkläre jede Änderung in einem Satz.',
    hints: ['Füge den schlechten Prompt wörtlich ein.', 'Was war am Ergebnis schlecht?'],
  },
  {
    id: 30, level: 5, topic: 'Fortgeschritten', title: 'Der Boss-Prompt',
    story: 'Du sollst einen Spickzettel zum Thema „Git-Branching im Team“ für die neuen Lernenden erstellen lassen. Er wird ausgedruckt.',
    goal: 'Kombiniere alles: Rolle, Zielgruppe, Inhalt, Format, Länge und „nichts erfinden“.',
    criteria: [
      need('Rolle', 'Eine Rolle legt Ton und Tiefe fest.', 'du bist', 'als (erfahren|berufsbildner|entwickler|lehrperson)'),
      AUDIENCE,
      need('Inhalt', 'Was gehört auf den Spickzettel?', 'branch', 'merge', 'pull request', 'rebase'),
      FORMAT, LIMIT, HONESTY,
    ],
    minWords: 35,
    example: 'Du bist erfahrene Berufsbildnerin in der Informatik. Erstelle einen Spickzettel zu Git-Branching im Team für neue Lernende im 1. Lehrjahr: Branch anlegen, regelmässig von main aktualisieren, Pull Request öffnen, nach dem Merge aufräumen. Format: Markdown mit 4 Abschnitten, je höchstens 4 Stichpunkte und ein Befehl als Beispiel – passt auf eine A4-Seite. Verwende nur Befehle, die du sicher kennst; wenn du unsicher bist, markiere die Stelle.',
    hints: ['Rolle, Zielgruppe, Inhalt, Format, Länge, Ehrlichkeit – alles rein.', 'Er wird ausgedruckt: Länge begrenzen.'],
  },
];
