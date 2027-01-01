---
title: Änderungen
description: Entwicklungsmeilensteine aus dem Git-Verlauf von Fair Money.
---

# Änderungsverlauf

## 1. Januar 2027 – Fair Money 1.1.1

Bestehende v3-Identitäten, Gruppen und Sicherungen bleiben gültig. [Änderungen seit 1.1.0](https://github.com/Tobael/fair-money/compare/v1.1.0...v1.1.1)

- **[Schnellzugriff](flows/01-group-creation.md)** – Über die Lupe oder Strg+K bzw. ⌘K lassen sich Gruppen suchen und Aktionen öffnen. Auf dem Handy erscheint das Menü am unteren Bildschirmrand.
- **Gruppen und Ausgaben** – Die Mitgliederliste lässt sich einklappen. Die Gruppenverwaltung steht neben der Schaltfläche für neue Ausgaben. Die App bestätigt gespeicherte Ausgaben und meldet Fehler beim Erstellen oder Löschen von Gruppen.
- **Darstellung** – Die Startseite bietet eine Sprachwahl. Änderungen an Salden und Anteilen werden animiert, sofern das Gerät Bewegung zulässt und der angezeigte Betrag exakt bleibt. [Oberfläche](https://github.com/Tobael/fair-money/commit/c6b2be398763b11243b18a56cb60c4bef53ca0d9)
- **Einstieg** – Die Startseite öffnet die [Dokumentation in der gewählten Sprache](https://github.com/Tobael/fair-money/commit/143d3955653f36887810088d4fd2b0672fcf109c).
- **Import und Belege** – Die Importvorschau erkennt gruppierte Anteile und Zahlungen in Fair-Money-CSV-Dateien. Der Belegscan beendet die Preisspalte an der Summen- oder Zahlungszeile. [Korrekturen](https://github.com/Tobael/fair-money/commit/eb189dfd46025e5208ca2a7608b5a577136a3d59)
- **Entwicklung** – Die [Abhängigkeitsprüfung](https://github.com/Tobael/fair-money/commit/dedd64c2fdd7ab50ac6345c2e53f763e7b38079d) meldet bekannte Warnungen zum HTML-Minimierer der Dokumentation. Die Lint-Abhängigkeiten wurden aktualisiert.
- **Dokumentation und Sprache** – Die deutsche v3-Spezifikation und die Hinweise zu Relay-Betrieb, Gerätewechsel und Sicherungen wurden ergänzt. Datenschutz und Impressum folgen der gewählten Sprache. Die Datenschutzerklärung erläutert Browserspeicher, Offline-Cache und automatische Kursabfragen. Ein neuer Test vergleicht beide Dokumentationssprachen beim Build. Die Schaltflächen für Export und Löschung benennen jetzt die lokale Identität und die Gruppen.

## 27. Dezember 2026 – Fair Money 1.1.0

**Protokoll v3** ersetzt die bisherige Testversion. Lege eine neue Identität und neue Gruppen an oder importiere eine v3-Sicherung. Frühere Einladungen und Sicherungen gehören zum abgelösten Protokoll. Die App verwendet eine eigene IndexedDB und das Relay eine separate Datenbank. [Umstellung](https://github.com/Tobael/fair-money/issues/1) · [Änderungen](https://github.com/Tobael/fair-money/pull/2)

- **Aufteilung vom Beleg** – Wähle die Beteiligten pro Position oder für mehrere markierte Positionen aus. Die Aufteilung unterstützt gleiche Beträge, feste Beträge, Prozente und Anteile. Die App liest die Artikelspalte separat.
- **Relay-Betrieb** – Die Anleitung erklärt die Anforderungen an den öffentlichen Zugang und zeigt Docker Compose als Beispiel.
- **[Belege scannen](flows/03-adding-expense.md#beleg-scannen)** – Die App liest deutsche und englische Belege lokal. Du siehst den Fortschritt, prüfst die Preise und weist ausgewählte Positionen zu. [Scan](https://github.com/Tobael/fair-money/commit/79392e615b0d7984b7a369899b93539997d0ddd5) · [Positionen](https://github.com/Tobael/fair-money/commit/90a94250dbb859f17224dffd56ba0ed6c56f7589)
- **Ausgaben und Salden** – Die Kategorieauswahl schlägt vorhandene Namen vor. Die App zeigt ungefähre Gegenwerte mit den letzten verfügbaren EZB-Referenzkursen an und hält die Kurse offline bereit. [Kategorien](https://github.com/Tobael/fair-money/commit/e47e6d98295ffdb2f4af76cb9f9d3c9730b074ce) · [Umrechnung](https://github.com/Tobael/fair-money/commit/e1da22156217ee1d3b3d36b575b3aa6e49e75768)
- **Gruppe verwalten** – Export, Import, Verlauf und lokales Löschen haben eigene Reiter. Die PDF zeigt Zahlungen und Anteile je Person. Beim Import aus Excel oder CSV kannst du die Spalten zuordnen. Ein Wechsel des Reiters erhält die Vorschau. [Gruppenverwaltung](https://github.com/Tobael/fair-money/commit/5a66f201c3e998a948dc7e88e1ca29a13ec8346c)
- **Verlauf und Sicherheit** – Der Gruppengraph zeigt Vorgänger, parallele Änderungen und Zusammenführungen. Die Sicherheitsseite veranschaulicht Verschlüsselung, Prüfung und Entschlüsselung. [Verlauf und Animation](https://github.com/Tobael/fair-money/commit/c3c9939c03c61e0d89bc4ad7e6eb9b7a82def0d8)
- **Installation und Synchronisierung** – Mobile Hinweise bieten die Installation an, sofern der Browser sie unterstützt. Den v3-Hinweis kannst du dauerhaft schließen. Veraltete Tabs können nach einem Identitätswechsel keine Änderungen mehr speichern. Die App meldet fehlende Einträge und versucht den Abgleich erneut. Das Relay begrenzt WebSocket-Fragmente und prüft die Kodierung. [Änderungen](https://github.com/Tobael/fair-money/commit/8c87b65d9dc57605d416c63e59a6e2d8c75bf0da)
- **Dokumentation** – Die Vergleichstabelle verlinkt auf die Quellen. Die Häkchen bleiben auch nach dem Laden der Seite sichtbar. Impressum und Datenschutzerklärung stehen im Fußbereich. [Vergleich](https://github.com/Tobael/fair-money/commit/aca40543f8ffa99465e6af2cd0c00a4908fe59a7) · [Korrektur](https://github.com/Tobael/fair-money/commit/e1da22156217ee1d3b3d36b575b3aa6e49e75768) · [Rechtliche Hinweise](https://github.com/Tobael/fair-money/commit/79392e615b0d7984b7a369899b93539997d0ddd5)

## 26. Dezember 2026 – Kandidat v1.1.0

Dateiexporte erlauben Passwörter ab acht Zeichen und zeigen die fehlenden Zeichen direkt im Bereich Datenübertragung. Ein einmaliger QR-Code überträgt den verschlüsselten Snapshot über das Relay aufs Handy.

Beim Laden einer Einladung verbindet sich die App direkt mit dem Gruppen-Relay. Die Beitrittsseite zeigt die Adresse nur bei einem abweichenden Relay. Kürzere Hinweise und gezielte Tastaturfokussierung erleichtern den Einstieg und Beitritt.

Beide Einladungsarten ermöglichen den direkten Beitritt. Dieser Kandidat verwendet die authentifizierten Formate 9 und 10 und benötigt neue Testgruppen. Die CI läuft bei jedem Push. Das Projekt stellt pro Branch eine eigene Web-App mit Relay und Dokumentation bereit. Beim Merge wird die Testumgebung entfernt.

## 23. Dezember 2026 – Protokoll-v3-Kandidat

Ursprünglich war die Umstellung für den 1. Januar 2027 geplant. Der Kandidat führt ML-DSA-65-Signaturen, unabhängige ML-KEM-768-Geräteschlüssel, obligatorische Besitznachweise und direkten Beitritt per Einladung, authentifizierte Relay-Daten, bestätigten Inventarabgleich und verschlüsselte Identitätssicherungen ein. Änderungen und Freigabe stehen in [Issue #1](https://github.com/Tobael/fair-money/issues/1) und [PR #2](https://github.com/Tobael/fair-money/pull/2). Die [Prüfergebnisse](manual-web-test-results.md) dokumentieren den Kandidatenstand.

Die Web-App validiert Daten jetzt ohne dynamische JavaScript-Kompilierung. Der Webcontainer entfernt die ungültige IPv6-WebSocket-Quelle aus seiner Content Security Policy.

## Entwicklungsmeilensteine

Die Tabelle dokumentiert frühere Entwicklungsstände. Ausführliche historische Änderungshinweise und damalige Prüfberichte finden sich in der [archivierten Dokumentation im Git-Verlauf](https://github.com/Tobael/fair-money/blob/0c9412e759bb0e99ad3ba8eeea989de13263ee1f/website/i18n/de/docusaurus-plugin-content-docs/current/changelog.md).

| Tag | Datum | Commit | Meilenstein |
| --- | --- | --- | --- |
| [v0.1.0](https://github.com/Tobael/fair-money/tree/v0.1.0) | 2026-02-13 | [1de6622](https://github.com/Tobael/fair-money/commit/1de6622) | Erste Ausgaben |
| [v0.2.0](https://github.com/Tobael/fair-money/tree/v0.2.0) | 2026-02-21 | [80652ad](https://github.com/Tobael/fair-money/commit/80652ad) | Identitätsübertragung und Synchronisierung |
| [v0.3.0](https://github.com/Tobael/fair-money/tree/v0.3.0) | 2026-03-09 | [16a167f](https://github.com/Tobael/fair-money/commit/16a167f) | Ausgleichszahlungen |
| — | 2026-07-15 | [ed0c96e](https://github.com/Tobael/fair-money/commit/ed0c96e) | Paralleler signierter Vorgangsgraph |
| [v0.4.0](https://github.com/Tobael/fair-money/tree/v0.4.0) | 2026-07-17 | [1fc6107](https://github.com/Tobael/fair-money/commit/1fc6107) | Signierter Vorgangsgraph und responsive Web-App |
| [v0.5.0](https://github.com/Tobael/fair-money/tree/v0.5.0) | 2026-07-19 | [defe041](https://github.com/Tobael/fair-money/commit/defe041) | Relay-Limits und Zugangskontrolle |
| — | 2026-11-10 | [9ff3745](https://github.com/Tobael/fair-money/commit/9ff3745) | Reparatur der Deployment-Verbindung |
| [v0.6.0](https://github.com/Tobael/fair-money/tree/v0.6.0) | 2026-11-25 | [a9b9e2a](https://github.com/Tobael/fair-money/commit/a9b9e2a) | Mehrere Geräte und Wiederherstellung des Verlaufs |
| [v0.7.0](https://github.com/Tobael/fair-money/tree/v0.7.0) | 2026-12-19 | [d3cba15](https://github.com/Tobael/fair-money/commit/d3cba15) | Installierbare PWA und wiederverwendbare Einladungen |
| [v0.8.0](https://github.com/Tobael/fair-money/tree/v0.8.0) | 2026-12-21 | [df93a51](https://github.com/Tobael/fair-money/commit/df93a51) | Mobiler Einstieg und Messenger-Links |
| [v0.9.0](https://github.com/Tobael/fair-money/tree/v0.9.0) | 2026-12-21 | [3a59cae](https://github.com/Tobael/fair-money/commit/3a59cae2ca7c472e902527da3d05042a089a8032) | Ausgleichsoptimierung und zweisprachige Dokumentation |
| [v1.0.0-rc.1](https://github.com/Tobael/fair-money/tree/v1.0.0-rc.1) | 2026-12-21 | [a909082](https://github.com/Tobael/fair-money/commit/a909082400b7c4b0f116b905d45805f5955e23ba) | Aufteilungen, Importe, Zahlungen und Archiv |
| [v1.0.0-rc.2](https://github.com/Tobael/fair-money/tree/v1.0.0-rc.2) | 2026-12-21 | [2b06f3c](https://github.com/Tobael/fair-money/commit/2b06f3ccc063374b8a24a984d1fa21115f3bee16) | Automatische App-Aktualisierung |
| [v1.0.0](https://github.com/Tobael/fair-money/tree/v1.0.0) | 2026-12-21 | [f76262a](https://github.com/Tobael/fair-money/commit/f76262a39ff834568520cae3ac3bfa6a941311e4) | Gerätetests und Freigabe |
| [v1.0.1](https://github.com/Tobael/fair-money/tree/v1.0.1) | 2026-12-21 | [69e89f3](https://github.com/Tobael/fair-money/commit/69e89f38866ff01ee63be9a4ae6ca5748a0cce3c) | Fair-Money-Marke und Startseite |
| [v1.0.2](https://github.com/Tobael/fair-money/tree/v1.0.2) | 2026-12-21 | [cca99e7](https://github.com/Tobael/fair-money/commit/cca99e7cde353ea8999765835b8f926bcb4bb8f1) | Gemeinsames Symbol und lokale Schriften |
| [v1.0.3](https://github.com/Tobael/fair-money/tree/v1.0.3) | 2026-12-21 | [bf2b4d8](https://github.com/Tobael/fair-money/commit/bf2b4d8206ae8540aeac6fe83a76f58fa0ff3649) | Aktualisierung der Symbol-Caches |
| [v1.0.4](https://github.com/Tobael/fair-money/tree/v1.0.4) | 2026-12-22 | [07909a5](https://github.com/Tobael/fair-money/commit/07909a5b43218362588abe7a0685de273203e030) | Sicherheitsmaßnahmen und Gruppenschlüsselrotation |
| [v1.0.5](https://github.com/Tobael/fair-money/tree/v1.0.5) | 2026-12-22 | [d148ed3](https://github.com/Tobael/fair-money/commit/d148ed3b3bc27ced5b90ee4294ebdad67127f031) | Absicherung des Abgleichs und der Zahlungen |
