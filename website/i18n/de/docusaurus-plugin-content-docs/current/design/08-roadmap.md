# Ausblick

Die vollständige Web-App soll in jeder Entwicklungsphase nutzbar bleiben. Die [Änderungsübersicht](../changelog.md) dokumentiert abgeschlossene Meilensteine, der [Umsetzungsplan](14-product-rearchitecture-plan.md) enthält Aufgaben und offene Entscheidungen.

## Fair Money 1.0.0

Fair Money nutzt SemVer. Fehlerkorrekturen erhöhen die Patch-Version, kompatible Erweiterungen die Minor-Version und inkompatible Änderungen die Major-Version. Datenformate werden unabhängig versioniert.

Version 1.0.0 enthält alle zehn Funktionspakete.

1. **Abrechnung**. Parallel erfasste Zahlungen erkennen, Fehleinträge stornieren und deaktivierte Plätze erneut öffnen.
2. **Übersicht**. Persönliche Summen je Währung und ein lokales Archiv mit Wiederherstellung.
3. **Ausgaben erfassen**. Häufige Eingaben vorbelegen und die Aufteilung vor dem Speichern prüfen.
4. **Prozent und Anteile**. Rundungsreste nachvollziehbar verteilen und die exakte Summe erhalten.
5. **Ausgabendetails**. Original, Korrekturen und Löschungen in der Historie zeigen.
6. **Teilzahlungen**. Zahlungsbetrag, Restbetrag und Verlauf sind in der Gruppe sichtbar.
7. **Suche und Kategorien**. Ausgaben über Text und kombinierbare Filter finden.
8. **Währung und Datum**. Buchungsdatum und Währung wählen und Beträge mit passender Genauigkeit darstellen.
9. **Abrechnung teilen**. Vorschau und CSV-Export ohne Schlüssel oder Einladungslinks anbieten.
10. **Splitwise-Import**. Daten vor dem Import prüfen, Personen zuordnen und Dubletten erkennen.

Die [Gerätetests](../manual-web-test-results.md) wurden für die Freigabe bestätigt. Eine unabhängige Prüfung von Kryptografie und Protokoll steht noch aus.

## Umgesetzte Grundlage

Der Webclient besitzt Plattformadapter, dauerhaften lokalen Verlauf, feste Plätze mit Einladungen im Protokoll v2, unveränderliche Korrekturen, eindeutige Zustandsberechnung und ein selbst betreibbares Relay für verschlüsselte Daten. Tests decken parallele Offline-Nutzung, Einladungen, erneutes Befüllen des Relays und Gerätewechsel ab. Der Teststand vom 19. Dezember enthält Verbesserungen am Beitritt und die erste Stufe der kryptografischen Migration.

## Nächste Schritte

```mermaid
flowchart TD
    Web[Web und Protokoll v2] --> Migration[Kryptografische Migration]
    Migration --> Checks[Tests auf echten Geräten]
    Checks --> PWA[Installierte App und Speicher prüfen]
    PWA --> Release[Externe Prüfung]
```

| Phase | Ergebnis |
|---|---|
| Protokoll und Kryptografie | Authentifizierter Schlüsselwechsel, Ablösung alter Verfahren, Schlüsselverteilung und Epochen gemäß [Migrationsentwurf](15-cryptographic-agility.md) |
| Web-App prüfen | [Gerätetests](../manual-web-test-plan.md) mit WhatsApp, Offline-Nutzung, Geräteübertragung und leerem Relay |
| PWA prüfen | Installation auf iOS und Android, dauerhafter Speicher, Offline-Start und Übertragung von Identität und vollständigen Links zwischen Browserkontexten |
| Weitere Prüfungen | Lizenz, Projektregeln, Betriebsdokumentation, CI und unabhängige Prüfung von Kryptografie und Protokoll |

Die [Migrationsphasen](14-product-rearchitecture-plan.md#11-migrationsphasen) nennen die Abschlusskriterien.
