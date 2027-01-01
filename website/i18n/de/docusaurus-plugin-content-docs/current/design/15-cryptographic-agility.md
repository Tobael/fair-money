# Kryptografische Agilität und Schlüsselwechsel

Protokoll v3 verwendet ML-DSA-65 für Stammidentitäten, Geräte und Einladungsnachweise, ML-KEM-768 für den Schlüsselaustausch zwischen Geräten, SHA-256 für Vorgangs-IDs und AES-256-GCM für die Verschlüsselung. Die [Protokollspezifikation](../protocol/v3/README.md) beschreibt die authentifizierten Domänen, Kodierungen und Testvektoren zur Interoperabilität.

## Aktuelle Umsetzung

Jedes Gerät erzeugt zwei unabhängige Zufallswerte für den ML-DSA-Signaturschlüssel und das ML-KEM-768-Schlüsselpaar. Die Stammidentität signiert die Gruppenberechtigung einschließlich des öffentlichen Schlüssels für den Schlüsselaustausch. Das Gerät signiert einen Besitznachweis. Ein Identitätsimport registriert ein neues Gerät mit eigenen Schlüsseln für beide Aufgaben. Passwortverschlüsselte Sicherungen enthalten die Stammidentität, das Verzeichnis und die lokal gespeicherten signierten Gruppenverläufe.

Jede Gruppe beginnt mit einem authentifizierten Relay-Zugang und einer ersten Verschlüsselungsepoche. Beim Ausschluss eines Mitglieds oder beim Zurücksetzen eines Platzes ändern signierte kausale Grenzen die Schreibrechte sofort. Sobald alle verbleibenden Mitglieder über geeignete Geräteschlüssel verfügen, verteilt das zuständige Gerät des Gruppenerstellers neue Gruppen- und Relay-Geheimnisse. Ein signierter Vorgang verbindet die neue Epoche, den Relay-Bereich, den Bindungswert und den Vorgänger. Die Empfänger prüfen und entschlüsseln jeweils ihr eigenes Schlüsselmaterial.

Der lokale Speicher übernimmt den vorbereiteten Wechsel und den neuen Zugang in einer atomaren Transaktion. Ein anderes Gerät, das die Vorgängerepoche noch kennt, kann einem Mitglied einen verpassten Übergang vermitteln. Sobald ein Gerät vom Wechsel erfährt, veröffentlicht es neue Vorgänge nur noch mit dem aktuellen Zugang. Ein böswilliges Relay kann verschlüsselte Daten verzögern, weglassen, wiederholen oder umordnen, auch wenn es keine gültigen Vorgänge fälschen kann.

## Grenzen und künftige Schlüsselwechsel

- Öffentliche Schlüssel dienen derzeit als Kennungen für Stammidentitäten und Geräteberechtigungen. Eine spätere stabile Identitäts-ID und ein signierter Wechsel der Zugangsberechtigung müssen akzeptierte v3-Verläufe und Teilnehmerplätze erhalten.
- Der Widerruf eines Geräts macht einen bereits dort vorhandenen privaten Stammschlüssel nicht ungültig. Der Wechsel des privaten Verzeichnisschlüssels für die gesamte Identität und die Ablösung des Stammschlüssels erfordern eine authentifizierte Migration.
- Die neue Verschlüsselung schützt die Daten eines Geräts erst, wenn der Wechsel abgeschlossen und dem Gerät bekannt ist. Bereits heruntergeladene Daten bleiben mit ihrem jeweiligen Epochenschlüssel lesbar.
- Künftige Wechsel von Algorithmen oder Hashverfahren erfordern eine authentifizierte Versionsauswahl, dauerhaft gespeicherte Prüfpunkte und eindeutige Konfliktregeln. Tests müssen unterbrochene und gleichzeitige Wechsel, verspätete Offline-Vorgänge und unehrliche Relays abdecken.
- Eine unabhängige Prüfung der Kryptografie und des Protokolls steht aus.

Die gezielte Geräteübertragung sowie der Export und Import der Identität bleiben unterstützt. Eine Wiederherstellung über Gruppenmitglieder oder einen Schwellenwert gibt es nicht.
