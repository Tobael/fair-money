# Kapazität und Betriebsgrenzen

Kleine Gruppen und einfacher Eigenbetrieb haben Vorrang. Korrektheit, begrenzter Verbrauch und sichere Migration bestimmen die Architektur.

## Client

Der Rechenaufwand wächst mit der Zahl der Vorgänge. Zwischenergebnisse dürfen nur als entbehrlicher, anhand der Vorgangs-IDs geprüfter Cache dienen. Für große Datenmengen sind seitenweises Laden, virtuelle Listen und schrittweise Verarbeitung vorgesehen.

| Größe | Erstes Testziel |
|---|---:|
| Aktive Teilnehmer pro Gruppe | 100 |
| Vorgänge pro Gruppe | 100.000 |
| Verschlüsselter Vorgang | Standardmäßig höchstens 64 KiB |
| Seite beim Abgleich | 500 Vorgänge oder ein Byte-Limit |
| Gleichzeitig offline Schreibende | 20 |

Das sind Testziele ohne Leistungsgarantie.

## Relay

```mermaid
flowchart TD
    Clients --> Gateway[Relay-Instanzen]
    Gateway --> Store[(Verschlüsselter Speicher)]
    Gateway --> PubSub[Bei Bedarf Nachrichtenbus]
    Gateway --> Limits[Gemeinsame Kontingente]
```

Referenz ist ein einzelnes SQLite-Relay. Vor horizontaler Skalierung sind Verbindungen, Schreibrate, Speicherwachstum, Seitenlatenz und konkurrierende Schreibzugriffe zu messen. Eine gemeinsame Datenbank mit Nachrichtenbus muss Protokoll und Eigenbetrieb erhalten.

## Aufbewahrung und Verdichtung

Relays können Löschfristen anbieten. Die Clients speichern den maßgeblichen geprüften Verlauf. Für dessen Verdichtung wäre ein eigenes signiertes Prüfpunktverfahren erforderlich, das die Nachvollziehbarkeit erhält.
