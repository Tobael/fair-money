---
title: Lokale Entwicklung
---

# Lokale Entwicklung

## App starten

Nutze wie CI und Container Node.js 24 LTS und npm. Unterstützt wird Node.js ab 22.12. Führe die Befehle im Hauptverzeichnis aus.

```bash
npm ci
npm run build --workspace=packages/core
```

Starte das Relay in einem Terminal und den Webclient in einem zweiten.

```bash
npm run dev --workspace=packages/relay
```

```bash
npm --workspace=packages/web run dev -- --host
```

Öffne `http://localhost:5173`. Vite leitet lokale Relay-Anfragen an Port 8443 weiter. Für öffentliche Instanzen brauchst du eine [sichere WebSocket-Adresse](relay-self-hosting.md).

Das App-Symbol stammt aus `packages/web/public/euro-lock.svg`. Nach Änderungen erzeugt `sh scripts/build-icons.sh` mit `rsvg-convert` die PNG-Dateien und kopiert das SVG für die Dokumentation.

Der Webbuild erzeugt aus `FAIR_MONEY_DOMAIN` die absolute HTTPS-Bildadresse für Messenger. Compose übergibt den öffentlichen Frontend-Hostnamen. Bei einem separaten Build setze die Variable etwa auf `expenses.example.com`. Ohne Angabe verwendet der lokale Build einen relativen Bildpfad.

## Verzeichnisse

| Pfad | Inhalt |
|---|---|
| `packages/core` | Kryptografie, Protokoll, Berechtigungen, Projektionen und Abgleich |
| `packages/web` | React-Client und Browseradapter |
| `packages/relay` | Selbst betreibbares Relay mit Hono, WebSockets und SQLite |
| `docs` | Englische Dokumentation, Schemata und Testvektoren |
| `website` | Docusaurus, Übersetzungen und eigene Build-Abhängigkeiten |

## Qualitätsprüfungen

```bash
npm run lint
npm test
npm run build
git diff --check
```

Relay-Integrationstests benötigen lokale HTTP- und WebSocket-Verbindungen. Weitere Kriterien stehen in der [Teststrategie](design/13-testing-strategy.md) und im [manuellen Prüfplan](manual-web-test-plan.md).

## Testumgebungen für Branches

Jeder Push startet die CI. Ein Timer auf einem eigenen Testserver prüft das öffentliche Repository alle fünf Minuten. Er veröffentlicht den aktuellen Stand eines Branches nach erfolgreicher Push-CI. Bei laufenden oder fehlgeschlagenen Prüfungen bleibt die letzte funktionierende Version verfügbar. Beim Löschen des Branches entfernt der Dienst Container, Netzwerk und Relay-Volume. Produktion und Dokumentation nutzen weiterhin `main`.

Gültige DNS-Namen ergeben direkt eine eigene Adresse wie `https://protocol-v3-cutover.money.betz.coffee`. Andere Namen erhalten eine bereinigte Kurzform mit Hash. Jede Adresse hat eigenen IndexedDB- und PWA-Speicher. Unter `/ws/v3` und `/api/v3/health` ist das eigene Relay erreichbar. Verwende Testidentitäten und Testgruppen.

### Testserver einrichten

1. Verwende einen eigenen Server mit Git, Python ab 3.11, Docker Compose, systemd und lokal installiertem Traefik v3. Gib dem Dienstkonto `fair-money-previews` Docker-Zugriff. Halte Produktionsdaten und Zugangsdaten getrennt.
2. Leite `*.money.betz.coffee` per DNS an den Testserver und richte das passende Zertifikat ein. Bei Cloudflare muss auch das Edge-Zertifikat die verschachtelte Wildcard abdecken. Behalte den Produktionseintrag. Erlaube HTTPS und WebSockets ohne interaktive Prüfung. Deaktiviere die Protokollierung der Einladungspfade.
3. Installiere die geprüften Dateien aus `scripts/previews/`. Traefik liest `/etc/traefik/traefik.yaml`. Lege Zertifikat und Schlüssel an den in `edge.yaml` angegebenen Pfaden ab. Die Container veröffentlichen nur lokale Ports. Der Dienst erstellt die Routen nach erfolgreicher Prüfung beider Container.

```bash
sudo install -d /opt/fair-money-previews /var/lib/fair-money-previews/routes
sudo install -m 644 scripts/previews/{reconcile.py,compose.yaml} /opt/fair-money-previews/
sudo install -m 644 scripts/previews/traefik.yaml /etc/traefik/traefik.yaml
sudo install -m 644 scripts/previews/edge.yaml /var/lib/fair-money-previews/routes/
sudo install -m 644 scripts/previews/fair-money-previews.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now fair-money-previews.timer
sudo systemctl start fair-money-previews.service
```

Prüfe die veröffentlichte URL im Dienstjournal. Öffne den Branch mit einem neuen Browserprofil. Prüfe `/api/v3/health` und die WSS-Verbindung zum gleichen Host. Teile eine Testeinladung und prüfe, ob sie den richtigen Branch öffnet. Prüfe die getrennte Speicherung und die Entfernung einer gelöschten Testumgebung.

## Dokumentation bauen und prüfen

Docusaurus liest die Markdown-Dateien und Testvektoren aus `docs/`. Ergänze Seiten in `website/sidebars.js`.

```bash
npm ci --prefix website
npm run docs:dev
```

Englisch ist die Standardsprache. Lege deutsche Seiten mit identischen relativen Pfaden unter `website/i18n/de/docusaurus-plugin-content-docs/current/` ab. Verwende [Docusaurus-Übersetzungsdateien](https://docusaurus.io/docs/i18n/tutorial) für Navigation, Seitenleiste, Fußzeile und Suche. Schemata und Testvektoren bleiben zentral in `docs/`. Die folgenden Befehle aktualisieren die Sprachdateien und starten die deutsche Vorschau.

```bash
npm --prefix website run write-translations -- --locale de
npm --prefix website run start -- --locale de
```

Baue beide Sprachen und prüfe vor der Veröffentlichung die internen Verweise.

```bash
npm run docs:build
npm run docs:serve
```

GitHub Pages veröffentlicht die erfolgreich gebaute Dokumentation von `main` unter `https://tobael.github.io/fair-money/`. Anwendung, Infrastruktur und Dokumentation liegen gemeinsam auf diesem Zweig. Änderungen lösen auch die CI und Bereitstellung von Web-App und Relay aus.

Halte beide Sprachfassungen der Änderungsübersicht auf demselben Stand. Dokumentiere sichtbare Änderungen unter [Noch nicht veröffentlicht](changelog.md). Halte Meilensteine mit Datum und Commit-Links fest. Gruppiere Änderungen nach Funktion oder Fehlerbehebung und trenne heutige Grenzen von Zielen.
