# Synchronisationsprotokoll

Zwei Reisende können offline verschiedene Ausgaben eintragen. Ihre Geräte tauschen verschlüsselte, über den Inhalt identifizierte Vorgänge aus, prüfen sie und vereinigen die Mengen. Dieselben gültigen Vorgänge ergeben dieselben Salden.

## Ablauf

```mermaid
sequenceDiagram
    participant Client
    participant Relay
    Client->>Relay: Gruppenzugang nachweisen
    Client->>Relay: Vorgänge seitenweise abrufen
    Relay-->>Client: Verschlüsselte Vorgänge
    Client->>Client: Entschlüsseln und prüfen
    Client->>Relay: Lokale Vorgänge erneut senden
    Client->>Relay: Zur Kontrolle erneut abrufen
    Client->>Client: Mengen vereinigen und Zustand berechnen
```

## Anforderungen

- Die authentifizierte Vorgangs-ID verhindert Mehrfachzählung. Der Abruf erfolgt in begrenzten Seiten.
- Gleichzeitige Zulassungsanfragen für Abonnement und Abruf teilen sich einen Nachweis. Die offene Anfrage wird einmal wiederholt. Doppelte Antworten dürfen die spätere Kontrollabfrage nicht abschließen.
- Clients lesen alle verfügbaren Seiten. Unvollständige Mengen warten auf fehlende Vorgänger. Ungültige Daten werden lokal isoliert oder verworfen.
- Lokale Befehle bleiben offline verfügbar. Die App startet den Abgleich beim Start, regelmäßig, bei Wiederverbindung und bei Rückkehr in den Vordergrund. Netzwerkanfragen haben Fristen.
- Relay-Fehler löschen keine akzeptierten lokalen Vorgänge. Nach jeder Wiederverbindung ruft der Client den entfernten Verlauf ab und sendet alle lokal vorhandenen Vorgänge erneut.
- Ein Mitglied mit ausreichend vollständiger Kopie kann ein neues oder ersetztes Relay befüllen. Fehlen Daten, bittet die App ein Mitglied mit dem fehlenden Verlauf, online zu kommen.

## Konvergenz

Bei gleicher Protokollversion und gleicher gültiger Menge müssen ehrliche Clients denselben Zustand berechnen. Eigenschaftstests variieren Reihenfolge, Duplikate, Verzögerungen und parallele Zweige.

Relay-Speicherung erleichtert zeitversetzten Austausch. Die Korrektheit bleibt davon unabhängig. Optimierungen mit Abrufmarken, Graphendpunkten oder Mengenabgleich müssen die vollständige Wiederbefüllung aus lokalem Speicher erhalten.

## Gruppengeheimnisse

Ein Schlüssel zum Lesen berechtigt noch nicht zum Schreiben. Signaturen und die aus dem Verlauf abgeleiteten Rechte entscheiden über Änderungen.

## Versionen

Vorgänge enthalten die Protokollversion und für ML-DSA ein authentifiziertes Feld für das Signaturverfahren. Neue Gruppenzugänge legen die authentifizierte Relay-Verschlüsselung fest. Aktualisierte Clients lesen bisherige Formate und lehnen unbekannte Versionen oder ungültige Vorgänge ab. Details stehen in der [Spezifikation](../protocol/v2/README.md).
