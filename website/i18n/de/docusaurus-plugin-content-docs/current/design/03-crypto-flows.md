# Schlüssel und Verschlüsselung

Die Signatur belegt den Ursprung einer Ausgabe, der Gruppenschlüssel schützt ihren Inhalt. Die Einladung erlaubt die Übernahme eines Platzes. Persönliche Links gelten einmal, wiederverwendbare Gruppenlinks für mehrere Identitäten.

## Verfahren

| Zweck | Verfahren |
|---|---|
| Neue Identitäten und Geräte | ML-DSA-65 (FIPS 204) |
| Bestehende Signaturen | Ed25519 |
| Vorgangs-IDs und Prüfwerte | SHA-256 |
| Relay-Nutzdaten | AES-256-GCM |
| Gruppenschlüssel ableiten | HKDF-SHA-256 |
| Zufall | Kryptografische Zufallsquelle der Plattform |
| Einladungen | Versioniertes CBOR (RFC 8949), AES-256-GCM |

ML-DSA-65 und kompakte Einladungen gehören zum [Teststand vom 19. Dezember](../changelog.md). Der [Migrationsentwurf](15-cryptographic-agility.md) erklärt die Lesbarkeit älterer Formate. Die kanonische Kodierung braucht eine Version und plattformübergreifende Testvektoren. Die zufällige Reihenfolge von JSON-Feldern darf die signierten Bytes nicht bestimmen.

## Identität erstellen

```mermaid
sequenceDiagram
    participant App
    participant Speicher as IndexedDB
    App->>App: Stammschlüsselpaar erzeugen
    App->>App: Geräteschlüsselpaar erzeugen
    App->>App: Gerätefreigabe mit Stammschlüssel signieren
    App->>Speicher: Private Schlüssel speichern
```

Browser und PWA nutzen ihre jeweilige IndexedDB. Die App beantragt dauerhaften Speicher und bietet verschlüsselte Sicherungen an.

## Vorgänge signieren

1. Befehl und Nutzdaten prüfen.
2. Versionierten Inhalt mit den bekannten Vorgängern bilden.
3. Kanonisch kodieren.
4. Hash als `operationId` berechnen.
5. Mit dem autorisierten ML-DSA-65-Geräteschlüssel den kanonischen Vorgang samt Domänenpräfix signieren. Ed25519 signiert die Vorgangs-ID mit dem bisherigen Präfix.
6. Vor dem Senden lokal speichern.

## Platz übernehmen

```mermaid
sequenceDiagram
    actor Ersteller
    participant A as Erstellende App
    participant B as Empfangende App
    participant Relay
    Ersteller->>A: Einladung ausstellen
    A->>A: Berechtigung und Geheimnis erzeugen
    A->>Relay: Ausstellung verschlüsselt senden
    A-->>B: HTTPS-Link mit Geheimnis teilen
    B->>B: Identität laden oder erstellen
    B->>B: Berechtigung prüfen und Platz wählen
    B->>B: Übernahme und gegebenenfalls Nachweis signieren
    B->>Relay: Signierte Übernahme verschlüsselt senden
```

Einmal-Links legen ihr Geheimnis nur im verschlüsselten Verlauf offen. Wiederverwendbare Links nutzen einen eigenen öffentlichen ML-DSA-65-Schlüssel und einen gebundenen Signaturnachweis. Der Seed bleibt in der verschlüsselten Einladung. Ein Widerruf lässt bereits belegte Plätze bestehen. Eine neue persönliche Einladung widerruft ihre offene Vorgängerin.

## Verschlüsselung für das Relay

Jeder Vorgang erhält eine frische zufällige Nonce. Neue Bereiche authentifizieren Formatversion, Gruppen-UUID und Datensatz-ID mit. Ältere Zugänge behalten das bisherige Verfahren.

`groupSecret` und `relayGroupCapability` sind unabhängige Zufallswerte pro Gruppe. Die Plattform speichert sie getrennt von den Vorgängen. Sie dürfen nie aus der öffentlichen Gruppen-ID abgeleitet werden. Dauerhafter Speicher senkt das Risiko automatischer Löschung. Die Sicherheitsgrenze bleibt der Browserkontext.

## Identitätswechsel

Protokoll v2 kennt keine Wiederherstellung durch eine Mindestzahl anderer Mitglieder. Geräteübertragung, Export und Import sowie die Neuzuweisung eines Platzes sind getrennte Verfahren. Der geplante Wechsel von Signatur- und Gruppenschlüsseln steht im [Migrationsentwurf](15-cryptographic-agility.md).
