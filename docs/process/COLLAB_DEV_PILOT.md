# Collab: isolierter Dev-Pilot (v0.2)

Der erste Pilot verwendet ausschliesslich freigegebene Dev-Verzeichnisaccounts und fiktive Lerndaten. Kein Demo-Profil, keine echten Zeugnisse, Lernjournale oder Klassen C/D. Das ist kein Produktionsfreigabeentscheid.

## Konfiguration
- Separater Namespace, Datenbank und Mandant (z.B. `collab-dev`). Keine gemeinsam genutzte produktive DB.
- `BBNATOR_PILOT_ENABLED=true` (Standard false), `SESSION_COOKIE_SECURE=true`, `LDAP_ALLOW_INSECURE=false`, `LDAP_URL=ldaps://...`, `LDAP_BASE`, `LDAP_USER_SEARCH_BASE`, `LDAP_USER_SEARCH_FILTER`, `LDAP_SUBJECT_ATTRIBUTE` passend zum Dev-Verzeichnis.
- `BBNATOR_TENANT_ID=collab-dev`, `BBNATOR_TENANT_NAME`, `BBNATOR_BOOTSTRAP_ADMIN` = stabiler LDAP-Subject des technischen Dev-Admins; Verzeichnis-Bind-Daten und DB-Passwörter ausschliesslich aus Secrets.
- DB-App-Rolle `bbnator_app`, separater Flyway-Owner, HTTPS-Ingress, vertraute LDAPS-CA und keine HTTP-Anmeldung. Der lokale Login-Limiter ist pro Instanz (Standard 60 Versuche je 60 Sekunden, 4096 Client-Buckets; IPv6 /64). Einstellungen: `BBNATOR_LOGIN_LIMIT_ATTEMPTS`, `BBNATOR_LOGIN_LIMIT_CAPACITY`, `BBNATOR_LOGIN_LIMIT_WINDOW`. Bei voller Tabelle wird der am längsten nicht verwendete Bucket verdrängt; dies verhindert globale Sperren, erlaubt aber bei verteiltem Traffic Limiter-Verdrängung; zusätzlich Ingress-Rate-Limits vor Freigabe. `BBNATOR_TRUSTED_PROXY_HOSTS` enthält ausschliesslich ausdrücklich vertrauenswürdige unmittelbare Proxy-Hosts/IPs (Compose: `frontend`, DNS innerhalb des isolierten Netzes). Nginx überschreibt `X-BBNATOR-Client-IP` mit seiner tatsächlichen Gegenstelle. In Collab muss die vertrauenswürdige Ingress-Real-IP-Konfiguration separat abgenommen werden; keine vom Internet frei gesetzten Forwarding-Header vertrauen.
- Bestehende Kubernetes-Manifeste müssen diese Werte/Secrets in Schritt 7 weiterreichen; kein echter Rollout durch diesen PR.

Deaktivierte Konten bleiben gesperrt: erneutes Anlegen desselben LDAP-Subjects führt zu 409. Keine Reaktivierungsfunktion im Pilot; Wiederfreischaltung erst nach separat freigegebenem Operatorprozess.

## Smoke-Test
1. Admin mit Dev-Konto anmelden, getrennte APPRENTICE-, MENTOR-, BB_LEAD- und AUDITOR-Accounts mit deren LDAP-Subjects freischalten. Kein lokales Passwort.
2. Lead ordnet Mentor zu; Mentor kann für zugewiesene Lernende BBW-Kohorte 2024 bzw. 2026 und Semester wählen. Lernende sehen nur sich selbst.
3. Unzugewiesener Mentor, falscher Mandant, unnötige Rollen und CSRF-lose Mutationen werden abgelehnt. Zuweisung aufheben und Konto deaktivieren; nächste Anfrage muss den Zugriff entziehen.
4. Auditor sieht nur technische Ereignismetadaten, filterbar nach Ereignistyp und seitenweise. Eigene Profilabfragen werden nicht protokolliert; fremde Profilabfragen werden je Akteur/Ziel/UTC-Tag einmal erfasst, alle Änderungen separat; kein Zugriff auf Profilinhalte. Demo-Akten bleiben gesperrt.
5. Neustart/Restore mit fiktiven Daten testen; Logs und Ingress-Ratenlimits prüfen, inklusive zweier unabhängiger Clients und gefälschter Header. Danach Pilot freigeben.

## Datenschutz und Aufbewahrung (Vorschlag zur Freigabe)
| Klasse | Inhalt | Sichtbarkeit / Entscheidung |
| --- | --- | --- |
| A | Technische Identität, Rollen, Audit-Metadaten | Accountverwaltung nur ADMIN, Audit nur AUDITOR, Lead-Verzeichnis nur notwendige Namen/Rollen. |
| B | Ausbildungsprofil, Mentorzuweisung | Eigene Person bzw. zugewiesene Mentorpersonen; Lead verwaltet Zuweisungen. |
| C/D | Sensible Dokumente, private Inhalte, Beurteilung | Kein Endpoint in diesem Pilot; nicht erfassen. |

Dev-Pilot: fiktive Daten beim Ende des Pilots nach kontrolliertem Backup-/Restore-Test entfernen. Für einen späteren Realbetrieb muss der Betrieb eine separate verbindliche Aufbewahrungsmatrix (inkl. Backups, Auskunft, Löschung und Audit-Zugriff) freigeben. Vorschlag: Audit-Metadaten 90 Tage, deaktivierte technische Konten nach Ende der betrieblich freigegebenen Nachweisfrist, Ausbildungsdaten nach Ausbildungsende plus freigegebener Frist. Keine automatische Löschung in 0.2; nur explizit freigegebener Operator-Prozess mit Zeitgrenze und Nachweis. Keine Übermittlung personenbezogener Inhalte an LLMs oder fremde Dienste. Lokale Tagesrätsel sind kein offizieller Lernnachweis.

## Offen vor echten Personendaten
Freigabe des Datenschutz-/Retention-Konzepts, mit produktionsnaher Runtime-Rolle getestete Collab-Konfiguration, Export-/Löschprozess, Rollen- und Restore-Abnahme. Aufgaben, Zielmapping und vollständiger Lernplan sind die nächsten Roadmap-Schritte.
