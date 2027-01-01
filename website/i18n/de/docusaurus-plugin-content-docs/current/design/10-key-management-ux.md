# Identitäten und Schlüssel bedienen

Im Alltag geht es um Identitäten, Geräte und Plätze. Schlüsselwerte gehören in die erweiterte Diagnose.

## Erster Start

```mermaid
flowchart TD
    Start[Fair Money öffnen] --> Existing{Identität vorhanden?}
    Existing -->|Ja| Dashboard[Übersicht]
    Existing -->|Nein| Name[Anzeigename wählen]
    Name --> Generate[Identität und Gerät anlegen]
    Generate --> Store[Über Adapter speichern]
    Store --> Dashboard
```

Die App speichert Identitäten in IndexedDB und beantragt dauerhaften Speicher. Auf iOS solltest du Fair Money vor dem Anlegen oder Importieren auf dem Home-Bildschirm installieren. App und eingebetteter Browser können getrennte Speicher haben. Die Einstellungen zeigen die Speicherentscheidung und erklären Sicherungen.

## Einladungen

Die Beitrittsseite zeigt den vorgegebenen Namen oder freie Plätze zur Auswahl. Sie verlangt eine Bestätigung und meldet fehlende Schlüssel oder Verläufe getrennt. Weicht das Relay der Einladung von der lokalen Voreinstellung ab, zeigt die Seite dessen Adresse an. Hinweise auf Relay-Betreiber und unverbindliche Ablaufzeit sind geplant.

Die mobile Einrichtung empfiehlt die Installation und ermöglicht das Kopieren der vollständigen Einladung. Beim Beitritt siehst du die lokale Identität, kannst den Link kopieren oder eine verschlüsselte Identität importieren. Bestätigung und Übersicht zeigen die Hauptadresse. Nach dem ersten Beitritt genügt das App-Symbol. Die App nutzt den Installationsdialog des Browsers, falls verfügbar, und bietet sonst manuelle Schritte. Bei verbrauchten Links verweist sie auf die ursprüngliche Identität oder einen neuen Link.

## Geräte

Geräte lassen sich prüfen, widerrufen oder per verschlüsselter Datei oder QR-Code hinzufügen. Die Stammidentität bestätigt die Aufnahme. Ein Widerruf wirkt bei anderen Geräten nach Empfang. Alle Geräte nutzen ML-DSA-65 und ML-KEM-768.

Der QR-Code enthält einen kurzlebigen Link. Im lokalen Fragment stehen ein neuer Verweis, die Relay-Berechtigung und der Entschlüsselungsschlüssel. Die App verschlüsselt den Snapshot der Version 4 mit einem neuen AES-GCM-Schlüssel und authentifiziert Version, Ablaufzeit und Anzahl der Teile. Das Relay erhält nur verschlüsselte Daten. Das Handy prüft die vollständige Sicherung vor dem Ersetzen lokaler Daten. Der Code gewährt Zugriff auf die Identität. Halte ihn geheim. Für mehr als 24 Teile zu je 60 KiB benötigst du eine Datei.

## Verlust der Identität

Unterscheide die Übertragung auf eigene Geräte, den Import einer Sicherung und die Neuzuweisung eines Platzes durch den Gruppenersteller. Die Neuzuweisung bindet eine neue Identität und stellt den alten Schlüssel nicht wieder her. Sie muss nachvollziehbar sein und vor dem Kontrollwechsel warnen. Andere Mitglieder können keine privaten Schlüssel wiederherstellen.

## Umgang mit Geheimnissen

- Im normalen Betrieb keine privaten Schlüssel anzeigen oder in gewöhnliche QR-Einladungen schreiben.
- Vor dem Export eine erneute Authentifizierung verlangen, soweit die Plattform das unterstützt.
- Bildschirmfotos, Zwischenablage, Analysedienste und Protokollierung bei Geheimnissen vermeiden.
