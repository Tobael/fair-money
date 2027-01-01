# Eigenes Relay betreiben

Ein Relay speichert verschlüsselte Nachrichten. Betreiber sehen Gruppenbereiche, Größen, Zeitpunkte, IP-Adressen und Verkehrsvolumen. Sie erhalten weder Klartext noch Gruppengeheimnisse, Einladungsgeheimnisse oder private Identitätsschlüssel. Ein böswilliges oder defektes Relay kann Daten verzögern, weglassen, wiederholen, umsortieren oder dauerhaft löschen.

## Betrieb und Voraussetzungen

Du entscheidest, wie du das Relay betreibst. Für den öffentlichen Zugang brauchen die Clients eine sichere WebSocket-Adresse und ein gültiges TLS-Zertifikat. Ein Relay-Prozess benötigt ein beschreibbares Verzeichnis für SQLite. Die Datenbank ist ein Zwischenspeicher. Mitglieder mit vollständigem Verlauf können ein leeres Relay wieder befüllen.

## Beispiel mit Docker Compose

Dieses Beispiel nutzt Compose v2 und einen Reverse Proxy. Das Relay lauscht nur lokal. Der Proxy leitet HTTPS und WebSocket-Verbindungen weiter.

```bash
cp .env.relay.example .env.relay
docker compose --env-file .env.relay -f docker-compose.relay.yml up -d --build
docker compose --env-file .env.relay -f docker-compose.relay.yml ps
curl --fail http://127.0.0.1:8443/api/v3/health
```

Der Zustandscheck bestätigt den Start des HTTP-Prozesses und das Öffnen der Datenbank. DNS, TLS, WebSocket-Weiterleitung und Gruppenzugang sind gesondert zu testen.

Richte einen Reverse Proxy für den lokalen Port ein. Caddy leitet WebSocket-Upgrades automatisch weiter.

```caddyfile
relay.example.org {
    reverse_proxy 127.0.0.1:8443
}
```

Als Relay-Adresse dient dann `wss://relay.example.org/ws/v3`. Prüfe auch `https://relay.example.org/api/v3/health`.

## Relay in der App wählen

Öffne **Einstellungen** und speichere unter **Relay-Server** eine sichere WebSocket-Adresse wie `wss://relay.example.org/ws/v3`. Diese lokale Wahl gilt für neue Gruppen des Browsers.

Bestehende Gruppen, Einladungen und lokale Zugänge behalten das bisherige Relay. Ein Umzug benötigt einen ausdrücklichen Protokollvorgang, damit alle Mitglieder dasselbe Ziel verwenden. Wer über eine Einladung beitritt, erhält URL und Zugangsberechtigung automatisch. Das Relay kann aus den verschlüsselten Daten weder Inhalte noch private Schlüssel ableiten.

## Erreichbarkeit prüfen

Prüfe beide Endpunkte von einem Client außerhalb des Servernetzes. Die WebSocket-Verbindung muss den Upgrade unterstützen.

```bash
curl --fail https://relay.example.org/api/v3/health
npx wscat -c wss://relay.example.org/ws/v3
```

## Konfiguration

