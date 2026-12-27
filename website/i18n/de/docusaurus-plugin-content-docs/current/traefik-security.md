# Zugang absichern

Wähle die Netzwerkkonfiguration passend zu deinem Betrieb. Prüfe die öffentlichen Endpunkte aus Sicht des Browsers. Für das Relay brauchst du sichere WebSockets unter `/ws/v3` und einen Zustandscheck unter `/api/v3/health`. Beschränke die optionale Verwaltung auf berechtigte Personen.

Wenn du auch die Web-App hostest, müssen Einladungen, Installationsdaten und der Service Worker ohne interaktive Prüfung erreichbar sein.

## Fragment der Einladung

Der Pfad enthält verschlüsselte Daten. Der Schlüssel steht im lokalen URL-Fragment. Frontend und Einrichtung müssen diese Trennung bewahren. Keine vorgeschaltete Prüfung darf das Fragment in einer HTTP-Anfrage mitsenden.

Prüfe einen synthetischen Einladungspfad mit einem harmlosen Fragment. Die App muss direkt laden. Die Markierung muss in der endgültigen Browser-URL erhalten bleiben und in HTTP-Pfad und Abfrage fehlen. Wenn du einen Proxy einsetzt, prüfe, ob direkte Anfragen dessen Schutz umgehen können.

## Sicherheitsheader

Prüfe die öffentlich ausgelieferten Header für die Web-App und die Einladungsroute. Dazu gehören Content Security Policy (CSP), HSTS, `Referrer-Policy: no-referrer` und `X-Content-Type-Options: nosniff`. Unterbinde das Einbetten in fremde Seiten. Die mitgelieferte Konfiguration steht in `nginx-security-headers.conf`.

Für **/ocr/worker.js** gilt eine eigene CSP. Erlaube dort `script-src 'self' 'wasm-unsafe-eval'` und `connect-src 'self'`. Der Worker lädt die Texterkennung und Sprachdaten lokal. Ein Proxy darf diese Richtlinie nicht durch die strengere App-Richtlinie ersetzen oder eine zweite restriktive CSP anhängen.
