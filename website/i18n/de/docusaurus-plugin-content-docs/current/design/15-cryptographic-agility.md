# Kryptografische Migration und Schlüsselwechsel

Beim Wechsel des Signatur- oder Verschlüsselungsverfahrens müssen Mitglieder den bisherigen Verlauf prüfen können. Teilnehmerplätze, Ausgaben, Salden und Geräteübertragung sollen erhalten bleiben. Die [Änderungsübersicht](../changelog.md) nennt den ersten Teststand.

## Heute umgesetzt

Der Graph signierter Vorgänge und die festen Plätze bleiben erhalten. Neue Identitäten und Geräte verwenden ML-DSA-65 (FIPS 204) über die festgelegte Noble-Version. Das Signaturverfahren ist bei ML-DSA authentifiziert. Ed25519 behält seine kanonischen Bytes und Prüfregeln. Das Identitätsverzeichnis nutzt Version 2 für ML-DSA und Version 1 für Ed25519. Berechtigungen und Projektion gelten für beide gleich.

ML-DSA-65 signiert den vollständigen kanonischen Vorgang mit eigenem Domänenpräfix. SHA-256 kennzeichnet Vorgänge, Prüfwerte und Relay-Einträge. ML-DSA-Schlüssel und Signaturen tragen eine Kennung und sind mit Base64url kodiert. Der private Schlüssel wird als 32-Byte-Seed gespeichert. Verschlüsselte Sicherungen unterstützen beide Verfahren. Auch eine importierte Ed25519-Stammidentität kann ein neues ML-DSA-Gerät anmelden.

In den Einstellungen kann der Besitzer den aktuellen Ed25519-Geräteschlüssel ersetzen. Die Stammidentität signiert Freigabe und Widerruf. Neuer Schlüssel, Gruppenvorgänge und Verzeichniseinträge werden gemeinsam lokal gespeichert. Das Verzeichnis verteilt den Widerruf an andere Geräte und später entdeckte Gruppen.

Neue Gruppen und Verzeichnisse legen die Relay-Verschlüsselung auf Version 1 fest. AES-256-GCM authentifiziert Version, Gruppen-ID und Eintrags-ID. Bestehende Bereiche behalten ihr Format. Eingehende Daten und Einladungen dürfen gespeicherte Zugänge nicht ändern. Das Relay braucht keine neue Schnittstelle.

Einladungen verwenden verschlüsseltes CBOR mit Versionspräfix und Bytefolgen für UUIDs, Hashes und Geheimnisse. Der unabhängige zufällige AES-Schlüssel von 32 Byte liegt im URL-Fragment. Ältere JSON-Links und das kompakte Format 1 bleiben lesbar. Format 2 bindet wiederverwendbare Berechtigungen an einen eigenen authentifizierten Kontext. Der 32-Byte-Seed für ML-DSA-65 bleibt im Link. Der Nachweis bindet Ausstellung, Gruppe, Platz und Identität. Frühere Übernahmen mit offengelegtem Geheimnis bleiben einmalig. Ältere Clients müssen für neue Formate aktualisiert werden. Details stehen in der [Spezifikation](../protocol/v2/README.md).

## Grenzen

- Bestehende Ed25519-Stammschlüssel bleiben erhalten. Die Sicherheit gemischter Gruppen hängt von allen zugelassenen Verfahren ab. Das Signaturfeld ist an den Akteurschlüssel gebunden und kann für einen ML-DSA-Schlüssel kein schwächeres Verfahren wählen.
- Teilnehmer-IDs bleiben stabil. Identitäts- und Geräterechte verwenden öffentliche Schlüssel als Kennungen. Diese Bindungen lassen sich noch nicht direkt ersetzen.
- Pro Gruppe gibt es ein gemeinsames Geheimnis. Die Formatversion ist keine Schlüsselepoche. Wer das Geheimnis behält, kann damit verschlüsselte Daten weiterhin lesen.
- Ein künftiger Hashwechsel muss bestehende SHA-256-IDs und Verweise erhalten.
- Standardisierte Algorithmen ersetzen keine unabhängige Prüfung von Protokoll und Umsetzung. Diese steht aus.

