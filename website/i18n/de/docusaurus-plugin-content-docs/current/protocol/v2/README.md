# Fair Money – Spezifikation für Protokoll v2

Dieser Entwurf ist die verbindliche Grundlage für Implementierung und Interoperabilitätstests. MUSS, DARF NICHT, ERFORDERLICH, SOLLTE, SOLLTE NICHT und DARF sind normativ zu verstehen.

## Kodierung und Kennungen

- JSON-Objekte MÜSSEN nach RFC 8785 kanonisiert und als UTF-8 serialisiert werden.
- Ganzzahlen MÜSSEN im exakt darstellbaren JavaScript-Bereich liegen. Gleitkommazahlen sind für Beträge verboten.
- Öffentliche Ed25519-Schlüssel, Ed25519-Signaturen, Vorgangs-IDs und Prüfwerte MÜSSEN hexadezimal mit Kleinbuchstaben kodiert sein. Öffentliche ML-DSA-65-Schlüssel und Signaturen tragen das Präfix `ml-dsa-65:`, gefolgt von kanonischem Base64url ohne Füllzeichen für 1952 bzw. 3309 Byte.
- Gruppen-, Teilnehmer-, Berechtigungs-, Ausgaben- und Geräte-IDs MÜSSEN UUID-Zeichenketten in Kleinbuchstaben sein.
- Vorgängerlisten MÜSSEN lexikografisch sortiert, duplikatfrei und auf die bekannten Endpunkte des Graphen beschränkt sein.
- Unbekannte Felder in signierten v2-Objekten MÜSSEN zur Ablehnung führen.

## Signierter Vorgang

Ein unsignierter Vorgang enthält genau diese Felder.

```ts
interface UnsignedOperation {
  protocolVersion: 2;
  signatureSuite?: 'ml-dsa-65';
  groupId: string;
  parents: string[];
  lamportClock: number;
  createdAt: number;
  actorPublicKey: string;
  payload: OperationPayload;
}
```

Die Vorgangs-ID ist der SHA-256-Hash der RFC-8785-Bytes in hexadezimaler Kleinschreibung. Zur Übertragung kommen genau `operationId` und `signature` hinzu.

- Fehlt `signatureSuite`, MÜSSEN Schlüssel und Signatur die bisherigen Ed25519-Kodierungen verwenden. Die signierte Nachricht ist die UTF-8-Zeichenkette `fair-money:v2:operation:<operationId>`.
- Bei `signatureSuite: "ml-dsa-65"` MÜSSEN Schlüssel und Signatur die ML-DSA-65-Kodierungen verwenden. Signiert wird das UTF-8-Präfix `fair-money:v2:operation:ml-dsa-65:` mit den vollständigen RFC-8785-Bytes des unsignierten Vorgangs direkt dahinter. Es gilt reines ML-DSA-65 nach FIPS 204 mit leerem Kontext. Passen Schlüssel, Verfahren oder Signatur nicht zusammen, MUSS die Prüfung scheitern. Größe und Bedeutung von IDs und Vorgängerverweisen bleiben gleich.

Neue Identitäten und neue Geräte verwenden ML-DSA-65, auch unter einer Ed25519-Stammidentität. Bestehende Identitäten behalten ihren Stammschlüssel. Ein Gerätewechsel autorisiert den neuen Schlüssel und widerruft den alten. Gemischte Verläufe behalten das Berechtigungsmodell von v2. Clients, die nur die alte Kodierung verstehen, müssen vor der Teilnahme an Gruppen mit ML-DSA aktualisiert werden.

`GroupCreated` MUSS ohne Vorgänger den Zähler null haben. Jeder andere Vorgang MUSS mindestens einen Vorgänger haben und sein Zähler MUSS um eins größer sein als der größte Vorgängerzähler. `createdAt` DARF NICHT über Rechte entscheiden. `GroupCreated.expenseEditPolicy` gilt für die Lebensdauer der Gruppe. Ohne Angabe gilt `collaborative`.

## Vorgangsgraph und Auswertung

