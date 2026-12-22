# Sicherheitsbefunde vom 22. Dezember 2026

Grundlage sind die 24 Befunde zum Commit `35d96fb`. Der Stand ist für den Stabilitäts-Rollout vorgesehen.

| Nr. | Stand |
|---|---|
| 1 | Strikte WebSocket-Prüfung, Fehlerbehandlung und früher Error-Listener. |
| 2 | HTTP-Body-Ablehnung, begrenzte Antworten, Verbindungen und Leseanfragen, Container-Speicherlimit. |
| 3 | Tageslimits für Speicher und Namespaces, IPv6-/64-Buckets, Ablauf leerer Namespaces. |
| 4 | Format 3 mit Besitznachweisen, Bestätigung und Identitätsprüfcode. Alte Einladungen bleiben lesbar. Ein vom Ersteller signierter Prüfpunkt verankert den vorhandenen Verlauf. |
| 5 | Signierter kausaler Widerrufsstand und unabhängige ML-KEM-768-Geräteschlüssel. Das koordinierende Gerät verteilt neue Gruppenschlüssel und Relay-Berechtigungen, sobald alle verbleibenden Mitglieder passende Schlüssel besitzen. Mit echtem Relay getestet. |
| 6 | Einmaliger kausaler Prüfdurchlauf und atomare Speicherung gültiger Zweige. |
| 7 | Besitznachweis bei der Geräteautorisierung, Widerruf nur für den passenden Besitzer. |
| 8 | Signierte Merge-Vorgänge mit maximal 32 Vorgängern. |
| 9 | ID-Inventar, bestätigte Pakete mit bis zu 32 Datensätzen und automatische Wiederholung fehlender Datensätze nach temporären Limits. |
| 10 | Namespace-Typ bei Erstellung festlegen; keine Umwandlung normaler Gruppen. |
| 11 | Unabhängige Projektion auch bei kollidierenden Ausgaben-IDs, eindeutige Korrektur- und Zahlungsreferenzen. |
| 12 | Sprachunabhängige Reihenfolge von Vorgangs-IDs. |
| 13 | Kausaler und deterministisch berechneter Saldo als Zahlungslimit in allen Gruppen; überzählige Zahlungen bleiben ohne Saldoeffekt. Signierter Widerspruch macht angerechnete Zahlungen rückgängig. |
| 14 | Relay-Adresse vor Verbindung bestätigen, flüchtige Vorschau und begrenzte Rechenaufgabe. Eine eingereichte Anfrage behält den Zugang bis zur Bestätigung. |
| 15 | CSP, HSTS, nosniff und no-referrer im Web-Image. Eigene Traefik-Middleware ist aktiv; CSP, no-referrer, nosniff und Frame-Sperre sind verifiziert. Cloudflare überschreibt HSTS weiterhin mit max-age=0. |
| 16 | Backupformat 3 mit 600.000 PBKDF2-SHA-256-Runden und mindestens 12 Zeichen bei neuen Exporten. |
| 17 | Deployment nur nach erfolgreichem Push auf main im eigenen Repository, gepinnte Actions, geprüfter SSH-Host-Key. Der verifizierte Ed25519-Host-Key ist als Secret mit festem Host-Alias hinterlegt. |
| 18 | Angaben zu lokalem Speicher, Relay, Cloudflare und Löschung ergänzt. **Offen:** rechtliche Prüfung und Prüfung der tatsächlichen Aufbewahrung. |
| 19 | Proxy-Header-Vertrauen beim eigenständigen Relay standardmäßig aus. |
| 20 | Non-Root-Container mit eingeschränkten Rechten. Das Deployment sichert die vorhandene SQLite-Datenbank und passt bei gestopptem Relay die Besitzrechte an. |
| 21 | Öffentlicher Health-Endpunkt zeigt nur den Status. |
| 22 | Begrenzte Seiten, Laufzeit, Größe und Cursor-Fortschritt. |
| 23 | Exakte Split-Summen und Betragsgrenzen für neue Vorgänge in Sicherheitsrichtlinie 1. |
| 24 | Mehrdeutige Beträge in der automatischen Erkennung ablehnen, Zahlenformat in der Vorschau auswählen. |

Weitere Grenzen und die geplante Schlüsselrotation stehen in der [kryptografischen Migration](../design/15-cryptographic-agility.md). Ein bösartiges Relay kann verschlüsselte Daten verzögern, weglassen, wiederholen oder umordnen, auch wenn es keinen gültigen Vorgang fälschen kann.

Nachbefund — Relay-Verbindungserschöpfung: Standardmäßig 1.024 Verbindungen insgesamt und zehn pro Quelle. Überzählige Verbindungen werden vor dem WebSocket-Upgrade abgewiesen. PING verlängert keine untätige Verbindung.
