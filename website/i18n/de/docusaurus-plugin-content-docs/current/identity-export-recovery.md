# Ältere Sicherung wiederherstellen

**Du siehst deine Ausgaben noch auf einem Gerät?** Öffne dort **Einstellungen** und wähle unter **Datenübertragung** die Schaltfläche **Alle Daten exportieren (JSON)**. Die neue Sicherung enthält den lokalen Verlauf und lässt sich direkt offline importieren.

**Du hast nur noch eine Datei?** Probiere den Import in einem separaten Browserprofil aus. Der Import ersetzt die Identität und alle lokalen Gruppen dieses Profils. Meldet die App, dass der Gruppenverlauf fehlt, folge dem Link zur Anleitung oder nutze das Werkzeug unten. Auch ein falsches Passwort oder eine beschädigte Datei kann den Import verhindern.

## Fehlenden Verlauf abrufen

1. Öffne ein Terminal im Hauptverzeichnis des Projekts. Nutze Node.js 24 LTS und passe den Dateipfad an.

   ```bash
   npm ci
   npm run recover:identity -- "/pfad/zur/fair-money-identity.json"
   ```

2. Gib das ursprüngliche Passwort ein. Die Eingabe bleibt unsichtbar. Bei einer aktuellen Sicherung empfiehlt das Werkzeug den direkten Import. Bei einer älteren Datei fragt es für jede Gruppe den verschlüsselten Verlauf beim jeweiligen Relay ab und meldet das Ergebnis.
3. Sobald sich mindestens eine Gruppe wiederherstellen lässt, gibt das Werkzeug den Pfad zur neuen verschlüsselten Sicherung aus. Kopiere sie aus dem temporären Verzeichnis an einen sicheren Ort. Importiere sie mit dem ursprünglichen Passwort in einem separaten Browserprofil. Prüfe jede Gruppe und die letzten Ausgaben, bevor du das Profil wechselst.

Fehlen Einträge, bitte ein Mitglied mit vollständigem Verlauf, online zu gehen und zu synchronisieren. Wiederhole den Vorgang mit der Originaldatei. Ein böswilliges Relay kann verschlüsselte Daten verzögern, auslassen, erneut senden oder umsortieren. Es kann keine gültigen Vorgänge fälschen. Auch ein geprüfter Verlauf kann Lücken haben.

## Was das Werkzeug prüft

Es entschlüsselt lokal, prüft Signaturen, Abhängigkeiten und Berechtigungen und stellt sicher, dass die Identität einen Teilnehmerplatz besitzt. Es behält die ursprüngliche Identität, legt ein neues privates Verzeichnis an und übernimmt nur wiederhergestellte Gruppen. Geräte mit unterschiedlichen Verzeichnissen können gemeinsame Gruppen weiterhin abgleichen. Originaldatei und Browserdaten bleiben unangetastet. Das Werkzeug veröffentlicht keine Vorgänge.

## Was die Zahlen bedeuten

| Feld | Bedeutung |
|---|---|
| Außen `v: 2` | Passwortverschlüsselung beider Dateitypen |
| Im verschlüsselten Inhalt `version: 3` | Aktuelle Sicherung mit Identität, Verzeichnis und Gruppenverläufen. Die App liest und schreibt dieses Format. |
| Im verschlüsselten Inhalt `version: 2` | Ältere Sicherung mit Identität und Gruppenzugängen ohne Verlauf. Nur das Werkzeug liest sie. |

Das Gruppenprotokoll hat eine eigene Versionsnummer. Zum Wiederherstellen musst du keine Nummer nachschlagen oder ändern.
