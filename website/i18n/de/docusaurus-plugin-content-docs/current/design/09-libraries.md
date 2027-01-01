# Bibliotheken

Die Spezifikation definiert signierte Bytes und Prüfregeln unabhängig von Bibliotheken. Testvektoren sichern die Umsetzung ab.

## Grundlage

| Bereich | Wahl | Grund |
|---|---|---|
| Oberfläche | React, React Router, Vite, shadcn/ui, Tailwind CSS | Wiederverwendbare, zugängliche Komponenten für Browser und PWA |
| Schnellzugriff | cmdk und Base UI Drawer | Gemeinsame Suche für Tastatur und Touchscreen |
| Rückmeldungen | Sonner | Kurze Meldungen lassen sich wegwischen. Hinweise zu Speicher und fehlendem Verlauf bleiben auf der Seite sichtbar. |
| Geldbeträge | NumberFlow für React | Die Anzeige wechselt zu statischem Text, falls die Umwandlung in eine JavaScript-Zahl den formatierten Betrag ändern würde. |
| Sprache | TypeScript | Gemeinsame Sprache für Client, Kern und Relay |
| Prüfung | Zod | Strikte Laufzeitprüfung an Vertrauensgrenzen |
| Kryptografie | Noble und Web Crypto | ML-DSA-65, ML-KEM-768, AES-GCM und Zufallswerte des Browsers |
| Einladungen | cborg | Deterministisches CBOR mit Bytefolgen |
| [Belegscan](../flows/03-adding-expense.md#beleg-scannen) | Tesseract.js, WebAssembly und Web Worker | Lokale Texterkennung mit deutschen und englischen Sprachmodellen |
| Tests | Vitest und fast-check | Komponenten-, Integrations- und Eigenschaftstests |
| HTTP | Hono | Kleine HTTP-Schicht für mehrere Laufzeitumgebungen |
| Echtzeit | `ws` | WebSocket-Transport |
| Datenbank | `better-sqlite3` | Einfache Speicherung auf einer Einzelinstanz |
| Dokumentation | Docusaurus und Mermaid | Versionierte Markdown-Dateien, Übersetzungen, lokale Suche und Diagramme |

## Plattform und Tests

| Bereich | Technik | Anwendung |
|---|---|---|
| Installation und Offline-Start | Web-App-Manifest, Service Worker, Cache API | Nach Build versionierter Cache für statische Dateien |
| Dauerhafter Speicher | StorageManager | Über Adapter beantragen und Status anzeigen |
| Lokale Vorgänge | IndexedDB über `OperationStorageV3` | Eigene Protokoll-v3-Datenbank mit abgeleiteter Projektion |
| Geplante Browsertests | Playwright | Beitritt, Speicherung, Offline-Betrieb und Abgleich |

## Auswahlregeln

- Gepflegte Pakete für die unterstützten Browser und Node-Versionen bevorzugen. Lizenzen und Sicherheit vorab prüfen.
- Native Abhängigkeiten bewusst festlegen und erforderliche Installationsskripte ausdrücklich erlauben.
- libp2p, WebRTC und kombinierter Transport wurden entfernt. Eine Rückkehr braucht einen messbaren Bedarf.
- Die Protokollregeln bleiben unabhängig von ORM, Oberfläche und Plattform-Plugins.
- shadcn/ui-Komponenten unter `packages/web/src/components/ui` pflegen. Seiten schrittweise umstellen und ersetzte globale Klassen nach der letzten Nutzung löschen.