```mermaid
flowchart LR
    Root[GroupCreated] --> A[Paralleler Vorgang A]
    Root --> B[Paralleler Vorgang B]
    A --> Merge[Späterer Vorgang mit beiden Vorgängern]
    B --> Merge
```

Clients prüfen Vorgänger vor Nachfolgern. Gleichzeitig auswertbare Vorgänge werden aufsteigend nach `(lamportClock, operationId)` sortiert. Der Graph bestimmt die Kausalität. Zwei Vorgänge sind parallel, wenn keiner vom anderen abstammt. Gültige parallele Vorgänge MÜSSEN erhalten bleiben.

Die Projektion verarbeitet nur Vorgänge, die Schema-, Hash-, Signatur-, Kausalitäts- und Berechtigungsprüfungen bestanden haben. Konfliktregeln DÜRFEN NICHT zur Annahme ungültiger Vorgänge führen.

## Teilnehmerplätze

`GroupCreated` bindet den Platz des Erstellers an den signierenden Stammschlüssel. Ausgaben verweisen auf Teilnehmer-IDs. Es gilt vorläufig folgende Verwaltung.

- Nur der Ersteller oder seine autorisierten Geräte dürfen Plätze anlegen, umbenennen, sperren oder zurücksetzen und Einladungen ausstellen oder widerrufen.
- Jede Übernahme erfordert eine aktive Berechtigung und die Stammsignatur des Empfängers. `targeted` legt einen Platz fest. Das bisherige `any-unclaimed-slot` gestattet einmal die Wahl eines freien Platzes. `any-unclaimed-slot-reusable` erlaubt verschiedenen Identitäten bis zum Widerruf jeweils eine zulässige Wahl.
- Beim Zurücksetzen endet die bisherige Schlüsselbindung für die Zukunft. Frühere Ausgaben bleiben erhalten. Alle älteren Berechtigungen für diesen Platz verfallen. Eine Ersatzeinladung MUSS nach dem Zurücksetzen ausgestellt werden.

Ob zum Zurücksetzen weitere Zustimmungen nötig sein sollen, ist noch offen.

## Einladungen und ihre Gültigkeit

```mermaid
stateDiagram-v2
    [*] --> Aktiv: ClaimCapabilityIssued
    Aktiv --> Widerrufen: ClaimCapabilityRevoked
    Aktiv --> Verbraucht: Einmalige Übernahme
    Aktiv --> Aktiv: Wiederverwendbare Einladung
    Widerrufen --> [*]
    Verbraucht --> [*]
```

Einmal-Links kodieren ein zufälliges Geheimnis von 32 Byte als Base64url ohne Füllzeichen. Die signierte Ausstellung enthält `SHA-256(secretBytes)`. Die signierte Übernahme legt das Geheimnis im verschlüsselten Verlauf offen. Die Prüfung vergleicht die Hashes in konstanter Zeit. Bisherige Einmal-Links und ihre Vorgänge behalten Format und Bedeutung.

Für wiederverwendbare Links entsteht aus einem zufälligen 32-Byte-Seed ein eigenes ML-DSA-65-Schlüsselpaar. Der verschlüsselte Link enthält den Seed in `claimSecret`. Die signierte Ausstellung enthält den Geltungsbereich `any-unclaimed-slot-reusable`, `secretCommitment` mit `SHA-256(seedBytes)` und den ausdrücklich gekennzeichneten öffentlichen Schlüssel in `proofPublicKey`. Der Seed bleibt außerhalb des Verlaufs.

Die wiederverwendbare Übernahme `ParticipantSlotClaimed` enthält `issueOperationId` und `claimProof`, aber kein `claimSecret`. `claimProof` ist eine gekennzeichnete ML-DSA-65-Signatur über das nach RFC 8785 kanonisierte JSON-Objekt mit genau diesen Feldern.

| Feld | Wert |
|---|---|
| `domain` | `fair-money:v2:reusable-claim:ml-dsa-65:1` |
| `groupId` | Gruppen-UUID |
| `issueOperationId` | ID der konkreten signierten Ausstellung |
| `capabilityId` | UUID der Berechtigung |
| `participantId` | UUID des gewählten Platzes |
| `claimantRootPublicKey` | Öffentlicher Stammschlüssel des Empfängers |