## Geplante Migration

Stabile Identitäts-IDs sollen von Schlüsselkennungen getrennt werden. Der bisherige öffentliche Stammschlüssel kann historische Berechtigungen bezeichnen. Ein signierter Übergang bindet den Nachfolger an dieselbe Identität. Die bisherige Identität muss noch vertrauenswürdig sein, die neue den Besitz ihres Signaturschlüssels nachweisen. Gruppenrechte, Geräteverzeichnis und Sicherungen müssen den Wechsel abbilden. Für parallele Offline-Wechsel braucht es eine eindeutige Konfliktregel und einen dauerhaften, monotonen Stand akzeptierter Epochen.

Vor der Ablösung von Ed25519 muss ein authentifizierter Prüfpunkt die akzeptierte Menge oder ihre Endpunkte an die neue Regel binden. Spät eintreffende Offline-Vorgänge benötigen eine ausdrückliche Regel. Zeitstempel allein unterscheiden sie nicht von nachträglich erzeugten Signaturen. Relays können Prüfpunkte auslassen oder alte Daten wiederholen. Clients brauchen lokale Referenzen und klare Aktualisierungshinweise.

Für Gruppenschlüssel sind streng steigende, in jeder Nachricht authentifizierte Epochen vorgesehen. Gruppenersteller und Mitgliedschaftsregeln müssen den Übergang zulassen. Jedes zugelassene Mitglied benötigt eigene authentifizierte Zugangsdaten für ML-KEM-768 (FIPS 203), um das neue Geheimnis einzeln zu empfangen. Ein bisheriger gemeinsamer Schlüssel kann seinen Nachfolger nicht vor einem ausgeschlossenen Besitzer verbergen. Schlüsselverpackung und -verteilung brauchen versionierte Authentifizierung. Private KEM-Daten bleiben hinter der Speicherschnittstelle.

Das Relay erkennt Duplikate je Bereich an der Vorgangs-ID. Neue Bereiche oder eine ausdrückliche Behandlung von Epochen müssen daher das erneute Senden alter Vorgänge ohne Änderung signierter Inhalte ermöglichen. Für jede Epoche sind lokale Speicherung, Abgleich und Hinweise bei fehlendem Verlauf festzulegen.

Die Umsetzung erfolgt schrittweise über Identitätsbindung, Berechtigungen und Prüfpunkte, Schlüsselverteilung, Speicherung und Synchronisation bis zur Bedienung. Tests umfassen gemischte Verläufe, Abbrüche, parallele Wechsel, kompromittierte oder widerrufene Schlüssel, Relay-Verlust, Offline-Geräte, Rückstufungsversuche und Sicherungen.

Neu eingeschriebene und aktualisierte Geräte erzeugen zusätzlich einen unabhängigen ML-KEM-768-Schlüssel. Der öffentliche Schlüssel wird mit der Geräteautorisierung signiert. Der private Seed bleibt im Gerätespeicher. Nach einem Ausschluss gelten die entzogenen Schreibrechte sofort. Sobald alle verbleibenden Mitglieder einen gültigen ML-KEM-768-Geräteschlüssel veröffentlicht haben, erstellt das koordinierende Erstellergerät einen neuen Gruppenschlüssel und eine neue Relay-Berechtigung. Die signierten Schlüsselumschläge enthalten die Daten getrennt für jedes berechtigte Gerät. Beim Widerruf des Koordinators übernimmt ein weiteres autorisiertes Erstellergerät. Alte Zugänge bleiben lokal für die Wiederherstellung des Übergangs gespeichert. Neue Vorgänge laufen nach Kenntnis der Rotation über den neuen Namespace. Ein ausgeschlossener Teilnehmer kann den bisherigen, mit seinem alten Schlüssel verschlüsselten Verlauf weiterhin lesen.
