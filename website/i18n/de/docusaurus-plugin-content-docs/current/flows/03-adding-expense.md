# Ausgaben und Ausgleich

Du kannst alle eingetragenen Personen berücksichtigen, auch vor ihrem Beitritt.

## Ausgabe hinzufügen

1. Öffne die Gruppe und wähle **Ausgabe hinzufügen**.
2. Trage Beschreibung, Betrag und Währung ein. Wähle die Person, die bezahlt hat.
3. Markiere alle Beteiligten und teile den Betrag gleichmäßig oder individuell auf.
4. Speichere die Ausgabe. Die Gruppe berechnet die Salden in der gewählten Währung sofort neu.

Bezahlst du 120 Euro für drei Personen zu gleichen Teilen, entfallen auf jede Person 40 Euro. Die beiden anderen schulden dir je 40 Euro.

Bei individueller Aufteilung bleiben manuell eingetragene Anteile fest. Den Rest verteilt die App gleichmäßig auf die übrigen ausgewählten Personen. Ausgeschlossene Personen zahlen nichts. Kann die App den Rest nicht verteilen, musst du die Anteile vor dem Speichern auf die genaue Gesamtsumme bringen.

## Bearbeiten

Mit **Ausgabe bearbeiten** korrigierst du einen Eintrag, mit **Entfernen** hebst du ihn auf. Die Gruppe zeigt Summen pro Währung. Du kannst nach Datum in beiden Richtungen sortieren oder nach zahlender Person gruppieren.

`ExpenseCorrected` enthält alle Ersatzdaten, `ExpenseVoided` markiert eine aufgehobene Ausgabe. Beide Vorgänge bleiben unveränderlich. Für Summen und Salden zählt nur die wirksame Fassung.

## Salden ausgleichen

Die Gruppe schlägt Zahlungen pro Währung vor. Nach der tatsächlichen Zahlung wählt die zahlende Person **Als bezahlt markieren** und bestätigt. Der Ausgleich verändert die Salden, die ursprüngliche Ausgabensumme bleibt erhalten.

## Was intern passiert

```mermaid
sequenceDiagram
    actor Person
    participant UI
    participant Kern
    participant Speicher
    participant Relay
    Person->>UI: Zahler, Betrag und Anteile
    UI->>Kern: Ausgabe anlegen
    Kern->>Kern: Teilnehmer und Summe prüfen
    Kern->>Kern: ExpenseCreated signieren
    Kern->>Speicher: Lokal sichern
    Kern-->>UI: Salden neu berechnen
    Kern->>Relay: Verschlüsselt senden
```

## Feste Regeln

- Beträge sind positiv und ganzzahlig in der kleinsten Währungseinheit.
- Die Anteile sind mindestens null und ergeben zusammen den Betrag.
- Zahler und Beteiligte müssen im maßgeblichen Verlauf vorhanden und aktiv sein.
- Bei gleichzeitigen Korrekturen gelten die [Prüfregeln](../design/04-ledger-validation.md).
- Alle Salden pro Währung ergeben zusammen null.