| Variable | Standard | Bedeutung |
|---|---:|---|
| `RELAY_PORT` | `8443` | Lokaler Host-Port in Compose |
| `RELAY_ADMIN_TOKEN` | deaktiviert | Mindestens 32 Zeichen für geschützte Verwaltung |
| `MAX_OPERATION_SIZE_BYTES` | `65536` | Verschlüsselte Bytes pro dekodiertem Vorgang |
| `MAX_OPERATIONS_PER_GROUP` | `1000000` | Vorgänge je Gruppe |
| `MAX_GROUP_STORAGE_BYTES` | `67108864` | Verschlüsselte Bytes je Gruppe |
| `MAX_TOTAL_STORAGE_BYTES` | `1073741824` | Verschlüsselte Bytes insgesamt |
| `MAX_NAMESPACES` | `10000` | Normale und einmalige Bereiche insgesamt |
| `MAX_WS_MESSAGE_SIZE_BYTES` | `131072` | WebSocket-Nachricht vor dem Einlesen, in Bytes |
| `MAX_NAMESPACE_CREATIONS_PER_IP_PER_MINUTE` | `30` | Neue Bereiche je Client-IP und Minute |
| `MAX_NAMESPACE_CREATIONS_PER_IP_PER_DAY` | `300` | Neue Bereiche je Client-IP und Tag |
| `MAX_READS_PER_IP_PER_MINUTE` | `600` | Leseanfragen je Client-IP und Minute |
| `MAX_UPLOAD_BYTES_PER_IP_PER_DAY` | `134217728` | Neue verschlüsselte Bytes je Client-IP und Tag |
| `MAX_PUBLISHES_PER_IP_PER_MINUTE` | `3000` | Sendeversuche je Client-IP und Minute |
| `MAX_UPLOAD_BYTES_PER_IP_PER_MINUTE` | `16777216` | Dekodierte Upload-Bytes je Client-IP und Minute |
| `MAX_RATE_LIMIT_SOURCES` | `10000` | Gespeicherte IP-Zähler je Ratenbegrenzung |
| `ADMISSION_DIFFICULTY_BITS` | `16` | Schwierigkeit des Arbeitsnachweises für neue Bereiche (höchstens 20 Bit), `0` schaltet ihn ab |
| `MAX_CONNECTIONS` | `1024` | Gleichzeitige WebSockets insgesamt; weitere 256 TCP-Verbindungen für HTTP und Verbindungsaufbau |
| `MAX_CONNECTIONS_PER_IP` | `10` | Gleichzeitige WebSockets je Client-IP beziehungsweise IPv6-/64-Netz |
| `TRUST_PROXY` | `false` | Gewählten Proxy-Header zur Besucher-IP für Limits nutzen |
| `TRUST_PROXY_CLIENT_IP_HEADER` | `x-forwarded-for` | Geprüfte Quelle der Besucher-IP |
| `WS_IDLE_TIMEOUT_MS` | `60000` | WebSockets ohne autorisierte Anfrage nach dieser Frist schließen; für die erste Autorisierung gelten höchstens 10 Sekunden, PING verlängert die Frist nicht |
| `PAGE_SIZE` | `500` | Vorgänge pro Seite |
| `OPERATION_RETENTION_DAYS` | `0` | Unbegrenzt bei `0`, sonst stündliches dauerhaftes Löschen nach Frist |

Setze `TRUST_PROXY=true` nur bei ausschließlicher Erreichbarkeit über einen vertrauenswürdigen Proxy, der den gewählten Header (standardmäßig `X-Forwarded-For`) überprüft und ersetzt. Bei direkter Erreichbarkeit muss die Einstellung aus bleiben. Bei mehreren Proxys begrenze Verbindungen am äußeren Zugang. Als Quelle kannst du `x-forwarded-for` oder `cf-connecting-ip` wählen.

Gültige Zugänge schützen bestehende Bereiche. Jeder kann eine eigene UUID und Berechtigung erfinden. Das Relay erkennt fremde Inhalte nicht. Speicher-, Bereichs- und IP-Limits begrenzen den Verbrauch einzelner Quellen. Öffne den Dienst erst mit wirksamer Zulassungskontrolle für die Allgemeinheit. Überwache SQLite und das Dateisystem und warne deutlich vor der Obergrenze.

IPv6-Adressen teilen sich ein Limit je /64-Präfix. Leere Bereiche verfallen nach einem Tag. `TRUST_PROXY` bestimmt, ob die direkte Verbindungsadresse oder der konfigurierte Header zählt. Ratenlimits gelten pro Prozess und beginnen nach einem Neustart von vorn. Bei mehreren Instanzen sind gemeinsame Grenzen am vertrauenswürdigen Zugang nötig.

Für neue Bereiche nennt das Relay die Schwierigkeit eines an UUID und Berechtigung gebundenen Arbeitsnachweises. Der Client liefert ihn beim erneuten Registrieren. Bestehende Bereiche benötigen keine Wiederholung. Dies verteuert anonyme Massennutzung ohne Konten oder zentrale Ausgabestelle. Gegen verteilte Angriffe bleiben zusätzliche Speicher-, Raten- und Proxy-Limits erforderlich.

## Missbrauch verwalten

Erst ein `RELAY_ADMIN_TOKEN` mit mindestens 32 Zeichen aktiviert die HTTP-Verwaltung. Erzeuge einen Zufallswert, halte ihn außerhalb der Versionsverwaltung und verwende TLS. Die API liefert weder verschlüsselte Inhalte noch Zugangsberechtigungen.