Die Stammidentität signiert zusätzlich den vollständigen Übernahmevorgang. Die Prüfung wählt die kausal zugehörige Ausstellung und deren signierten öffentlichen Schlüssel. Vor dem Angebot zur Übernahme prüft der Client den Prüfwert des Seeds und den abgeleiteten öffentlichen Schlüssel. Der Nachweis ist an Gruppe, Ausstellung, Platz und Empfänger gebunden. Es gilt die bestehende Implementierung von [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final).

Auch bei voller Gruppe bleibt der wiederverwendbare Link aktiv und widerrufbar. Er funktioniert erst wieder mit einem geeigneten freien Platz, einschließlich später hinzugefügter Plätze. Nach der Ausstellung zurückgesetzte Plätze brauchen eine neue Berechtigung. Wer bereits einen aktiven Platz kontrolliert, kann über den wiederverwendbaren Link keinen weiteren belegen. Eine kausal wiederholte ID einer wiederverwendbaren Berechtigung ist ungültig.

Eine Übernahme MUSS von der Ausstellung abstammen und DARF NICHT von einem Widerruf abstammen. Einmal-Links verfallen auch nach einer kausal bekannten Übernahme. Eine zum Widerruf parallele Übernahme kann gewinnen. Verschiedene Identitäten können parallel verschiedene Plätze übernehmen. Bei konkurrierenden Übernahmen desselben Platzes oder mehrerer Plätze durch dieselbe Identität über wiederverwendbare Links entscheidet die aufsteigende Reihenfolge `(lamportClock, operationId)`. Unterlegene Vorgänge bleiben im Verlauf und lassen den anderen Platz frei.

Beim Ausstellen wiederverwendbarer Berechtigungen und für deren kausale Nachfolger gilt die wirksame Mitgliedschaft einschließlich früherer Verbräuche und Widerrufe in eindeutiger Reihenfolge. Ohne solche Ausstellung gelten die bisherigen v2-Regeln. Ein wiederverwendbarer Link darf keinen Platz binden, dessen Zurücksetzen in der Auswertung nach seiner Ausstellung liegt.

`displayExpiresAt` ist optional und unverbindlich. Der signierte Verlauf entscheidet. Wer den vollständigen Link hat, kann ihn weitergeben oder mit einer neuen Identität einen freien Platz beanspruchen. Der Widerruf verhindert weitere Übernahmen, sobald er kausal bekannt ist. Für bereits erhaltene Daten und Schlüssel gelten die Grenzen der Gruppenschlüsselrotation.

## Berechtigungen

| Nutzdaten | Akteur und kausale Bedingung |
|---|---|
| `GroupCreated` | Stammschlüssel des Erstellers, einziger Ursprung |
| `ParticipantSlotCreated` | Vom Ersteller autorisierter Schlüssel, eindeutige Teilnehmer-ID |
| `ParticipantSlotRenamed` | Erstellerrecht, aktiver Platz |
| `ParticipantSlotDisabled` | Erstellerrecht, kein eigener Erstellerplatz |
| `ClaimCapabilityIssued` | Erstellerrecht, Zielplatz oder mindestens ein zulässiger Platz frei |
| `ClaimCapabilityRevoked` | Erstellerrecht und aktive Einladung, bei wiederverwendbaren Links auch nach Übernahmen |
| `ParticipantSlotClaimed` | Stammschlüssel des Empfängers und gültiges Einmalgeheimnis oder Signaturnachweis |
| `ParticipantSlotRestored` | Gruppenleitung öffnet einen deaktivierten Platz ohne bisherige Identität |
| `ParticipantSlotReset` | Erstellerrecht, belegter fremder Platz |
| `ExpenseCreated` | Autorisiertes Gerät eines aktiven Teilnehmers |
| `ExpenseCorrected` | Aktives Teilnehmergerät gemäß Bearbeitungsregel |
| `ExpenseVoided` | Aktives Teilnehmergerät gemäß Bearbeitungsregel |
| `SettlementVoided` | Aktives Gerät der ursprünglich zahlenden Identität storniert einen eigenen Eintrag |
| `SettlementCreated` | Autorisiertes Gerät der zahlenden Person |
| `DeviceAuthorized` | Zugehöriger Stammschlüssel |
| `DeviceRevoked` | Stammschlüssel oder anderes bereits autorisiertes Gerät des Besitzers |

