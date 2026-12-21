# Ausblick

Die vollständige Web-App soll in jeder Entwicklungsphase nutzbar bleiben. Die [Änderungsübersicht](../changelog.md) dokumentiert abgeschlossene Meilensteine, der [Umsetzungsplan](14-product-rearchitecture-plan.md) enthält Aufgaben und offene Entscheidungen.

## Von der Beta zu 1.0.0

Stand vom 21. Dezember 2026. Fair Money nutzt SemVer. In der Beta erhalten Fehlerkorrekturen eine Patch-Version und Funktionspakete eine Minor-Version, etwa 0.10.0 nach 0.9.0. Inkompatible Änderungen vor 1.0 erfordern eine neue Minor-Version und einen Hinweis im Änderungsverlauf. Produktversionen ändern keine Formatnummern.

1. **Abrechnung** (begonnen mit 0.9.0). Offene Salden schützen, unnötige Überweisungen vermeiden und blockierte Zahlungen erklären. Noch offen sind der Umgang mit früher deaktivierten Plätzen und gleichzeitigen Offline-Zahlungen.
2. **Übersicht**. Persönliche Salden je Währung über Gruppen hinweg anzeigen und archivierte Gruppen wiederherstellen.
3. **Ausgaben erfassen**. Häufige Eingaben vorbelegen und die Aufteilung vor dem Speichern prüfen.
4. **Prozent und Anteile**. Rundungsreste nachvollziehbar verteilen und die exakte Summe erhalten.
5. **Ausgabendetails**. Original, Korrekturen und Löschungen in der Historie zeigen.
6. **Teilzahlungen**. Teilbeträge erfassen und Restbetrag sowie Zahlungsverlauf anzeigen.
7. **Suche und Kategorien**. Ausgaben über Text und kombinierbare Filter finden.
8. **Währung und Datum**. Buchungsdatum und Währung wählen und Beträge mit passender Genauigkeit darstellen.
9. **Abrechnung teilen**. Vorschau und CSV-Export ohne Schlüssel oder Einladungslinks anbieten.
10. **Splitwise-Import**. Daten vor dem Import prüfen, Personen zuordnen und Dubletten erkennen.

Nach den zehn Paketen folgt ein Release-Kandidat (1.0.0-rc.1). Für 1.0.0 müssen die zentralen Abläufe auf iOS, Android und Desktop einschließlich Offline-Start, Synchronisierung und Wiederherstellung geprüft sein. Offene Sicherheitsfragen und der Stand der externen Protokollprüfung bleiben sichtbar.

## Umgesetzte Grundlage

Der Webclient besitzt Plattformadapter, dauerhaften lokalen Verlauf, feste Plätze mit Einladungen im Protokoll v2, unveränderliche Korrekturen, eindeutige Zustandsberechnung und ein selbst betreibbares Relay für verschlüsselte Daten. Tests decken parallele Offline-Nutzung, Einladungen, erneutes Befüllen des Relays und Gerätewechsel ab. Der Teststand vom 19. Dezember enthält Verbesserungen am Beitritt und die erste Stufe der kryptografischen Migration.

## Nächste Schritte

```mermaid
flowchart TD
    Web[Web und Protokoll v2] --> Migration[Kryptografische Migration]
    Migration --> Checks[Tests auf echten Geräten]
    Checks --> PWA[Installierte App und Speicher prüfen]
    PWA --> Release[Externe Prüfung und Freigabe]
```

| Phase | Ergebnis |
|---|---|
| Protokoll und Kryptografie | Authentifizierter Schlüsselwechsel, Ablösung alter Verfahren, Schlüsselverteilung und Epochen gemäß [Migrationsentwurf](15-cryptographic-agility.md) |
| Web-App prüfen | [Gerätetests](../manual-web-test-plan.md) mit WhatsApp, Offline-Nutzung, Geräteübertragung und leerem Relay |
| PWA prüfen | Installation auf iOS und Android, dauerhafter Speicher, Offline-Start und Übertragung von Identität und vollständigen Links zwischen Browserkontexten |
| Veröffentlichung vorbereiten | Lizenz, Projektregeln, Betriebsdokumentation, CI und unabhängige Prüfung von Kryptografie und Protokoll |

Die [Migrationsphasen](14-product-rearchitecture-plan.md#11-migrationsphasen) nennen die Abschlusskriterien.
