# Ausgaben und Ausgleich

Du kannst alle eingetragenen Personen berücksichtigen, auch vor ihrem Beitritt.

## Ausgabe hinzufügen

1. Öffne die Gruppe und wähle **Ausgabe hinzufügen**.
2. Gib Beschreibung, Betrag und Währung an. Die App schlägt das heutige Datum und dich als zahlende Person vor. Du kannst beides ändern und eine Kategorie ergänzen.
3. Tippe auf die Namen der Beteiligten. Wähle **Gleichmäßig**, **Beträge**, **Prozent** oder **Anteile**. Prüfe die Beträge und speichere.

Bei 120 Euro für drei Personen ergeben gleiche Anteile je 40 Euro. Mit den Anteilen 2, 1 und 1 entfallen 60, 30 und 30 Euro auf die drei Personen. Bei Prozenten muss die Summe 100 ergeben. Für Beträge und Prozente verteilt die App den Rest automatisch auf noch unbearbeitete Felder. Bei der Verteilung nach Gewichten erhalten die größten Bruchteile zuerst eine zusätzliche Einheit. Bei Gleichstand zählt die Reihenfolge der Personen.

Die Anzeige berücksichtigt die Nachkommastellen der Währung. Die Gruppe speichert die genauen Anteile in der Originalwährung. Beim Bearbeiten oder Wiederholen erscheinen dieselben Beträge.

## Beleg scannen

Wähle bei einer neuen Ausgabe **Beleg fotografieren** oder **Bild wählen**. Fotografiere den Beleg möglichst gerade und bei gleichmäßigem Licht. Die Preisspalte und der Zahlbetrag sollten vollständig zu sehen sein. Das Bild darf bis zu 15 MB groß sein.

1. Vergleiche den Zahlbetrag mit der Summe der Positionen. Tippe auf einen Preis, um ihn zu korrigieren. Über den Pfeil in der Zeile kannst du den Namen ändern, mit **±** das Vorzeichen wechseln oder die Zeile entfernen.
2. Markiere eine oder mehrere Positionen und wähle **Aufteilen**. Tippe auf die Namen der Beteiligten und wähle **Gleichmäßig**, **Beträge**, **Prozent** oder **Anteile**. Unter dem Pfeil kannst du auch eine einzelne Position aufteilen. Ohne eigene Zuordnung teilen sich alle die Kosten gleichmäßig.
3. **Auswahl übernehmen** trägt die Teilsumme und die berechneten Anteile ein. Mit **Gesamtbetrag übernehmen** verwendest du den Zahlbetrag. Prüfe Währung, Datum und Aufteilung vor dem Speichern.

### So funktioniert die Erkennung