Die Standardregel ist vorläufig. Jede Gruppe legt ihre eigene Regel signiert in `GroupCreated` fest. Lokale Einstellungen ändern sie nicht.

## Ausgaben auswerten

- `ExpenseCreated` vergibt eine stabile, gruppenweit eindeutige UUID. Korrekturen und Aufhebungen beziehen sich direkt darauf.
- Die Korrektur mit dem größten Paar `(lamportClock, operationId)` gilt unabhängig von Parallelität.
- Jede akzeptierte Aufhebung ist endgültig. Zeigen Metadaten eine von mehreren Aufhebungen, zählt das kleinste Paar. Korrekturen nach kausal bekannter Aufhebung sind ungültig.
- Zahler und Beteiligte MÜSSEN im kausalen Zustand existieren und aktiv sein. Die Anteile MÜSSEN exakt darstellbare, nicht negative Ganzzahlen sein und den positiven Betrag ergeben.
- Die Währung MUSS ein ISO-artiger Code aus drei Großbuchstaben sein. Salden werden pro Währung angezeigt.

- Das optionale Feld `expenseDate` ist ein gültiges Kalenderdatum im Format `YYYY-MM-DD`. Das Datum hat keine Wirkung auf Berechtigungen oder Reihenfolge der Vorgänge.
- `importedPayment: true` kennzeichnet einen importierten Ausgleich im Ausgabenmodell. Genau eine andere Person erhält den gesamten Anteil. Der Eintrag zählt nur für Salden und lässt sich aufheben, aber nicht korrigieren. Er ist keine vom Zahler signierte native Zahlung.
- `SettlementVoided.paymentOperationId` verweist auf einen kausal bekannten Zahlungsvorgang. Zahlender Platz und ursprüngliche Identität müssen übereinstimmen. Ein bekanntes Storno schließt weitere aus. Gleichzeitige Stornos wirken zusammen einmal.

Zahlungen werden nach aufsteigendem `(lamportClock, operationId)` anhand des offenen Saldos an dieser Stelle und des kausalen Verlaufs bewertet. Eine Zahlung, die einen der beiden offenen Salden überschreitet, bleibt ohne finanzielle Wirkung im Verlauf. Das gilt auch für Altgruppen; `createdAt` beeinflusst die Grenze niemals. Ein späterer Widerspruch oder ein Storno macht eine angerechnete Zahlung rückgängig. Zuvor nicht angerechnete Zahlungen bleiben ohne Wirkung. Bestehende signierte Verläufe bleiben lesbar. Aktualisiert alle Geräte für dieselben Projektionsregeln.

- `ParticipantSlotRestored` beginnt eine neue Platzepoche. Früher ausgestellte Links können den Platz nicht übernehmen. Der Gruppenverlauf bleibt erhalten.
- Die zusätzlichen Felder und Vorgänge erfordern aktualisierte Clients. Das Protokoll liest bestehende gültige v2-Vorgänge weiterhin.

## Geräte

Stammschlüssel identifizieren Personen, Geräteschlüssel signieren gewöhnliche Vorgänge. Freigaben gelten jeweils für eine Stammidentität. Ein Widerruf wirkt kausal für die Zukunft. Früher gültige Vorgänge bleiben gültig. Ein widerrufener Geräteschlüssel DARF NICHT erneut zugelassen werden. Eine neue Anmeldung verwendet einen neuen Schlüssel.

## Relay-Zulassung

Ein Gruppenzugang erlaubt die Nutzung eines bestehenden Bereichs. Er belegt keine Herkunft eines neuen Bereichs aus Fair Money. Bei `ADMISSION_REQUIRED` berechnet der Client den geforderten SHA-256-Arbeitsnachweis mit führenden Nullbits über versionierte Domäne, Gruppen-UUID, Zugangsberechtigung und hexadezimale Nonce. Dann wiederholt er die Nachricht mit der Nonce. Nur unbekannte Bereiche brauchen den Nachweis. Er begrenzt Ressourcennutzung und verleiht keine Identitäts- oder Gruppenrechte.

