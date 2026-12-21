# Traefik absichern

Im Homelab leitet der Traefik-Dateianbieter HTTPS-Anfragen für `money.betz.coffee` im gemeinsamen Docker-Netz direkt an den Netzwerkalias des Containers `fair-money-web` weiter. Die zentrale Route erlaubt `traefik.enable=false` am Webcontainer. Die Middleware `public-browser` prüft die Cloudflare-Gegenstelle, begrenzt Anfragen anhand von `CF-Connecting-IP` und setzt die gemeinsamen Sicherheitsheader. Der Einstiegspunkt `websecure` ergänzt den globalen Noindex-Header.

Der eigene Relay-Hostname nutzt `public-api` mit Cloudflare-Prüfung und Protokolllimits. WebSockets, Installationsmetadaten, Service Worker und Einladungen sind ohne interaktive Prüfung erreichbar.

## Fragment der Einladung

Der Pfad enthält verschlüsselte Daten. Der Schlüssel steht im lokalen URL-Fragment. Frontend und Einrichtung müssen diese Trennung bewahren. Keine vorgeschaltete Prüfung darf das Fragment in einer HTTP-Anfrage mitsenden.

Die frühere Anubis-Prüfung übertrug das Fragment in ihrer Validierungsanfrage. Das Homelab ersetzte sie durch direkte Weiterleitung. Am 19. Dezember 2026 lieferten ein synthetischer Einladungspfad und das JavaScript des Frontends HTTP 200. Direkte LAN-Anfragen an den öffentlichen Ursprung erhielten HTTP 403. Der eigene Anubis-Container wurde entfernt, das Relay blieb erreichbar. Die passende Compose-Änderung im Homelab gehört in die reguläre Bereitstellung. Die Einrichtung ist am ausgelieferten Webbuild gesondert zu prüfen.
