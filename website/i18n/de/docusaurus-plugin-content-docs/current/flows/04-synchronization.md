# Offline arbeiten und synchronisieren

Sobald der Verlauf auf deinem Gerät liegt, kannst du unterwegs auch ohne Netz Ausgaben erfassen. Fair Money speichert sie lokal und tauscht den Verlauf bei der nächsten Verbindung über das Relay aus.

## Wenn die Verbindung ausfällt

| Situation | Was du tun kannst |
|---|---|
| Du bist offline oder das Relay ist nicht erreichbar. | Arbeite mit lokalen Gruppen weiter. Fair Money versucht den Abgleich später erneut. |
| Auf einem anderen Gerät fehlt eine Ausgabe. | Bringe beide Geräte online und warte den Abgleich ab. |
| Eine Gruppe wartet auf ihren Verlauf. | Bitte ein Mitglied mit den fehlenden Einträgen, online zu kommen. |
| Das Relay wurde geleert oder ersetzt. | Ein Mitglied mit ausreichend vollständigem Verlauf kann die verschlüsselten Vorgänge erneut bereitstellen. |

## App aktualisieren

Unter **Einstellungen** und in der Fußzeile stehen Version und Build-ID. Speichere offene Eingaben, verbinde dich mit dem Internet und wähle **Neu laden erzwingen**. Das lädt die App-Dateien neu und erhält Identität, Gruppen, Einstellungen und die aktuelle Adresse. Aktualisiere auch die anderen geöffneten Tabs, bevor du weiterarbeitest.

Fehlt der Knopf, öffne [die Aktualisierungsseite](https://money.betz.coffee/reload.html) im selben Browser. Bei einer installierten PWA mit eigenem Speicher schließe alle Fenster dieser App und öffne sie online erneut. Prüfe danach die angezeigte Version. Lösche keine Website-Daten. Bei einem Verbindungsfehler bleibt die bisherige Offline-Kopie verfügbar.

## Was intern passiert

```mermaid
sequenceDiagram
    participant A as Gerät A
    participant Relay
    participant B as Gerät B
    A->>A: Offline signieren und speichern
    A->>Relay: Verbinden und verschlüsselt erneut senden
    B->>Relay: Vorgänge seitenweise abrufen
    B->>B: Entschlüsseln und Inhalt, Signatur, Vorgänger und Rechte prüfen
    B->>Relay: Eigene Vorgänge erneut senden
    B->>Relay: Durch erneutes Lesen prüfen
    B->>B: Mengen vereinigen und Zustand berechnen
```

Gleichzeitige Änderungen sind normal. Die Reihenfolge der Zustellung ist unerheblich. Doppelte Vorgänge zählen nur einmal. Das [Synchronisationsprotokoll](../design/05-sync-protocol.md) beschreibt den Ablauf.

## Fehlerbehandlung

- Fehlen Vorgänger, wartet die App mit der Übernahme und sendet lokale Vorgänge weiter.
- Ungültige verschlüsselte Daten oder Signaturen ändern den Zustand nicht.
- Unbekannte Protokollversionen werden abgelehnt. Bei unbekannten Einladungsformaten erscheint ein Aktualisierungshinweis.
- Ein anderes Relay oder eine Kopie bei einem Mitglied kann fehlende Daten liefern. Ein böswilliges Relay lässt sich nicht zur Auslieferung zwingen.
- Bei fehlendem Verlauf bleibt der bekannte Stand erhalten. Die App erklärt, dass ein Mitglied mit den fehlenden Daten online kommen muss.

Das Relay dient dem zeitversetzten Austausch. Bereits lokale Gruppen kannst du jederzeit lesen und bearbeiten.