## Relay-Verschlüsselung

Fehlt `relayCipherVersion`, gelten die bisherige HKDF-SHA-256-Ableitung mit Gruppen-UUID in UTF-8 als Salt und `splitledger-relay-encryption` als Info sowie AES-256-GCM mit 12 zufälligen Nonce-Bytes, verschlüsselten Daten, 16-Byte-Tag und leerer AAD.

Neue Bereiche setzen `relayCipherVersion: 1`. HKDF-SHA-256 verwendet dasselbe Salt, ein 32-Byte-Gruppengeheimnis und die UTF-8-Info `fair-money:relay-cipher:1:aes-256-gcm` für einen 32-Byte-Schlüssel. Die Nachricht enthält Versionsbyte `0x01`, frische 12-Byte-Nonce, AES-256-GCM-Geheimtext und 16-Byte-Tag. Die AAD ist `fair-money:relay-cipher:1:<groupId>:<operationId>` in UTF-8.

Der gespeicherte Zugang bestimmt die Version. Clients MÜSSEN unbekannte oder widersprüchliche Versionen ablehnen und DÜRFEN bei fehlgeschlagener Authentifizierung KEIN anderes Verfahren versuchen. Bestehende Bereiche behalten ihr Format. Das Relay behandelt alles als undurchsichtige Bytes.

## Verschlüsselte Einladung

Einmal-Links verwenden `https://<join-domain>/invite/1.<ciphertext>#key=<decryption-key>`, wiederverwendbare Links `https://<join-domain>/invite/2.<ciphertext>#key=<decryption-key>`.

- `<ciphertext>` kodiert 12 Nonce-Bytes, AES-256-GCM-Geheimtext und Tag als Base64url ohne Füllzeichen.
- `<decryption-key>` ist ein unabhängiger zufälliger AES-Schlüssel von 32 Byte in 43 Base64url-Zeichen ohne Füllzeichen.
- `1.` verwendet die UTF-8-AAD `fair-money:invite:1:aes-256-gcm:cbor`, `2.` die AAD `fair-money:invite:2:aes-256-gcm:cbor`. Format und Geltungsbereich werden gemeinsam geprüft.
- Entschlüsselt ergibt sich ein deterministisches CBOR-Array fester Länge nach RFC 8949. UUIDs, Hashes und Geheimnisse sind Bytefolgen. Der logische Inhalt MUSS `invite.schema.json` entsprechen.
- Der Server erhält den verschlüsselten Pfad. Das Fragment bleibt im Browser. Clients MÜSSEN es bei Kaltstart, Warmstart, Einfügen und Plattformübergabe bewahren.
- Fehlendes Fragment, ungültige Authentifizierung, unbekannte Felder, unsichere Beitritts-URLs und Relay-URLs außerhalb HTTPS/WSS MÜSSEN zur Ablehnung führen.

Beide Formate haben genau diese Positionen.

| Index | Feld | CBOR-Typ |
|---:|---|---|
| 0 | Protokollversion | Ganzzahl `2` |
| 1 | Geltungsbereich | `0` persönlich, `1` offen und einmalig (Format 1), `2` offen und wiederverwendbar (Format 2) |
| 2 | Gruppen-UUID | 16 Byte |
| 3 | Relay-URL | UTF-8-Text |
| 4 | Relay-Berechtigung | 32 Byte |
| 5 | Gruppengeheimnis | 32 Byte |
| 6 | Berechtigungs-UUID | 16 Byte |
| 7 | Einmalgeheimnis oder Signatur-Seed | 32 Byte |
| 8 | ID der Ausstellung | 32 Byte |
| 9 | Teilnehmer-UUID | 16 Byte oder null |
| 10 | Ablaufhinweis | Positive sichere Ganzzahl oder null |
| 11 | Relay-Verschlüsselung | Ganzzahl `1` oder null |

