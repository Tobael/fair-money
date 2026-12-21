# Produkt- und Umsetzungsplan für Fair Money

> Stand vom 21. Dezember 2026. Die Ausrichtung ist bestätigt. Dieser Plan beschreibt die nächsten Umsetzungsschritte.

Der [Ausblick](08-roadmap.md) fasst die Reihenfolge zusammen. Browser und installierte PWA für iOS, Android und Desktop verwenden dieselbe React-Oberfläche. Dauerhafte lokale Daten und Offline-Start haben Vorrang.

Die Anwendung ist eine Vorabversion. Für v1-Code, Entwicklungsspeicher, Schnittstellen und signierte v1-Verläufe ist keine Kompatibilität erforderlich. Entferne abgelöste Implementierungen und Tests, sobald der Ersatz in v2 angebunden ist. Baue keine v1-Migrationsschicht ein.

Ab 0.9.0 prüft der lokale Gruppendienst vor dem Signieren pro Währung, ob die Zahlung gedeckt und ein zu deaktivierender Platz ausgeglichen ist. Die Prüfung verwendet den lokal bekannten Verlauf. Getrennte Geräte können parallel Zahlungen erfassen.

Der aktuelle Entwicklungsstand kennzeichnet Zahlungen derselben Person in derselben Währung als parallel, wenn keine der beiden Buchungen im Vorgängerverlauf der anderen liegt. Beide zählen zum Saldo. Zeitstempel dienen der Anzeige. Die App speichert die Archivwahl als lokalen IndexedDB-Eintrag, getrennt von Löschmarkierungen. Sie hat keinen Einfluss auf Sicherung, Abgleich oder Salden und wird beim Ersetzen der Identität zurückgesetzt.

Der Release-Kandidat ergänzt die signierte Historie um Stornos und das erneute Öffnen deaktivierter Plätze. Importe erzeugen nach der Vorschau eine Kette einzeln signierter Vorgänge. Vor dem gemeinsamen Schreiben prüft eine IndexedDB-Transaktion den bekannten Verlauf erneut. Die Ausgabenerfassung speichert exakte Einzelbeträge. CSV-Dateien und die Archivwahl werden nicht an das Relay übertragen.

## 1. Produktziele

Fair Money soll als quelloffene Anwendung gemeinsame Ausgaben und Schulden vertraulich verwalten.

- Vollständige Web-App und installierbare PWA aus demselben React-Code.
- Ende-zu-Ende-verschlüsselte Gruppendaten, Offline-Bearbeitung und späterer Abgleich.
- Unabhängig betreibbare Relays und kein zentraler Kontodienst.
- Personen vor dem Beitritt hinzufügen und an Ausgaben beteiligen.
- Persönliche Einmal-Links sowie wiederverwendbare offene Links mit Wahl eines zulässigen freien Platzes.
- Verlorene Einladungen durch den Ersteller widerrufen und ersetzen.
- Nachvollziehbare, unveränderliche Korrekturen und Aufhebungen.
- Keine Wiederherstellung privater Schlüssel durch andere Mitglieder.

Eine gemeinsame HTTPS-Domain darf Einladungen weiterleiten. Sie darf weder deren Inhalte speichern noch ein eigenes Relay ausschließen.

## 2. Installierte App und Haltbarkeit lokaler Daten

WhatsApp, Telegram und andere Messenger öffnen Links teilweise mit eigener IndexedDB und eigenem Einstellungsspeicher. Eine Safari-Identität ist dort oder in der installierten App möglicherweise nicht vorhanden. Installiere Fair Money auf dem Home-Bildschirm und erstelle oder importiere die Identität in dem Kontext, den du dauerhaft nutzen willst.

