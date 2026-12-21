# Funktionsprüfung mehrerer Geräte vom 25. November 2026

Geprüft wurden Identitätsübertragung, Erkennung neuer Gruppen, Relay-Abgleich, Einladungen und Beitritt, Speicher, Geräteliste, Widerruf und Bedienung. Die Prüfung betrifft konkrete Funktionsfehler. Eine externe kryptografische Prüfung steht gesondert aus.

| Priorität | Befund und Folge | Umgesetzte Korrektur |
|---|---|---|
| P1 | Später beigetretene Gruppen fehlten auf anderen Geräten. | Verschlüsseltes privates Verzeichnis mit signierten Zugängen, Geräteregister und Erkennung vor dem Gruppenabgleich. |
| P1 | Ein Import nur mit Zugängen brauchte das vollständige Relay. Gruppen ohne Vorgänge fielen aus Wiederholungsversuchen. | Geprüfte Offline-Sicherung, Auflistung von Zugängen und Vorgängen sowie Anzeige wartender Gruppen. |
| P1 | Fehlende Vorgänger verhinderten das erneute Befüllen eines gekürzten Relays. | Auch nach unvollständigem Abruf lokal vorhandene Vorgänge senden und erneut lesen und prüfen. |
| P1 | Ein offener WebSocket-Verbindungsaufbau konnte Abgleich, Import oder Löschung dauerhaft blockieren. | Zeitlimit, Ablehnung bei Abbruch und Wiederholungstests. |
| P1 | Widerruf galt nur für bekannte Gruppen. Verwaltung über den Stammschlüssel umging den Gerätewiderruf. | Identitätsweiter dauerhafter Widerruf auch in später entdeckten Gruppen. Übliche Verwaltung per Gerätesignatur. Keine automatische Wiederzulassung oder Erkennung für gesperrte Geräte. |
| P1 | Getrennte Datenbanken konnten Identität und Verlauf mischen. | Gemeinsame Datenbank, atomarer Austausch und Prüfung der Gerätezuordnung. Alten Adapter entfernt. |
| P1 | Eine Einladung überschrieb vorhandenen Zugang vor der Prüfung. | Widersprüche ablehnen und vorhandene Schlüssel und Berechtigungen erhalten. |
| P2 | WebSocket-Versand galt selbst ohne Verbindung oder bei Ablehnung als Erfolg. | Schreibfehler melden, offene Leseanfragen bei Fehler ablehnen und Versand durch Abruf prüfen. |
| P2 | Cursor konnten endlos stehen bleiben. Fehlerhafte Antworten lösten Ausnahmen aus. | Schemata, Cursorfortschritt und Fristen prüfen. |
| P2 | Verzeichnis oder verspätete Antwort machten lokale Löschungen rückgängig. | Lokale Sperre speichern und laufenden Abgleich abwarten. |
| P2 | Ein ausgefallenes Relay blockierte weitere Gruppen. Die Ansicht konnte veralten. | Gruppen unabhängig abgleichen, Fehler sammeln und nach jeder Runde aus dem Speicher aktualisieren. |
| P2 | Bereits gespeicherte Änderungen, Einladungen, Beitritte und Widerrufe erschienen bei Netzfehlern als gescheitert. | Lokalen Erfolg getrennt melden, erneuten Versand planen und Links erhalten. |
| P2 | Befehle während eines Abgleichs konnten fehlen. | Anfragen bündeln und eine weitere Runde planen. |
| P2 | Große Sicherungen überschritten die JavaScript-Grenze für Argumente. | Base64 blockweise umwandeln und mit einem Megabyte testen. |
| P2 | Eine fremde Einladungsvorschau konnte den Export blockieren. | Vorschauen ausschließen und bei fehlendem Verlauf eigener Gruppen weiterhin abbrechen. |

## Nachweise

Automatisierte Tests verwenden getrennte IndexedDB-Speicher. Sie prüfen beidseitige Erkennung nach Übertragung, parallele Änderungen, leere und gekürzte Relays, bei Widerruf unbekannte Gruppen, lokale Löschung, Verzeichnisausfälle, gefälschte Einträge, verlorene Veröffentlichungen, ungültige Schlüsselpaare und dauerhaften atomaren Austausch. Ein Integrationstest nutzt den echten Identitätsabgleich mit Relay, Arbeitsnachweis und Cursor-Seiten.

## Verbleibende Grenzen

- Der Dateitransfer kopiert den Stammschlüssel. Wer ihn besitzt, kann weitere Geräte autorisieren. Der Client setzt Gerätewiderrufe dauerhaft durch, löscht aber keine heruntergeladenen Daten. Eine isolierte Aufnahme erfordert ein eigenes Protokoll.
- Ein böswilliges Relay kann verschlüsselte Daten verzögern, weglassen, wiederholen oder umsortieren, ohne gültige Vorgänge fälschen zu können. Die Erkennung braucht das Verzeichnis, fehlender Verlauf ein ausreichend vollständiges Mitglied online.
- Echte iOS-, Android- und Browserprofiltests stehen aus. Automatisierte Tests belegen das Verhalten der physischen Geräte nicht.
- Vorabformate haben keine allgemeine Migrationsgarantie. Die Schemaumstellung verwendet einen leeren lokalen Speicher. Alten Sicherungen ohne Verlauf fehlen die Angaben zur automatischen Erkennung.