UUIDs und Hashes stehen in Netzwerk-Bytefolge. CBOR verwendet die kürzesten Zahlen- und Längenkodierungen, Base64url die kanonische Darstellung ohne Füllzeichen. Ältere URLs ohne Präfix bleiben mit `fair-money:v2:invite` als AAD und kanonischem JSON lesbar. Sie enthalten keine Relay-Verschlüsselungsversion und erlauben nur die bisherigen Einmal-Berechtigungen. Unbekannte numerische Präfixe verlangen ein Update ohne Entschlüsselungsversuch im alten Format. Die maximale Tokenlänge beträgt 16.384 Zeichen.

Persönliche Pakete enthalten die Teilnehmer-ID, offene lassen sie weg. Nach dem Abgleich MUSS die App Geltungsbereich, optionales Ziel, ID und SHA-256-Prüfwert mit der angegebenen Ausstellung vergleichen. Bei Format 2 prüft sie zusätzlich den abgeleiteten Schlüssel gegen `proofPublicKey`. Bei offenen Links wählt der Empfänger einen freien Platz und signiert die Auswahl. Entfernt ein Messenger das Fragment, ist der Link unbrauchbar. Die Seite muss das manuelle Einfügen des vollständigen Links oder Codes ermöglichen.

## Versionierung

- Signierte Objekte verwenden `protocolVersion: 2`. Signaturverfahren, Relay-Verschlüsselung, Verzeichniseinträge und Einladungen haben unabhängig authentifizierte Formate.
- Frühere v2-Vorgänge, Einmal-Links, ältere Relay-Zugänge, unterstützte Identitätssicherungen und v2-URLs ohne Präfix bleiben lesbar. Ältere Clients benötigen für wiederverwendbare Links ein Update. Änderungen bestehender Schlüsselverfahren erfordern eine authentifizierte Migration.
- Clients lehnen v1-Verläufe ohne Migration ab. Überholte Vorabformate werden entfernt. Unbekannte Hauptversionen MÜSSEN die Verarbeitung mit einem Aktualisierungshinweis stoppen.

## Dateien

- [JSON-Schema für Vorgänge](../../../../../../../docs/protocol/v2/operation.schema.json)
- [JSON-Schema für entschlüsselte Einladungen](../../../../../../../docs/protocol/v2/invite.schema.json)
- [Testvektoren für Kanonisierung und Signaturen](../../../../../../../docs/protocol/v2/test-vectors.json)
- [Testvektoren für kompakte Einladungen, Relay und ML-DSA](../../../../../../../docs/protocol/v2/crypto-agility-vectors.json)
- [Testvektoren für Projektion und Konflikte](../../../../../../../docs/protocol/v2/projection-vectors.json)


## Schlüsselepochen und Bestätigungen

Neue Links im Format 3 enthalten einen gebundenen Signaturnachweis. Der Gruppenersteller bestätigt die konkrete Platzanfrage über `ParticipantSlotClaimConfirmed`, bevor die neue Identität Schreibrechte erhält. Die Geräteautorisierung enthält einen Besitznachweis und den öffentlichen ML-KEM-768-Schlüssel des Geräts.

Nach einem Ausschluss gelten die entzogenen Schreibrechte sofort. Sobald jede verbleibende Identität mindestens einen aktiven ML-KEM-768-Schlüssel hat, erstellt das koordinierende Erstellergerät neue Gruppenschlüssel und eine neue Relay-Berechtigung. `GroupKeyDistribution` enthält einzeln verschlüsselte Schlüsselumschläge für die berechtigten Geräte. `GroupKeyRotated` bindet die neue Epoche, den Namespace und den Vorgänger an den signierten kausalen Verlauf. Beim Widerruf des bisherigen Koordinators übernimmt ein weiteres autorisiertes Erstellergerät. Neue Einladungen im Format 4 authentifizieren diese Epoche und den Relay-Namespace. Der Wechsel widerruft frühere aktive Einladungen.

Die exakten Byteformate, KDF-Kontexte und Regeln für den Wechsel beschreibt die englische [Protokollspezifikation](https://tobael.github.io/fair-money/protocol/v2/).