Fair Money erhöht den Kontrast im Bild, damit die Schrift auch bei Schatten besser sichtbar ist. Ein Web Worker liest den Text mit [Tesseract.js](https://github.com/naptha/tesseract.js) und der WebAssembly-Version von Tesseract. Die App liefert die Sprachmodelle für Deutsch und Englisch mit.

Die Texterkennung (OCR) liefert Text und die Position der Zeilen im Bild. Fair Money sucht nach Beträgen und Begriffen wie **Zu bezahlen**. Erkennt die App eine getrennte Preisspalte, liest sie Artikel und Preise getrennt und prüft einzelne Beträge erneut. So lassen sich etwa Stückpreise und Zeilensummen besser unterscheiden.

Knicke, schwacher Druck und eng stehende Zahlen können zu fehlenden oder falschen Preisen führen. Bei erkannter Preisspalte siehst du den Bildausschnitt neben der jeweiligen Position. Auch bei passender Gesamtsumme lohnt sich der Blick auf die Einzelpreise.

Der Browser hält die Erkennung und Sprachmodelle für den Offline-Betrieb bereit, sobald die App vollständig geladen ist. Das Foto bleibt während der Prüfung auf deinem Gerät. Fair Money speichert es weder im Gruppenverlauf noch auf dem Relay. Erst beim Speichern der Ausgabe werden die bestätigten Ausgabendaten Teil des signierten Verlaufs.

## Währungsumrechnung mit Tageskursen

Wähle unter **Umrechnung in** eine Währung. Die App zeigt den ungefähren Gegenwert beim Erfassen einer Ausgabe, bei den Gruppensalden und in deiner Übersicht. Das Datum neben dem Ergebnis zeigt den Stand der letzten verfügbaren [EZB-Referenzkurse](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.de.html). An Wochenenden und Feiertagen kann der Kurs älter sein. Sobald Beträge angezeigt werden, kann diese Ansicht die öffentliche Kurstabelle automatisch über [Frankfurter](https://frankfurter.dev/) abrufen, auch bevor du eine andere Währung wählst. Dein Gerät übermittelt weder Gruppendaten noch Beträge oder deine Währungsauswahl. Offline nutzt die App die letzte gespeicherte Tabelle. Fehlt ein Kurs, zeigt sie für die betroffene Summe **Kurs fehlt**.

Die Umrechnung dient der Orientierung. Ausgaben, Anteile und Zahlungen bleiben in ihrer Originalwährung. Dein Browser merkt sich die gewählte Anzeigewährung.

## Suchen und bearbeiten

Suche nach Beschreibung, Kategorie oder Zahler. Kombiniere die Suche mit Filtern für Kategorie, Zahler, Währung und Zeitraum. Die Summen gelten für die sichtbaren Ausgaben je Währung. Öffne eine Ausgabe, um die ursprüngliche Aufteilung, Änderungen und die aktuelle Fassung zu sehen. Unter **Gelöschte Ausgaben** bleiben aufgehobene Einträge nachvollziehbar.

**Ausgabe wiederholen** übernimmt die Daten mit dem heutigen Datum. **Ausgabe bearbeiten** erzeugt eine Korrektur mit optionaler Begründung. **Entfernen** hebt den Eintrag auf. Die ursprüngliche Buchung bleibt erhalten.

## Salden ausgleichen

Überweise den Betrag außerhalb der App. Trage anschließend unter **Zahlung eintragen** den tatsächlich gezahlten Betrag ein. Bei 10 Euro offenem Saldo und 3,25 Euro Zahlung bleiben 6,75 Euro. Der Ausgleich verändert die Salden und lässt die Ausgabensumme bestehen.

Vergleiche parallel erfasste Zahlungen mit deinen Überweisungen. Hat die zahlende Person dieselbe Zahlung zweimal erfasst, kann sie im **Zahlungsverlauf** den falschen Eintrag stornieren. Ein Storno löst keine Rücküberweisung aus. Bei einem früher deaktivierten Platz kann die Gruppenleitung **Platz wieder öffnen** wählen und eine neue Einladung ausstellen. Der Saldo bleibt am Platz.

Im Dashboard bleiben archivierte Gruppen in der Summe. Die Archivwahl gilt nur für dieses Gerät und wird beim Import der Identität zurückgesetzt.

## Teilen und importieren

Öffne **Gruppenverwaltung** neben **Ausgabe hinzufügen**. Im Tab **Export** findest du die Vorschau, die PDF und die CSV. Die PDF zeigt je Person Zahlungen in Grün und Anteile in Rot. Beide Dateien sind unverschlüsselt. Für den Gerätewechsel brauchst du die [verschlüsselte Sicherung](../identity-backup.md).

1. Wähle **Import** und öffne eine Splitwise-CSV oder eine Excel-Tabelle (.xlsx) beziehungsweise UTF-8-CSV aus einer anderen App. Die Datei darf bis zu 2 MB, 100 Personen und 1.000 Buchungen enthalten.
2. Für Tabellen wählst du Blatt, Kopfzeile, Beschreibung, Betrag und Währung. Bei einer Zahler-Spalte ordnest du die Anteile je Person zu oder wählst ausdrücklich eine Gleichverteilung. Ohne Zahler-Spalte nutzt die App die Nettobeträge wie bei Splitwise. Ordne jede Person einem eigenen Platz zu.
3. Vergleiche Beträge und Zahler mit dem Original. Die App unterstützt einen Zahler je Buchung. Uneindeutige oder unausgeglichene Zeilen bleiben gesperrt. Mögliche Dubletten sind abgewählt.
4. Bestätige nur die gewünschten Zeilen. Die lokale Speicherung erfolgt gemeinsam. Die Gruppe synchronisiert die signierten Einträge. Als Zahlung erkannte Zeilen werden als importierte Buchungen ausgewiesen und zählen nur zu den Salden. Bei Fehlern entferne den Eintrag und importiere die geprüfte Zeile erneut.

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
