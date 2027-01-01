# Identität sichern und wiederherstellen

Unter **Einstellungen → Datenübertragung → Identität und Gruppen exportieren** erstellst du eine verschlüsselte Sicherung. Die verschlüsselte Datei darf bis zu 128 MiB groß sein. Das Passwort braucht mindestens acht Zeichen. Das Eingabefeld zeigt die fehlenden Zeichen an. Wähle für eine dauerhafte Sicherung eine lange, einzigartige Passphrase. Die Datei enthält Identität, Zugangsdaten, Verzeichniseinträge und lokal gespeicherte signierte Gruppenverläufe. Synchronisiere fehlende Verläufe vor dem Export.

Importiere die Datei in einem anderen Browserprofil oder auf einem anderen Gerät. Der Import ersetzt die Identität und Gruppen im Zielprofil. Die App prüft die Sicherung vor dem Ersetzen und registriert einen neuen Geräteschlüssel. Danach können beide Geräte synchronisieren.

Für die Übertragung aufs Handy kannst du auch einen [einmaligen QR-Code](design/11-multi-device-sync.md) verwenden. Für den Umstieg auf Protokoll v3 brauchst du eine neue Identität oder eine vorhandene v3-Sicherung.

Sicherungen verwenden die authentifizierte Verschlüsselungsversion 4 und die Snapshot-Version 4. Für eine lesbare Abrechnung exportiere deine Gruppe als PDF oder CSV.