Beschränke den Verwaltungszugang auf autorisierte Personen. Lege den Token in einem geschützten Geheimnisspeicher ab.

Gesamtverbrauch und größte Bereiche abfragen.

```bash
printf 'header = "Authorization: Bearer %s"\n' "$RELAY_ADMIN_TOKEN" \
  | curl --fail --config - 'https://relay.example.org/api/v3/admin/storage?limit=25'
```

**Der folgende Befehl sperrt einen Bereich und löscht alle dort gespeicherten Daten dauerhaft.** Prüfe zuerst die Gruppen-ID.

```bash
GROUP_ID=00000000-0000-4000-8000-000000000000
printf 'header = "Authorization: Bearer %s"\n' "$RELAY_ADMIN_TOKEN" \
  | curl --fail --request DELETE --config - "https://relay.example.org/api/v3/admin/namespaces/$GROUP_ID"
```

Die Sperre gilt nur auf diesem Relay. Sie identifiziert keine Person und belegt keinen Missbrauch. Mitglieder behalten ihre lokale Gruppe, können diesen Bereich auf dem gesperrten Relay aber nicht neu anlegen. Ersetze einen offengelegten Verwaltungstoken sofort.

Standardmäßig ist keine Löschfrist aktiv. Bei Wiederverbindung sendet jedes Mitglied seine verschlüsselten Vorgänge erneut. Fehlen Daten auf dem Relay, muss ein Mitglied mit dem benötigten Verlauf online kommen.

## Sicherung

Halte das Relay vor dem Kopieren an, damit SQLite und das Schreibprotokoll einen konsistenten Stand bilden.

```bash
docker compose --env-file .env.relay -f docker-compose.relay.yml stop relay
mkdir -p relay-backup
docker cp "$(docker compose --env-file .env.relay -f docker-compose.relay.yml ps -q relay):/app/data/." relay-backup/
docker compose --env-file .env.relay -f docker-compose.relay.yml start relay
```

Verschlüssele Sicherungen, beschränke den Zugriff und teste die Wiederherstellung regelmäßig auf einem separaten Host. Auch Metadaten und geschützte Gruppenbereiche sind sensibel.

## Wiederherstellung

**Die Wiederherstellung ersetzt die aktuelle Datenbank.** Halte das Relay während des Austauschs angehalten.

```bash
docker compose --env-file .env.relay -f docker-compose.relay.yml stop relay
docker compose --env-file .env.relay -f docker-compose.relay.yml run --rm --no-deps --entrypoint sh relay -c 'rm -f /app/data/relay-v3.db /app/data/relay-v3.db-shm /app/data/relay-v3.db-wal'
docker cp relay-backup/. "$(docker compose --env-file .env.relay -f docker-compose.relay.yml ps -q relay):/app/data/"
docker compose --env-file .env.relay -f docker-compose.relay.yml start relay
curl --fail http://127.0.0.1:8443/api/v3/health
```

Clients prüfen die abgerufenen Vorgänge kryptografisch. Nach der Sicherung veröffentlichte Daten können zunächst fehlen.

## Aktualisierung

```bash
git pull --ff-only
docker compose --env-file .env.relay -f docker-compose.relay.yml build --pull relay
docker compose --env-file .env.relay -f docker-compose.relay.yml up -d relay
docker compose --env-file .env.relay -f docker-compose.relay.yml ps
curl --fail http://127.0.0.1:8443/api/v3/health
```

Lies vorher die Änderungshinweise. Das Relay verwendet `relay-v3.db`.

## Betriebsgrenzen

- Pro SQLite-Volume darf nur ein Relay-Prozess laufen. Binde dieselbe Datenbank nie in mehrere Container ein.
- Überwache freien Speicher, Neustarts, Zustandsfehler, Verbindungen und Datenbankwachstum.
- Begrenze Anfragen und Bandbreite zusätzlich am Reverse Proxy.
- Protokolliere weder Abfrageparameter, WebSocket-Inhalte, Einladungslinks, Berechtigungen noch entschlüsselte Clientdaten.
- Bei Datenbankverlust geht die Serverkopie verloren. Mitglieder mit den benötigten lokalen Vorgängen können sie wieder bereitstellen.

Beim Einsatz des mitgelieferten Relay-Containers muss das Verzeichnis unter `/app/data` für UID und GID 1000 beschreibbar sein. Weitere Hinweise findest du unter [Zugang absichern](traefik-security.md).
