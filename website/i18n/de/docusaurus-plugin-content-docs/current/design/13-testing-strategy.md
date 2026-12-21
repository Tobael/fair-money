# Teststrategie

## Ebenen

```mermaid
flowchart BT
    Unit[Einheiten und Schemata] --> Integration[Speicher, Kryptografie und Relay]
    Integration --> Property[Eigenschaften und Konvergenz]
    Property --> E2E[Browser und PWA]
    E2E --> Compatibility[Versionsübergreifende Testvektoren]
```

## Erforderliche Tests

| Bereich | Schwerpunkte |
|---|---|
| Schemata | Fehlerhafte, übergroße, unbekannte und mehrdeutige Eingaben ablehnen |
| Kryptografie | Kanonische Bytes, Hashes, Signaturen, Prüfwerte und Entschlüsselungsfehler |
| Rechte | Alle Vorgänge, widerrufene Geräte, verbrauchte Links und kausale Grenzfälle |
| Projektionen | Salden, Korrekturen, Aufhebungen, Platzübernahmen und Konflikte |
| Eigenschaften | Reihenfolge, Duplikate, Zweige, Summenerhalt und Konvergenz |
| Speicher | Gleiches Verhalten im Arbeitsspeicher und in IndexedDB, Speicherzusage |
| Relay | Seiten, Wiederholungen, Kontingente, Wiederverbindung, Fremdzugriff und Speicherung |
| Browser | Neuladen, Offline-Nutzung, manuelle Einladung, Browserwarnung und Bearbeitung |
| PWA | Installation, Offline-Kaltstart, Aktualisierung, Identität nach Neustart und langer Pause sowie Einfügen von Links |

## Kompatibilität

Protokolländerungen brauchen versionierte, unabhängig nutzbare Testdaten. Änderungen an kanonischer Kodierung oder Berechtigungsergebnissen erfordern eine Versionsentscheidung und einen Migrationsplan.

## CI

Jede Änderung durchläuft Format- oder Diff-Prüfung, TypeScript, Lint, Einheiten-, Integrations- und Eigenschaftstests, Produktionsbuilds und eine Prüfung auf veraltete Begriffe. Relay-Tests brauchen lokale HTTP- und WebSocket-Verbindungen.

## Sicherheitstests

Zu prüfen sind gefälschte Signaturen, gestohlene oder wiederverwendete Einladungen, erratene Gruppenbereiche, Umsortierung und Auslassungen durch das Relay, beschädigte verschlüsselte Daten, fehlerhafte Abhängigkeiten, bereinigte Protokolle, erschöpfte Kontingente und Grenzen des Gerätewiderrufs.