Eine eigenständige iOS-Web-App hat getrennten Speicher. Für die eigene Domain gilt die Ausnahme von WebKits Sieben-Tage-Regel zum Tracking-Schutz. WebKit berücksichtigt die Installation und weitere Merkmale bei der Speicherzusage. Die App beantragt dauerhaften Speicher und zeigt das Ergebnis in den Einstellungen. Das Löschen von Websitedaten, Deinstallation oder Geräteverlust können Schlüssel trotzdem entfernen. Verschlüsselte Sicherungen bleiben wichtig. Siehe [WebKits Ausnahme](https://webkit.org/blog/11338/), [Speicherrichtlinie](https://webkit.org/blog/14403/updates-to-storage-policy/) und [Apple-Anleitung](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios).

Das Manifest definiert die eigenständige Ansicht und eine feste Startadresse. Der Service Worker hält den versionierten statischen App-Rahmen und alle nachgeladenen Routen vor. Für Einladungen nutzt er einen kanonischen Eintrag. Nur Build-Dateien liegen im Cache. Verlauf, Identität und Relay-Zugang bleiben in IndexedDB. Nach vollständigem Download übernimmt der neue Service Worker alle Fenster. Jedes Fenster vergleicht seine Build-ID mit der des aktiven Workers. Nach einer Interaktion wartet das Fenster mit dem Neuladen bis zum nächsten Pfadwechsel. Für nachgeladene Module bleibt bei offenen Fenstern der vorherige Build verfügbar. Bei einer ausdrücklichen Aktualisierung prüft die App die Build-ID über `/version.json` und aktiviert den vollständig installierten Worker. Bei gleicher Version lädt der Worker alle statischen Dateien gemeinsam neu. Die separate Seite `/reload.html` bleibt außerhalb der zwischengespeicherten Routen. Bei erneuter Verbindung synchronisiert die App verschlüsselte Vorgänge.

```mermaid
flowchart TD
    React[React-App] --> Browser[Browser-Tab]
    React --> PWA[Installierte PWA]
    Browser --> BrowserStore[(Browser-IndexedDB)]
    PWA --> AppStore[(App-IndexedDB)]
    Browser --> Shell[Statischer Cache je Kontext]
    PWA --> Shell
    Browser --> Relay[Gewähltes Relay]
    PWA --> Relay
```

Speicher und Cache gehören zum jeweiligen Kontext. Installation, Offline-Neustart, Aktualisierung und längerfristige Speicherung unter iOS erfordern [manuelle Tests](../manual-web-test-plan.md).

## 3. Paketstruktur

Browser und PWA verwenden dieselben Paketgrenzen.

```mermaid
flowchart LR
    UI[React und PWA] --> Core[Befehle und Projektion]
    Core --> Protocol[Schemata und Rechte]
    UI --> WebStorage[IndexedDB und Adapter]
    UI --> Shell[Statischer Cache]
    Core --> Relay[Verschlüsselter Transport]
```

### Erforderliche Schnittstellen

Browserzugriffe gehören hinter Plattformschnittstellen. Die Geschäftslogik benötigt mindestens folgende Funktionen.

```ts
interface IdentityStore {
  load(): Promise<Identity | null>;
  save(identity: Identity): Promise<void>;
  clear(): Promise<void>;
}

interface LedgerStore {
  append(groupId: GroupId, operation: Operation): Promise<void>;
  get(groupId: GroupId): Promise<Operation[]>;
  deleteLocalGroup(groupId: GroupId): Promise<void>;
}

interface LinkReceiver {
  getInitialUrl(): Promise<string | null>;
  subscribe(handler: (url: string) => void): () => void;
}
```

Speicheradapter müssen die Vertragstests bestehen. Tab und PWA müssen denselben Protokollzustand erzeugen.

## 4. Einladungen und Links

Die kanonische Einladung ist ein gewöhnlicher HTTPS-Link der Form `https://join.fairmoney.example/invite/<opaque-or-encrypted-token>`. Er öffnet die Beitrittsseite. Die automatische Übergabe an installierte Apps hängt von der Plattform ab. Empfänger können die vollständige URL in **Gruppe beitreten** einfügen. Der statische Host setzt kein zentrales Relay voraus.

Einmal-Links verwenden `https://join.example/invite/1.<ciphertext>#key=<decryption-key>` und wiederverwendbare Links `https://join.example/invite/2.<ciphertext>#key=<decryption-key>`. Der Pfad enthält AES-256-GCM-verschlüsseltes CBOR. Das Fragment mit dem zufälligen Schlüssel bleibt beim Browser und muss bei jeder Übergabe erhalten bleiben. Frühere verschlüsselte JSON-Links ohne Präfix bleiben lesbar.

Eine Einladung enthält Relay-Adresse, Gruppenzugang, Gruppengeheimnis, Übernahmeberechtigung, gegebenenfalls Ablaufhinweis und Authentifizierungsdaten. Persönliche Einladungen nennen die feste Platz-ID. Bei offenen Links wählt jede neue Stammidentität nach dem Laden des Verlaufs einen zulässigen freien Platz. Der Nachweis bindet Platz und Identität. Der wiederverwendbare Signatur-Seed bleibt im verschlüsselten Link.

Einrichtung und Beitritt erklären getrennte Speicher. Empfänger können Links kopieren, vor Ort fortfahren oder eine verschlüsselte Identität importieren. Installationshinweise erscheinen nur bei erkanntem iOS, iPadOS und Android. Für iOS erklären sie Safari und den Home-Bildschirm. Android erhält Systemdialog oder Menüanleitung. Am Desktop bleiben die Browserfunktionen verfügbar.

Mobile WebViews und Messenger-Kennungen können einen ausblendbaren Hinweis auslösen. Die Erkennung ist näherungsweise. Das Ausblenden gilt für die Sitzung. Der Link bleibt bei Speicherfehlern kopierbar. Vorschauen verwenden nur allgemeine Angaben und das öffentliche App-Symbol.

Bei leerem Speicher prüft die App Schreiben, Lesen und Löschen in einer IndexedDB-Transaktion vor der Einrichtung. Bestehende Identitäten lädt sie unabhängig davon. Sprache und Relay liegen in `localStorage`. Scheitert das Speichern, gilt die Auswahl bis zum Neuladen. Die Einstellungen erklären dies.

Vor der Platzwahl prüft die App die signierte Ausstellung, Verbrauch, Widerruf und Eignung. Fehlender Verlauf wird gesondert angezeigt. Mitglieder können die Gruppe erneut öffnen und ihre Gerätefreigabe abschließen. Neue offene Links gelten unabhängig voneinander und lassen sich auch bei voller Gruppe widerrufen.

## 5. Mitgliedschaft über feste Plätze

Ein freier Platz kann schon vor dem Beitritt an Ausgaben teilnehmen.

```ts
interface ParticipantSlot {
  participantId: string;
  displayName: string;
  status: 'unclaimed' | 'claimed' | 'disabled';
  claimedRootPublicKey?: PublicKey;
  createdBy: ParticipantId;
}
```

Ausgaben verwenden `participantId`. Alice, Bob und Charlie lassen sich schon vor der Installation anlegen und abrechnen.

### Übernahme

1. Der Ersteller legt einen freien Platz an.
2. Er stellt eine einmalige Berechtigung dafür aus, optional mit Ablaufhinweis.
3. Der Empfänger öffnet den Link in Browser oder PWA.
4. Die App zeigt den vorgesehenen Platz.
5. Der Empfänger bestätigt und bindet seinen lokal erzeugten öffentlichen Stammschlüssel.
6. Die Berechtigung ist verbraucht.

Neue offene Links verwenden `any-unclaimed-slot-reusable` mit eigenem öffentlichem ML-DSA-65-Schlüssel. Jede neue Identität wählt einen freien Platz und signiert einen gebundenen Nachweis mit dem Seed der Einladung. Verschiedene Plätze und Identitäten können parallel beitreten. Eine Identität darf auf diesem Weg nur einen aktiven Platz belegen. Der Link gilt bis zum Widerruf auch für später hinzugefügte Plätze. Zurückgesetzte Plätze benötigen eine neue Berechtigung. Ältere `any-unclaimed-slot`-Einladungen bleiben einmalig.

Der Ersteller darf niemals private Schlüssel anderer Teilnehmer erzeugen oder aufbewahren.

### Verlorene Einladung

Für freie Plätze können ausstehende Berechtigungen widerrufen und mit derselben Teilnehmer-ID neu ausgestellt werden. Nach Identitätsverlust ist eine Neuzuweisung eine ausdrückliche und nachvollziehbare Übertragung der Kontrolle. Die Oberfläche muss davor warnen. Sie stellt den früheren Schlüssel nicht wieder her.

### Verwaltungsrechte

Zunächst darf nur der Ersteller Plätze anlegen, umbenennen, zurücksetzen oder sperren sowie Einladungen ausstellen und widerrufen. Später ist ein ausdrückliches Rollenmodell möglich.

## 6. Signierter Vorgangsverlauf

Ein gerichteter azyklischer Graph ermöglicht parallele Offline-Änderungen mit denselben Vorgängern. Die deterministische Auswertung erhält gültige Zweige. Die [Spezifikation](../protocol/v2/README.md) beschreibt Kodierung, Berechtigungen und Konflikte.

| Bereich | Umgesetzte Vorgänge |
|---|---|
| Gruppe | `GroupCreated` |
| Plätze | `ParticipantSlotCreated`, `ParticipantSlotRenamed`, `ParticipantSlotClaimed`, `ParticipantSlotReset`, `ParticipantSlotDisabled` |
| Einladungen | `ClaimCapabilityIssued`, `ClaimCapabilityRevoked` |
| Ausgaben | `ExpenseCreated`, `ExpenseCorrected`, `ExpenseVoided` |
| Zahlungen | `SettlementCreated` |
| Geräte | `DeviceAuthorized`, `DeviceRevoked` |

Jeder Vorgang benötigt Protokollversion, inhaltsbasierte eindeutige ID, Gruppenkennung, Vorgängerverweise, Lamport-Zähler, öffentlichen Akteurschlüssel, Signatur, geprüfte typisierte Nutzdaten und eine Berechtigungsregel. Der signierte Verlauf macht Manipulationen erkennbar. Ein Konsensverfahren ist nicht implementiert.

## 7. Ausgaben bearbeiten

`GroupServiceV2.correctExpense()` erzeugt genau eine signierte `ExpenseCorrected`-Operation mit ursprünglicher ID und vollständigen Ersatzdaten. Eine Aufhebung ist ein getrennter Vorgang. Die React-Oberfläche zeigt wirksame Ausgaben mit Bearbeitungsfunktion und blendet aufgehobene aus. Tests decken den Korrekturpfad ab.

### Prüfstand

- 102 Kerntests für Vektoren, bestehende Formate, kompakte Links, gemischte Signaturen, überlappende Zulassungsanfragen und parallele Übernahmen.
- 31 Relay-Tests für persönliche, ältere offene und wiederverwendbare Einladungen, Identitätsverzeichnis, Zulassung, Seiten, Bearbeitung und Widerruf.
- 130 Webtests einschließlich älterer Sicherungen, Dateiprüfung, Vorschau, Beitritt, Offline-Übertragung, atomarer Speicherung, Schlüsselwechsel, Gruppenerkennung, Relay-Wiederbefüllung, Widerruf und Cache.
- Die bisherigen Node.js-24-Container bestanden lokale Zustandsprüfungen. Ein isoliertes Chromium-Profil behielt das Fragment bei der Einrichtung und trat einer Ed25519-Gruppe bei. Ein separates Profil behielt Identität und Gruppe über einen vollständigen Offline-Neustart. Einstellungen und Einladungsroute luden offline. Nur statische Dateien lagen im Cache. Echte Gerätetests stehen aus.
- Lint und Produktionsbuild bestehen. `better-sqlite3` 12.11.1 unterstützt Node 26. Frühere Warnungen zu großen Paketen und gemischtem Laden des Exports sind behoben.

Offen bleiben die endgültige Bearbeitungsregel, eine sichtbare Korrekturhistorie und Browsertests mit Bearbeitung, Synchronisation, Neuladen und zweitem Teilnehmer. Die signierte Konfiguration unterstützt gemeinsame Bearbeitung, Erstellerrecht und Autorenrecht.

## 8. Entfernte Wiederherstellungsverfahren

Entfernt wurden `RecoveryManager`, schwellenbasierte `RootKeyRotation`, Mitzeichnungen, Oberfläche, Routen und Tests zur gruppengestützten Wiederherstellung.

Übertragung auf eigene Geräte, passwortgeschützter Export und Import, Geräteaufnahme und Widerruf bleiben erhalten. Die administrative Neuzuweisung eines Platzes ist ein eigener Vorgang. Der selbst autorisierte Stammschlüsselwechsel gehört zur geplanten [kryptografischen Migration](15-cryptographic-agility.md).

## 9. Anforderungen an Relays

Jeder soll ein Relay aus dokumentiertem Quellcode oder Container-Images betreiben können. Clients wählen es selbst. Die verschlüsselte Einladung enthält das Ziel. Signierte Vorgänge regeln die Übernahme, das Relay führt kein Einladungsverzeichnis.

- Keine Klartexte oder Entschlüsselungsschlüssel entgegennehmen.
- Vor Lesen, Schreiben und Abonnement die Berechtigung prüfen. Erratene Gruppen-IDs reichen nicht aus.
- Nachrichten vor Speicherung prüfen und anhand der authentifizierten Vorgangs-ID deduplizieren.
- Größe, Verbindungen und Raten begrenzen. Wiederholungen und seitenweise Abrufe unterstützen.
- Aufbewahrung, Löschung, Sicherung, Überwachung und Updates dokumentieren. Zustandsprüfung und Compose-Beispiele anbieten.

## 10. Sicherheitsregeln

1. Betreiber können Gruppeninhalte nicht lesen.
2. Private Identitätsschlüssel erscheinen nie in Links oder Relay-Daten.
3. Berechtigungen gelten für eine Gruppe. Persönliche und bisherige offene Einladungen sind einmalig. Wiederverwendbare Links erlauben bis zum Widerruf je neuer Stammidentität einen geeigneten aktiven Platz.
4. Nach bekanntem Widerruf oder Verbrauch scheitert die Übernahme. Parallele Übernahmen haben eindeutige Konfliktregeln. Ablaufzeiten sind mangels verlässlicher gemeinsamer Uhr Hinweise.
5. Ersatzeinladungen verändern weder frühere IDs noch Salden.
6. Netzwerkdaten werden vor Verarbeitung nach Schema geprüft.
7. Alle Vorgänge werden authentifiziert und nach eindeutigen Regeln zugelassen.
8. Ein böswilliges Relay kann verschlüsselte Daten verzögern, weglassen, wiederholen oder umsortieren, aber keine gültigen Vorgänge fälschen.
9. Dieselben gültigen Vorgänge ergeben im Browser und in der PWA denselben Zustand.
10. Geheimnisse gehören nie in normale Protokolle.

## 11. Migrationsphasen

### Phase A – Stabilisieren

- [x] Atomare Korrektur erhalten, Lint reparieren und SQLite-Abhängigkeit aktualisieren.
- [x] CI mit Tests, Build, Lint und Relay-Containerprüfung einrichten.
- [x] Schlüssel- und Protokollausgaben reduzieren, Speicher und Netzwerkeingang auf Schemata prüfen.
- [x] Entwurf und Abläufe mit v2-Begriffen und Mermaid dokumentieren.

Abschlusskriterium ist ein reproduzierbarer Ausgangsstand mit erfolgreicher CI.

### Phase B – Plattformadapter

- [x] Identitäts- und Verlaufsspeicher trennen, auf IndexedDB umstellen und vorübergehende Migrationen aus `localStorage` entfernen.
- [x] Verträge für Einträge, Reihenfolge, Zustand, Identität, Isolation und Löschung testen. Dauerhaften Speicher beantragen und Zusage, Ablehnung oder fehlende Unterstützung anzeigen.
- [x] `LinkReceiver` und `/invite/<token>` einführen. Fragment bei Einrichtung und Import erhalten. Fehlenden Schlüssel getrennt melden, vollständiges Einfügen anbieten und Weiterleitungen für beide Einladungsarten testen.
- [x] Anubis durch direkte begrenzte Traefik-Route ersetzen. Am 19. Dezember wurden Frontend, Dateien, Ursprungssperre und Entfernung des Containers geprüft. Siehe [Traefik](../traefik-security.md).
- [x] Geräteangaben, Relay-Wahl, Abgleich, Verbindung und Teilen über getestete Adapter führen.

Abschlusskriterium ist gleiches Browserverhalten auch nach Neuladen und offline.

### Phase C – Protokoll v2 spezifizieren

- [x] Kanonisches Schema, Berechtigungen, Graph, Endpunkte und Auswertungsreihenfolge festlegen.
- [x] Plätze, persönliche Einladungen, Erstellerrechte, Zurücksetzen, Bearbeitung, Aufhebung und Zahlungen definieren. Zurücksetzen und Bearbeitungsrechte bleiben vorläufig.
- [x] Ausführbare JSON-Vektoren für Kodierung, Hashes, Signaturen, Übernahmen, Korrekturen und Aufhebungen veröffentlichen.
- [x] v1-Verlauf und -Speicher ohne Migration ausschließen.

Zwei unabhängige Implementierungen sollen aus der [Spezifikation](../protocol/v2/README.md) identische Hashes und Zustände berechnen können.

### Phase D – TypeScript-Implementierung

- [x] Strikte Typen, Schemata, Erzeugung, Hashes, Signaturen und Prüfung für v2 sowie getrennten dauerhaften IndexedDB-Speicher einführen.
- [x] Gruppendienst für lokale Befehle, Einladungen, fremde Vorgänge, Projektion und Löschen anbinden. Zufällige Gruppen- und Relay-Geheimnisse getrennt speichern.
- [x] Gruppenerstellung, dauerhafte Übersicht, Details, Plätze, Einladungen, Ausgaben, Korrekturen, Zahlungen und regelmäßigen Abgleich im Webclient verbinden.
- [x] Alte v1-Laufzeit, persönliche Gerätegruppen, Verwaltung, Synchronisation, Adapter, Hilfsfunktionen, öffentliche Exporte, Ansichten und Tests entfernen.
- [x] Vorgangsgraph prüfen, Konflikte reproduzierbar auswerten, Mitgliedschaft, Geräte, Ausgaben und Zahlungen kausal autorisieren. Alle Projektionen einschließlich Salden und Graphendpunkten berechnen.
- [x] Epochen beim Zurücksetzen und dauerhafte Gerätesperren umsetzen. Typisierte Befehle für Ursprung, Nachfolger, Einladungen, Plätze, Geräte, Ausgaben und Zahlungen einführen.
- [x] Ausstellung und passenden HTTPS-Link gemeinsam erzeugen. Persönliche Einmal-Links ersetzen und widerrufen, alte offene Einmal-Links bewahren und wiederverwendbare Links mit gebundenem ML-DSA-65-Nachweis und Format 2 unterstützen.
- [x] Bestätigung, Platzwahl, Signatur, Geräteaufnahme und fehlenden Verlauf in der Beitrittsansicht behandeln.
- [x] Aufteilung nach Teilnehmer-ID, unveränderliche Korrektur, Aufhebung und erneuten Versand verbinden. Individuelle Anteile gleich vorbelegen, Ausschlüsse neu verteilen und alle gewählten Anteile bearbeitbar halten.
- [x] Zahlungsvorschläge je Währung, vom Zahler signierte Zahlungen und Teilnehmerverwaltung mit Umbenennen, Sperren und Neuzuweisung umsetzen.
- [x] Geräteliste, Widerruf und [Übertragung](11-multi-device-sync.md) verbinden. Sicherungen enthalten Stammidentität, Zugänge und lokalen Verlauf. Vollständig prüfen, atomar ersetzen und neues Gerät lokal autorisieren.
- [x] Gemeinsame Sicherungsfunktion für App und [Werkzeug](../identity-export-recovery.md) verwenden. Nur das Werkzeug ergänzt reine Zugangsdaten mit geprüftem Relay-Verlauf. Passwortverschlüsselung und Inhaltsformat bleiben unabhängig.
- [x] Verschlüsseltes privates Verzeichnis, automatische Erkennung und dauerhaftes Geräteregister einführen. Lokale Löschungen respektieren und fehlende Verläufe erneut abrufen.
- [x] Gerätesignaturen für Verwaltung nutzen, Widerruf anzeigen und lokale Erfolge bei Netzfehlern erhalten. Veraltete Beitrittswege entfernen und Geräteübertragung bewahren.
- [x] AES-256-GCM und CBOR für neue Links, frühere JSON-Links, Ed25519 und gemischte Verläufe unterstützen. ML-DSA-65 für neue Identitäten und Geräte sowie atomaren Geräteschlüsselwechsel einführen. Relay-Format neuer Bereiche authentifizieren.
- [ ] Stabile Identitäts-IDs, authentifizierte Schlüsselwechsel, Prüfpunkte, ML-KEM-768 und Gruppenschlüsselepochen gemäß [Migrationsentwurf](15-cryptographic-agility.md) umsetzen.

Der vollständige lokale Gruppenablauf und Eigenschaftstests müssen ohne Netz funktionieren.

### Phase E – Relay und Synchronisation

- [x] Zugänge für Lesen, Schreiben und Abonnements prüfen, per Vorgangs-ID deduplizieren, Absender- und Lamport-Metadaten entfernen, Cursor-Seiten begrenzen und Fehlzugriffe testen.
- [x] Ungenutzte Direkttransporte, Signalisierung und kombinierten Transport entfernen. Betrieb, Sicherung, Aufbewahrung und Aktualisierung dokumentieren.
- [x] Auch bei fehlenden Vorgängern alle lokalen Daten erneut senden und danach den Abruf prüfen. Fristen, Verbindungsfehler, Schemata und Seitenfortschritt absichern. Unabhängige Relays trotz Verzeichnisausfall abgleichen.
- [x] Fehlende Verläufe erklären. Wiederbefüllung aus einer lokalen Kopie und parallele Änderungen in entgegengesetzter Zustellreihenfolge testen.
- [x] Relay für neue Gruppen wählen und über die Einladung weitergeben. Offline-Zustand anzeigen und interne Gerätegruppen ausblenden.
- [x] Größen-, Bereichs- und Ratenlimits je Quelle über Verbindungen hinweg umsetzen. Arbeitsnachweis für neue Bereiche an UUID und Berechtigung binden. Gleichzeitige Zulassungsanfragen bündeln und doppelte Antworten vor der Kontrollabfrage testen.
- [x] Optionale geschützte Statistiken und gezieltes Löschen und Sperren ohne Einsicht in Inhalte anbieten.

Getrennte Geräte müssen über Projekt-Relay und eigenes leeres Relay denselben Zustand erreichen.

### Phase F – PWA und echte Geräte

- [x] Externe Relay-Konfiguration, Web-Image, Zustandsprüfung, abgesicherte Bereitstellung, Builds und manuelle Prüfliste einrichten.
- [x] shadcn/ui und Tailwind einführen und Routen sowie Übertragung bei Bedarf laden.
- [x] QR-Code mit vollständiger Identität entfernen und verschlüsselten Dateitransfer beibehalten.
- [x] Manifest, Symbole, versionierten Offline-Cache einschließlich nachgeladener Routen sowie erneute HTTP-Prüfung von Startseite und Service Worker umsetzen.
- [x] Speicher beantragen, Ergebnis anzeigen, mobile Installation bei Einrichtung, nach Beitritt, in Übersicht und Einstellungen erklären. Hauptadresse und verfügbaren Systemdialog anbieten.
- [x] Verbrauchte, widerrufene und ungeeignete Links vor Bestätigung melden. Erneutes Öffnen durch Mitglieder, Abschluss der Gerätefreigabe und Widerruf bei voller Gruppe unterstützen.
- [x] Teststand [df93a51](https://github.com/Tobael/split-ledger/commit/df93a51) bereitstellen.
- [ ] [Gerätetests dokumentieren](../manual-web-test-results.md). Installation, Kalt- und Warmstart, Offline-Neuladen, Updates, lange Pausen und Messenger prüfen.
- [ ] Einmalige verschlüsselte Geräteübergabe über das Relay entwerfen. Der QR-Code enthält nur Verweis und Schlüssel.

Browser und installierte App müssen Identität und Gruppen nach Neustart und offline behalten. Einladungen müssen ohne Installation und nach dem Einfügen funktionieren. Das Speicherverhalten auf echten iOS- und Android-Geräten ist zu dokumentieren.

### Phase G – Veröffentlichung vorbereiten

- [x] Gemeinsames Docusaurus-Portal für Deutsch und Englisch mit lokalisierter Navigation, Suche und gemeinsamen Protokolldateien einrichten.
- [x] Relay-Betrieb, Umgebungsvariablen, Sicherungen, Aufbewahrung und Updates dokumentieren.
- [ ] OSI-Lizenz festlegen und bisherigen privaten Rechtevorbehalt in der README ersetzen.
- [ ] `CONTRIBUTING.md`, `SECURITY.md`, Verhaltenskodex, Architekturentscheidungen, Freigabeprozess und Kompatibilitätsregeln ergänzen.
- [ ] Kryptografie und Protokoll vor einer Sicherheitszusage extern prüfen lassen.

## 12. Testmatrix

| Szenario | Browser | iOS-PWA | Android-PWA | Desktop-PWA |
|---|---|---|---|---|
| Identität und Neuladen | Ja | Ja | Ja | Ja |
| Gruppe mit freien Plätzen | Ja | Ja | Ja | Ja |
| Link ohne installierte App | Ja | Entfällt | Entfällt | Ja |
| Offline-Kaltstart und Daten | Ja | Ja | Ja | Ja |
| Vollständigen Link einfügen | Ja | Ja | Ja | Ja |
| Speicherung nach langer Pause | Ja | Ja | Ja | Ja |
| Link bei laufender App | Ja | Ja | Ja | Ja |
| Eingebetteter Messenger-Browser | Ja | Ja | Ja | Entfällt |
| Persönliche Einmal-Einladung | Ja | Ja | Ja | Ja |
| Freie Platzwahl | Ja | Ja | Ja | Ja |
| Verbrauchte und widerrufene Links | Ja | Ja | Ja | Ja |
| Ersatzeinladung | Ja | Ja | Ja | Ja |
| Korrektur und Aufhebung | Ja | Ja | Ja | Ja |
| Parallele Offline-Bearbeitung | Ja | Ja | Ja | Ja |
| Eigenes und Projekt-Relay | Ja | Ja | Ja | Ja |

Zusätzlich sind fehlerhafte Schemata, gefälschte Signaturen, erratene Gruppen-IDs, wiederholte Berechtigungen, ungültige Neuzuweisung, fehlende oder umsortierte Relay-Daten, Übergröße, erschöpfte Kontingente und Konflikte zu prüfen.

## 13. Offene Entscheidungen

1. Welche OSI-Lizenz gilt künftig, etwa AGPL, GPL, MPL oder Apache-2.0?
2. Soll der bisher unterstützte Export und Import dauerhaft bleiben?
3. Reicht zum Zurücksetzen eines Platzes der Ersteller oder müssen weitere Personen zustimmen?
4. Welche Bearbeitungsrechte gelten für Ersteller, Autor und Zahler?
5. Ist eine gemeinsame statische Einladungsdomain gewünscht und wer betreibt sie?
6. Soll nach Stabilisierung von TypeScript v2 eine Implementierung in Rust oder WASM folgen?

## 14. Nächste Umsetzungsschritte

Lies diesen Plan vor Plattform- und Protokolländerungen. Prüfe `git status` und bewahre unabhängige Änderungen. Bestätige den Ausgangsstand mit Kerntests und vollständigem Build. Setze Migration und Gerätetests in kleinen Schritten fort. Halte den Webbuild funktionsfähig und bewahre die zugesicherte v2-Kompatibilität. Dokumentiere Entscheidungen und aktualisiere den Stand nach jedem abgeschlossenen Schritt.

## Proxy-Sicherheit vom 25. November 2026

Das Homelab prüft die Cloudflare-Gegenstelle vor Nutzung von `CF-Connecting-IP`. Mit `TRUST_PROXY_CLIENT_IP_HEADER=cf-connecting-ip` hängen Verbindungs- und Protokolllimits von dieser geprüften Adresse ab. Ein frei gesetzter erster `X-Forwarded-For`-Eintrag darf den Zähler nicht bestimmen. Eigene Proxys müssen `TRUST_PROXY` ausdrücklich konfigurieren und den gewählten Header bereinigen. Relay-Limits für Größe, Protokoll und Zulassung bleiben erforderlich.
