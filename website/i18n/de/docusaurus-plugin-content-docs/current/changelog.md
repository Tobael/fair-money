---
title: Änderungen
description: Entwicklungsmeilensteine aus dem Git-Verlauf von Fair Money.
---

# Änderungen

Die Tags bis einschließlich v0.8.0 markieren rückwirkend Entwicklungsschritte auf main. Das Datum bezeichnet den jeweiligen Commit. Historische Paketversionen bleiben unverändert.

| Tag | Datum | Commit | Meilenstein |
| --- | --- | --- | --- |
| [v0.1.0](https://github.com/Tobael/fair-money/tree/v0.1.0) | 2026-02-13 | [1de6622](https://github.com/Tobael/fair-money/commit/1de6622) | Erste Ausgaben |
| [v0.2.0](https://github.com/Tobael/fair-money/tree/v0.2.0) | 2026-02-21 | [80652ad](https://github.com/Tobael/fair-money/commit/80652ad) | Identitätsübertragung und Synchronisierung |
| [v0.3.0](https://github.com/Tobael/fair-money/tree/v0.3.0) | 2026-03-09 | [16a167f](https://github.com/Tobael/fair-money/commit/16a167f) | Ausgleichszahlungen |
| [v0.4.0](https://github.com/Tobael/fair-money/tree/v0.4.0) | 2026-07-17 | [1fc6107](https://github.com/Tobael/fair-money/commit/1fc6107) | Protokoll v2 und responsive Web-App |
| [v0.5.0](https://github.com/Tobael/fair-money/tree/v0.5.0) | 2026-07-19 | [defe041](https://github.com/Tobael/fair-money/commit/defe041) | Relay-Limits und Zugangskontrolle |
| [v0.6.0](https://github.com/Tobael/fair-money/tree/v0.6.0) | 2026-11-25 | [a9b9e2a](https://github.com/Tobael/fair-money/commit/a9b9e2a) | Mehrere Geräte und Wiederherstellung des Verlaufs |
| [v0.7.0](https://github.com/Tobael/fair-money/tree/v0.7.0) | 2026-12-19 | [d3cba15](https://github.com/Tobael/fair-money/commit/d3cba15) | Installierbare PWA und wiederverwendbare Einladungen |
| [v0.8.0](https://github.com/Tobael/fair-money/tree/v0.8.0) | 2026-12-21 | [df93a51](https://github.com/Tobael/fair-money/commit/df93a51) | Mobiler Einstieg und Messenger-Links |

## Protokoll-v3-Kandidat – geplant für den 1. Januar 2027

Neue Identitäten und Gruppen, ML-DSA-65-Signaturen, unabhängige ML-KEM-768-Geräteschlüssel, Besitznachweis, Bestätigung von Beitrittsanfragen, authentifizierte Relay-Daten und aktuelle verschlüsselte Identitätssicherungen. Protokoll v2 ist abgelöst. Fortschritt in [Issue #1](https://github.com/Tobael/fair-money/issues/1).

## 23. Dezember 2026 – Geplante Protokollumstellung

Der 1. Januar 2027 ist der geplante Termin für die inkompatible Protokollumstellung. Bestehende Identitäten, Gruppen, Einladungen und Sicherungen werden mit der neuen App inkompatibel. Die App zeigt einen Hinweis auf Deutsch und Englisch an. Der Fortschritt steht in [Issue #1](https://github.com/Tobael/fair-money/issues/1).

## v1.0.5 — 2026-12-22

[Fair Money 1.0.5](https://github.com/Tobael/fair-money/tree/v1.0.5) behebt die Sicherheitsnachbefunde. Aktualisiert alle Geräte, damit dieselben Zahlungsprojektionsregeln gelten.

- Empfangene Vorgänge werden in einem kausalen Durchlauf geprüft und gültige Datensätze gesammelt atomar gespeichert. Ungültige Zweige lösen keine wiederholte Prüfung des gültigen Verlaufs aus.
- Verschlüsselte Datensätze werden in bestätigten Paketen mit höchstens 32 Vorgängen übertragen. Nach vorübergehenden Upload-Limits werden nur fehlende Datensätze erneut gesendet.
- Zahlungen werden auch in Altgruppen durch den kausalen und deterministisch berechneten offenen Saldo begrenzt. Überzählige Zahlungen bleiben im Verlauf und werden als nicht angerechnet markiert. Widerspruch und Storno machen angerechnete Zahlungen rückgängig.
- Das Relay erlaubt standardmäßig 1.024 gleichzeitige WebSockets, höchstens zehn pro Quelle. Ohne Autorisierung läuft die Verbindung nach spätestens zehn Sekunden ab, bei autorisierter Inaktivität nach einer Minute.

## v1.0.4 — 2026-12-22

[Fair Money 1.0.4](https://github.com/Tobael/fair-money/tree/v1.0.4) enthält die Sicherheitsmaßnahmen für den Stabilitätstest. Aktualisiert alle Geräte, bevor ihr neue Gruppenschlüssel-Epochen verwendet.

- Relay-Nachrichten werden vor der Verarbeitung validiert. HTTP-Anfragen, Lesezugriffe, gepufferte Antworten, Verbindungen und tägliche Zuweisungen sind begrenzt. Leere Reservierungen verfallen nach einem Tag. Der Typ eines Relay-Namensraums ist unveränderlich.
- Paginierte Operationsinventare ermöglichen den gezielten Abruf fehlender Chiffretexte. Gültige Datensätze werden unabhängig angenommen. Proof-of-Work und Paginierung sind begrenzt. Ein leeres Relay kann weiterhin wiederhergestellt werden.
- Neue gezielte und wiederverwendbare Einladungen im authentifizierten Format 3 verlangen gebundene Anspruchsnachweise und die Bestätigung durch den Ersteller. Ältere Einladungen bleiben lesbar. Neue Geräte benötigen einen Besitznachweis. Ein signierter Ersteller-Checkpoint verankert die bisherige Autorisierungshistorie. ML-KEM-768-Geräteschlüssel ermöglichen die Rotation der Gruppenschlüssel. Der Ausschluss entzieht sofort Schreibrechte. Das koordinierende Erstellergerät verteilt neue Gruppen- und Relay-Schlüssel, sobald alle verbleibenden Mitglieder passende Schlüssel veröffentlicht haben. Die Synchronisierung erhält frühere Epochen und stellt Übergänge auf einem leeren Relay wieder her.
- Gleichzeitige Ausgaben mit kollidierenden IDs bleiben getrennt. Breite Operationsfronten werden mit begrenzten Elternlisten zusammengeführt. Sortierung ist sprachunabhängig, Geldbeträge sind begrenzt und Zahlungsempfänger können Zahlungen beanstanden. Ausschlüsse und Gerätewiderrufe schließen unbestätigte Finanzoperationen aus.
- Identitäts-Backups im Format 3 sind stärker verschlüsselt, frühere Backups bleiben importierbar. Der Relay-Nutzung muss vor dem Beitritt zugestimmt werden. Das CSV-Zahlenformat kann ausgewählt werden.
- Hono und die Dokumentationsabhängigkeit domutils wurden auf korrigierte Versionen aktualisiert.
- Deployments sind auf erfolgreiche Pushes aus dem Projekt-Repository auf main begrenzt. Actions sind fest versioniert, SSH-Hostschlüssel werden geprüft und Container laufen unprivilegiert. Die Web-App sendet Sicherheitsheader.

Die [kryptografische Migration](design/15-cryptographic-agility.md) beschreibt die Gruppenschlüssel-Epochen und verbleibende Einschränkungen identitätsweiter Schlüssel. Die eigene Traefik-Header-Policy ist aktiv. Cloudflare überschreibt HSTS derzeit mit `max-age=0`; die übrigen öffentlichen Sicherheitsheader wurden geprüft. Das Deployment nutzt den unabhängig geprüften SSH-Hostschlüssel und übernimmt SQLite-Dateirechte mit einer Sicherung bei gestopptem Relay. Externe Protokoll- und Rechtsprüfungen stehen noch aus.

## 2026-12-22 — Dokumentation

[Wie Fair Money eure Ausgaben schützt](security.mdx) zeigt den Weg von der Einladung bis zum geprüften Saldo. Die Animation läuft direkt auf der Startseite und im Sicherheitskapitel. Mit **Verschlüsselungsdetails anzeigen** lassen sich während der Wiedergabe die verschlüsselten Bytes und die Folgen einer Änderung um ein Bit ansehen. In der Navigation folgt auf die lokale Entwicklung jetzt direkt die Protokollreferenz. Die Dokumentation wird mit parse5 8.1.1 gebaut.

## v1.0.3 — 2026-12-21

Neue Dateinamen für das Schloss-Symbol verhindern, dass Browser und vorgeschaltete Caches noch das alte Logo anzeigen.

## v1.0.2 — 2026-12-21

App und Dokumentation verwenden ein Schloss mit Eurozeichen als gemeinsames Symbol. Die App übernimmt die Farben der Startseite und verwendet lokale Systemschriften. Dadurch entfällt die Verbindung zu Google Fonts.

## v1.0.1 — 2026-12-21

Fair Money verwendet einen einheitlichen Namen in App, Paketen und [Repository](https://github.com/Tobael/fair-money). Die [neue Startseite](https://tobael.github.io/fair-money/de/) zeigt eine Beispielabrechnung und führt zur Anleitung. Die Datenformate bleiben unverändert.

## v1.0.0 — 2026-12-21

[Fair Money 1.0.0](https://github.com/Tobael/fair-money/tree/v1.0.0) beendet die Beta. Nach den [Gerätetests](manual-web-test-results.md) wurde [RC.2](https://github.com/Tobael/fair-money/commit/2b06f3c) mit unveränderter Anwendungslogik freigegeben.

### Ausgaben und Abrechnung

1. **Abrechnung**. Parallel erfasste Zahlungen erkennen, Fehleinträge stornieren und deaktivierte Plätze erneut öffnen.
2. **Übersicht**. Persönliche Summen je Währung und ein lokales Archiv mit Wiederherstellung.
3. **Ausgaben erfassen**. Frühere Ausgaben wiederholen, häufige Eingaben vorbelegen und die Aufteilung vor dem Speichern prüfen.
4. **Aufteilung**. Ausgaben gleichmäßig, nach Beträgen, Prozenten oder Anteilen aufteilen. Die Gesamtsumme bleibt beim Runden erhalten.
5. **Ausgabendetails**. Original, Korrekturen und Löschungen in der Historie zeigen.
6. **Teilzahlungen**. Zahlungsbetrag, Restbetrag und Verlauf sind in der Gruppe sichtbar.
7. **Suche und Kategorien**. Ausgaben über Text und kombinierbare Filter finden.
8. **Währung und Datum**. Buchungsdatum und Währung wählen und Beträge mit passender Genauigkeit darstellen.
9. **Abrechnung teilen**. Vorschau und CSV-Export ohne Schlüssel oder Einladungslinks anbieten.
10. **Splitwise-Import**. Daten vor dem Import prüfen, Personen zuordnen und Dubletten erkennen.

### Gruppen und Geräte

- Persönliche und wiederverwendbare Einladungen lassen sich widerrufen. Personen können schon vor ihrem Beitritt in Ausgaben einbezogen werden.
- Die installierbare App startet offline und synchronisiert verschlüsselte Änderungen über ein selbst betreibbares Relay. Verschlüsselte Sicherungen übertragen Identität und Verlauf auf weitere Geräte.
- Automatische Updates warten nach Eingaben bis zum Seitenwechsel. Version und Build stehen in den Einstellungen und in der Fußzeile.

### Kompatibilität und Sicherheit

- Gruppen, Einladungen und Sicherungen bleiben kompatibel mit RC.2. Ältere Installationen sollten vor neuen Buchungen auf allen Geräten [aktualisiert werden](flows/04-synchronization.md).
- Eine unabhängige Prüfung von Kryptografie und Protokoll steht noch aus.

## v1.0.0-rc.2 — 2026-12-21

[v1.0.0-rc.2](https://github.com/Tobael/fair-money/tree/v1.0.0-rc.2) ist ein Release-Kandidat. Die Formate für Gruppendaten, Einladungen und Sicherungen bleiben unverändert.

- Die App übernimmt [Updates](flows/04-synchronization.md) automatisch. Nach einer Eingabe wartet sie bis zum Seitenwechsel.
- Eingabefelder haben dauerhafte Beschriftungen. Das leere Dashboard zeigt jede Aktion einmal. Suche, Filter und Sortierung lassen sich gemeinsam aufklappen.
- Der Hinweis auf offene Salden erscheint erst beim Versuch, einen Teilnehmer zu deaktivieren.

## v1.0.0-rc.1 — 2026-12-21

[v1.0.0-rc.1](https://github.com/Tobael/fair-money/tree/v1.0.0-rc.1) ist ein Release-Kandidat. Vor der Nutzung alle Geräte einer Gruppe aktualisieren. Frühere Clients können neue Ausgabenfelder, Stornos und wieder geöffnete Plätze nicht lesen. Gültige bestehende v2-Verläufe, Einladungen und Sicherungen bleiben lesbar.

- Version und Build-ID stehen in den Einstellungen, in der Fußzeile und im HTML-Quelltext. **Neu laden erzwingen** aktiviert eine neue Version. Für ältere Installationen gibt es die [Aktualisierungsseite](https://money.betz.coffee/reload.html).
- Neue Ausgaben unterstützen Datum, Währung, Kategorien, wiederholte Einträge und Vorschau für Beträge, Prozent und Anteile. Suche und Filter berücksichtigen den ausgewählten Zeitraum. Auch aufgehobene Einträge behalten ihren Verlauf.
- Die ursprünglich zahlende Person kann fehlerhafte Zahlungseinträge stornieren. Die Gruppenleitung kann deaktivierte Plätze für eine neue Einladung öffnen. Ein freier Platz verleiht unbekannten Geräten keine Buchungsrechte.
- Die [Anleitung](flows/03-adding-expense.md) erklärt die Abrechnungsvorschau, den CSV-Export und den geprüften Splitwise-Import mit Dublettenerkennung.
- Die Übersicht zeigt pro Währung, was du schuldest, was dir andere schulden und den Saldo. Gruppen ohne verfügbaren Verlauf fehlen in der Rechnung und lösen einen Hinweis aus.
- Gruppen lassen sich auf diesem Gerät archivieren und wiederherstellen. Archivierte Gruppen bleiben in den Summen und im Abgleich. Nach einem Import sind sie wieder in der normalen Liste.
- Trage den tatsächlich gezahlten Betrag ein. Die App zeigt den Restbetrag und den Zahlungsverlauf. Sie markiert parallel erfasste Zahlungen zur Prüfung. Alte offene Salden deaktivierter Plätze bleiben sichtbar und blockieren keine Vorschläge zwischen aktiven Personen.

## v0.9.0 Beta — 2026-12-21

- Die Einstellungen und der Relay-Status zeigen die jeweilige Paketversion. Die [Produktversion](https://github.com/Tobael/fair-money/tree/v0.9.0) ist unabhängig von Protokoll und Sicherungsformat.
- Die App vergleicht zwei Zahlungspläne und bevorzugt den mit weniger Überweisungen. Vor dem Speichern prüft sie offene Beträge pro Währung. Plätze mit offenem Saldo bleiben aktiv. Bei blockierten Zahlungen erklärt sie den Grund.
- Die Dokumentation gibt es auf Deutsch und Englisch mit Sprachwahl und lokaler Suche.
- App und Wiederherstellungswerkzeug verwenden dieselbe geprüfte Funktion zum Erstellen von Sicherungen. Bei einer aktuellen Datei verweist das Werkzeug auf den direkten Import. Beim Import einer alten Datei ohne Verlauf verlinkt die App die passende Anleitung. Bestehende Sicherungen und Einladungen behalten ihre Formate.
- Die [Anleitung für ältere Sicherungen](identity-export-recovery.md) erklärt, wann ein Relay nötig ist. Das Ablaufdiagramm zum Beitritt ist korrigiert, die Hinweise zur Aufbewahrung sind aktualisiert. Der [manuelle Prüfplan](manual-web-test-plan.md) trennt den Gerätewiderruf von späteren Synchronisationstests.

## 21. Dezember 2026 – Mobile Installation und Einladungen

Mit [df93a51](https://github.com/Tobael/fair-money/commit/df93a51) als Vorabversion zum Testen bereitgestellt.

- iOS, iPadOS und Android erhalten passende Installationshinweise. Am Desktop erfolgt die Installation über den Browser.
- Einladungen bleiben bei blockierter Zwischenablage oder fehlendem Speicher vollständig kopierbar. Verspätete Vorschauen früherer Links werden verworfen.
- Bei erkannten eingebetteten Browsern erklärt die App den Wechsel zu Safari, Chrome oder zur installierten App. Messenger zeigen Logo und allgemeine Beitrittshinweise.
- Vor dem Erstellen einer Identität prüft die App Schreibzugriffe auf IndexedDB. Bei blockierten Einstellungen gelten Sprach- und Relay-Wechsel bis zum Neuladen.
- In beiden Sprachen zeigt die Navigation nur ein Pfeilsymbol pro Aktion.

## 19. Dezember 2026 – Einladungen, PWA und kryptografische Migration

Der [Teststand](https://github.com/Tobael/fair-money/commit/d3cba15) baut auf dem [Stabilitätsbuild](https://github.com/Tobael/fair-money/commit/4e3eb91), dem [Dokumentationsportal](https://github.com/Tobael/fair-money/commit/bdd66be) und dem [Lesepfad](https://github.com/Tobael/fair-money/commit/86946a6) auf. Messenger- und Browsertests auf echten Geräten sowie die externe Prüfung stehen aus. Siehe [Prüfprotokoll](manual-web-test-results.md).

### Neu

- Neue Identitäten und Geräte signieren mit ML-DSA-65. Gemischte Ed25519- und ML-DSA-Verläufe verwenden dieselben Berechtigungsregeln.
- Der Geräteschlüsselwechsel autorisiert den Nachfolger und widerruft den Vorgänger atomar. Stammidentität und Gruppenverlauf bleiben erhalten.
- Neue Relay-Bereiche verwenden versionierte AES-256-GCM-Nachrichten mit authentifizierter Gruppen- und Vorgangs-ID.
- Reproduzierbare Testvektoren für kompakte Einladungen, Relay-Verschlüsselung und ML-DSA-Vorgänge.
- Installierbare PWA mit eigenständiger Ansicht, App-Symbolen und versioniertem Offline-Cache. Die Einstellungen zeigen Speicherzusage, Installation und Sicherung. Nach dem Beitritt und in der Übersicht erscheint die Hauptadresse. Unterstützte Browser können den Installationsdialog öffnen.
- Docusaurus-Portal mit Anleitungen, Architektur, lokaler Suche, Mermaid-Diagrammen und dieser Übersicht.

### Geändert

- Gemeinsamer Client für Browser und installierte PWA. Auf iOS erfolgt die Installation über den Home-Bildschirm.
- Offene Gruppenlinks erlauben mehreren Identitäten die Wahl eines freien Platzes. Format 2 verwendet einen gebundenen ML-DSA-65-Nachweis. Der Seed bleibt geheim. Widerruf ist auch bei voller Gruppe möglich. Bisherige Einmal-Links behalten ihre Bedeutung.
- AES-256-GCM-verschlüsseltes CBOR verkürzt persönliche und offene Beispiellinks von 805 und 745 auf 417 und 395 Zeichen. Vorhandene JSON-Links des Protokolls v2 bleiben lesbar.
- Die Einstellungen zeigen die Signaturverfahren. Eine Ed25519-Stammidentität kann ML-DSA-65-Geräte aufnehmen.
- Direkte Traefik-Route mit Ratenbegrenzung und Cloudflare-Prüfung. Der eigene Anubis-Container entfiel.
- Anwendung und Dokumentation liegen gemeinsam auf `main`. GitHub Pages veröffentlicht von dort. CI und App-Container nutzen Node.js 24 LTS.
- Abhängigkeiten nach Sicherheitsprüfung aktualisiert, darunter `ws` 8.23.4 im Relay.

### Behoben

- Das Einladungsfragment bleibt bei Einrichtung und Import erhalten. Fehlt der Schlüssel, erklärt eine eigene Meldung das Einfügen des Originallinks.
- Die Linkeingabe deaktiviert Großschreibung, Autokorrektur und Rechtschreibprüfung. Sie zeigt die vollständige URL und lokale Identität.
- Verbrauchte und widerrufene Links, fehlende Plätze und fehlender Verlauf werden vor Bestätigung erkannt. Mitglieder können die Gerätefreigabe nachholen, ohne erneut einen Platz zu beanspruchen.
- Parallele Zulassungsanfragen teilen sich einen Nachweis. Doppelte Antworten stören die Kontrollabfrage nach dem Versand nicht mehr.

Stammschlüsselwechsel, ML-KEM und Gruppenschlüsselepochen sind [geplant](design/15-cryptographic-agility.md).

## 25. November 2026 – Mehrere Geräte und Ausgabenübersicht

### Neu

- Passwortgeschützte Sicherungen enthalten geprüfte lokale Gruppenverläufe und Zugänge. Gruppen funktionieren direkt offline. Ein privates verschlüsseltes Verzeichnis vermittelt später hinzugekommene Gruppen.
- Geräteanmeldung und Widerruf gelten für die gesamte Identität, einschließlich später entdeckter Gruppen.
- Summen nach Währung, Sortierung nach Datum und Gruppierung nach Zahler.
- Eigenes Werkzeug für ältere Dateien ohne Verlauf. Es ruft verfügbare Relay-Daten ab und erstellt eine aktuelle Sicherung.

### Behoben

- Nach unvollständigem Abruf werden lokale Vorgänge erneut gesendet. So kann ein Mitglied ein gekürztes oder ersetztes Relay wieder befüllen.
- Zeitlimits, Prüfung des Seitenfortschritts und Erkennung verlorener Schreibvorgänge. Unabhängige Gruppen synchronisieren auch bei Ausfall eines anderen Relays oder des Verzeichnisses.
- Lokal gelöschte Gruppen bleiben entfernt. Der Import prüft Sicherungen vor dem atomaren Austausch und weist widersprüchliche Zugänge zurück.
- Sensible Synchronisationsprotokolle entfernt und Cloudflare-Prüfung vor Auswertung von Besucheradressen verschärft. Der damals vorgeschaltete Anubis-Schutz entfiel im Dezember.
- Abhängigkeiten nach der Sicherheitsprüfung aktualisiert.

**Quellstand** [87175d2](https://github.com/Tobael/fair-money/commit/87175d2), [1a741dd](https://github.com/Tobael/fair-money/commit/1a741dd), [69bd505](https://github.com/Tobael/fair-money/commit/69bd505), [fd60d65](https://github.com/Tobael/fair-money/commit/fd60d65), [a9fc8aa](https://github.com/Tobael/fair-money/commit/a9fc8aa), [a9b9e2a](https://github.com/Tobael/fair-money/commit/a9b9e2a).

## 10. November 2026 – Bereitstellung

Der Zugriff auf die WireGuard-Konfiguration unter Ubuntu 26.04 wurde korrigiert, sodass der Bereitstellungsauftrag wieder eine Verbindung herstellen konnte.

**Quellstand** [9ff3745](https://github.com/Tobael/fair-money/commit/9ff3745).

## 19. Juli 2026 – Schutz vor Relay-Missbrauch

- Grenzen für verschlüsselte Vorgänge, Gruppenspeicher und Gesamtspeicher, Bereiche, Verbindungen und Uploads je Quelle.
- Konfigurierbarer Arbeitsnachweis für neue Bereiche, gebunden an Gruppenkennung und Berechtigung.
- Optionale geschützte Speicherstatistik sowie gezieltes Löschen und Sperren von Bereichen.
- Prüfprotokoll für Identität, Einladungen, Korrekturen, Zahlungen, Offline-Nutzung, Übertragung und Messenger auf echten Geräten.
- Gemeinsame Übergabe der Relay-Konfiguration und des Verwaltungstokens. Betreiber können Kontingente und Zulassung selbst einstellen.

**Quellstand** [4f4886d](https://github.com/Tobael/fair-money/commit/4f4886d), [cc2aad2](https://github.com/Tobael/fair-money/commit/cc2aad2), [e410047](https://github.com/Tobael/fair-money/commit/e410047), [4ef1f4b](https://github.com/Tobael/fair-money/commit/4ef1f4b), [2bb9c2a](https://github.com/Tobael/fair-money/commit/2bb9c2a), [60c58a3](https://github.com/Tobael/fair-money/commit/60c58a3), [defe041](https://github.com/Tobael/fair-money/commit/defe041).

## 16. und 17. Juli 2026 – Weboberfläche und Plattformgrenzen

- shadcn/ui und Tailwind CSS für responsive Gruppen, Ausgaben, Einstellungen, Einrichtung, App und öffentliche Seiten. Verbesserte mobile Teilnehmerverwaltung und kleinere Routenpakete.
- Getestete Adapter für Relay-Wahl, Verbindung, Sprache, Lebenszyklus, Teilen, Downloads und Geräteinformationen.
- Passwortgeschützten Import und Export vereinheitlicht. Experimentelle QR-Codes mit vollständiger Identität entfernt und verschlüsselte Einmalbereiche für künftige Übergaben ergänzt.
- Überholte v1-Implementierung, Komponenten und Stile entfernt. Eigene Bestätigungsdialoge eingeführt.
- Relay-Routing, IPv4-Zustandsprüfung, Ersteinrichtung von Bereichen und native Abhängigkeiten im Container korrigiert.

**Quellstand** [38b9d4d](https://github.com/Tobael/fair-money/commit/38b9d4d), [75fc64d](https://github.com/Tobael/fair-money/commit/75fc64d), [5134a9c](https://github.com/Tobael/fair-money/commit/5134a9c), [8a642d0](https://github.com/Tobael/fair-money/commit/8a642d0), [9fb5339](https://github.com/Tobael/fair-money/commit/9fb5339), [7860448](https://github.com/Tobael/fair-money/commit/7860448), [1c31dcb](https://github.com/Tobael/fair-money/commit/1c31dcb), [3d4053c](https://github.com/Tobael/fair-money/commit/3d4053c), [3d4053c...2eed7b1](https://github.com/Tobael/fair-money/compare/3d4053c...2eed7b1), [1fc6107](https://github.com/Tobael/fair-money/commit/1fc6107).

## 15. Juli 2026 – Umstellung auf Protokoll v2

- Signierter Graph mit inhaltsbasierten IDs, parallelen Änderungen, deterministischer Prüfung und Projektion sowie Testvektoren für Kodierung und Konflikte.
- Feste Teilnehmerplätze vor dem Beitritt, persönliche und offene Einmal-Links, signierte Übernahmen und Widerruf.
- Unveränderliche Ausgabenkorrekturen und Aufhebungen, mehrere Währungen, Ausgleichszahlungen und Teilnehmerverwaltung.
- IndexedDB mit getrennten Gruppenzugängen und Schnittstellen für den gemeinsamen Webclient.
- Selbst betreibbares Relay mit geschützten Bereichen, Duplikaterkennung anhand der Vorgangs-ID, Cursor-Seiten und verschlüsseltem Mengenabgleich.
- Wiederherstellung durch andere Mitglieder und den für parallele Änderungen ungeeigneten linearen Verlauf entfernt. Passwortgeschützte Übertragung beibehalten.
- Falschen Gerätewiderruf bei der Einrichtung behoben. CI für Protokoll, Relay, Lint, Builds und Container eingerichtet.

**Quellstand** [ed0c96e](https://github.com/Tobael/fair-money/commit/ed0c96e), [9773dfc](https://github.com/Tobael/fair-money/commit/9773dfc).

## 8. und 9. März 2026 – Identitätsverwaltung und Zahlungen vor v2

- Namensänderungen übermittelt und selbst autorisierte Stammschlüsselwechsel im ursprünglichen Verlauf erprobt.
- Ausgleichszahlungen getrennt von Ausgabensummen erfasst.
- Einrichtung und Import verbessert.

**Quellstand** [998cc01](https://github.com/Tobael/fair-money/commit/998cc01), [9a7b114](https://github.com/Tobael/fair-money/commit/9a7b114), [16a167f](https://github.com/Tobael/fair-money/commit/16a167f).

## 19. bis 21. Februar 2026 – Frühe Synchronisation vor v2

- Verbindungsstatus ergänzt und Relay-Abgleich, Duplikate, Löschen und Verlassen von Gruppen verbessert.
- Automatische Gerätefreigabe, Gruppenaktualisierung, Identitätsimport und Währungen im damaligen Modell überarbeitet.

**Quellstand** [5bc0454](https://github.com/Tobael/fair-money/commit/5bc0454), [5adfb1a](https://github.com/Tobael/fair-money/commit/5adfb1a), [5adfb1a...02c1ef7](https://github.com/Tobael/fair-money/compare/5adfb1a...02c1ef7), [02c1ef7...80652ad](https://github.com/Tobael/fair-money/compare/02c1ef7...80652ad).

## 14. bis 16. Februar 2026 – Name und Gerätewechsel vor v2

- Den Namen Fair Money eingeführt, Gestaltung, Datenschutz und rechtliche Seiten ergänzt.
- Erste verschlüsselte Dateisicherungen, eigene Import- und Exportkomponenten und experimentelle QR-Übertragung eingeführt. Die vollständige QR-Übertragung und die damaligen Wiederherstellungsverfahren entfielen später.
- Gerätegruppen synchronisiert und Formulare, Laden von Gruppen, Zugriffsfehler und Kameranutzung verbessert.

**Quellstand** [4a873fa](https://github.com/Tobael/fair-money/commit/4a873fa), [d731790...88250cd](https://github.com/Tobael/fair-money/compare/d731790...88250cd), [b6778de](https://github.com/Tobael/fair-money/commit/b6778de), [22b7671](https://github.com/Tobael/fair-money/commit/22b7671), [f92e5ca](https://github.com/Tobael/fair-money/commit/f92e5ca), [77403fa](https://github.com/Tobael/fair-money/commit/77403fa), [9e3c489](https://github.com/Tobael/fair-money/commit/9e3c489).

## 13. Februar 2026 – Projektstart

- TypeScript-Kern, React-App, SQLite-Relay und Bereitstellung mit lokalen Identitäten, verschlüsseltem Gruppenabgleich, Salden und Einladungen eingerichtet.
- Erster signierter Verlauf, Relay- und experimenteller Direkttransport sowie Grundlagen für Einheiten- und Integrationstests. Im Juli ersetzte v2 das ursprüngliche Protokoll.
- Erste Korrekturen an Bereitstellung, Datenbankstart, Beitritt und Gruppenerstellung.

**Quellstand** [580867f](https://github.com/Tobael/fair-money/commit/580867f), [580867f...1de6622](https://github.com/Tobael/fair-money/compare/580867f...1de6622).

Der [vollständige Git-Verlauf](https://github.com/Tobael/fair-money/commits/main/) enthält alle Änderungen, Zwischenstände und Zusammenführungen.
