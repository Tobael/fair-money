# Fair Money – Entwurf für Protokoll v3

Dieser normative Entwurf dient der Implementierung und den Interoperabilitätstests. Die Schlüsselwörter MUSS, DARF NICHT, ERFORDERLICH, SOLLTE, SOLLTE NICHT und DARF entsprechen den englischen Begriffen MUST, MUST NOT, REQUIRED, SHOULD, SHOULD NOT und MAY.

## Kodierungen und Kennungen

- JSON-Objekte MÜSSEN nach dem JSON Canonicalization Scheme aus RFC 8785 in UTF-8 serialisiert werden.
- Ganze Zahlen MÜSSEN im sicheren Ganzzahlbereich von JavaScript liegen. Geldbeträge als Gleitkommazahlen sind unzulässig.
- Vorgangs-IDs und kryptografische Bindungswerte (Commitments) MÜSSEN hexadezimal in Kleinbuchstaben vorliegen. Öffentliche ML-DSA-65-Schlüssel (1.952 Byte) und Signaturen (3.309 Byte) tragen das Präfix `ml-dsa-65:` vor der kanonischen Base64url-Kodierung ohne Füllzeichen.
- IDs für Gruppen, Teilnehmer, Berechtigungen, Ausgaben und Geräte MÜSSEN UUID-Zeichenketten in Kleinbuchstaben sein.
- Listen direkter Vorgänger MÜSSEN lexikografisch sortiert und frei von Duplikaten sein. Sie dürfen nur die aktuell bekannten Spitzen des Graphen enthalten.
- Clients MÜSSEN signierte v3-Objekte mit unbekannten Feldern ablehnen.

## Signierter Vorgang

Ein unsignierter Vorgang enthält genau diese Felder.

```ts
interface UnsignedOperation {
  protocolVersion: 3;
  signatureSuite: 'ml-dsa-65';
  groupId: string;
  parents: string[];
  lamportClock: number;
  createdAt: number;
  actorPublicKey: string;
  payload: OperationPayload;
}
```

Die Vorgangs-ID ist der SHA-256-Hash der Bytes nach RFC 8785 in hexadezimaler Kleinschreibung. Zur Übertragung kommen genau `operationId` und `signature` hinzu.

Für `signatureSuite: "ml-dsa-65"` MÜSSEN Schlüssel und Signatur die ML-DSA-65-Kodierungen verwenden. Die signierte Nachricht beginnt mit dem UTF-8-Präfix `fair-money:v3:operation:ml-dsa-65:`. Darauf folgen die vollständigen Bytes des unsignierten Vorgangs nach RFC 8785. Verwendet wird reines ML-DSA-65 (FIPS 204) mit leerem FIPS-Kontext. Die Prüfung MUSS Abweichungen bei Schlüssel, Verfahren oder Signatur zurückweisen. Größe und Bedeutung von Vorgangs-IDs und Vorgängerreferenzen bleiben gleich.

Alle Stamm- und Geräteschlüssel für Signaturen verwenden ML-DSA-65. Der Übergang auf v3 begann mit neuen Identitäten und Gruppen.

`GroupCreated` MUSS ohne Vorgänger und mit Zählerstand null beginnen. Jeder andere Vorgang MUSS mindestens einen Vorgänger haben. Sein Zähler MUSS um eins höher als der größte Vorgängerzähler sein. `createdAt` ist ein Hinweis und DARF NICHT über Berechtigungen entscheiden. `GroupCreated.expenseEditPolicy` legt die Bearbeitungsrechte für die Lebensdauer der Gruppe fest. Fehlt das Feld, gilt `collaborative`.

## Vorgangsgraph und Wiedergabe

```mermaid
flowchart LR
    Root[GroupCreated] --> A[Paralleler Vorgang A]
    Root --> B[Paralleler Vorgang B]
    A --> Merge[Späterer Vorgang]
    B --> Merge
```

Clients prüfen Vorgänger vor Nachfolgern. Unter gleichzeitig verfügbaren Vorgängen sortieren sie deterministisch aufsteigend nach `(lamportClock, operationId)` mit ASCII-Vergleich. Die Kausalität ergibt sich aus dem Graphen.

Bei mehr als 32 Spitzen führen signierte `HistoryMerged`-Vorgänge jeweils bis zu 32 Vorgänger zusammen. Der fachliche Zustand bleibt gleich. Zwei Vorgänge sind parallel, wenn keiner vom anderen abstammt. Clients MÜSSEN gültige parallele Vorgänge behalten.

Die Projektion erhält nur Vorgänge, deren Schema, Hash, Signatur, Kausalität und Berechtigung bereits geprüft wurden. Konfliktregeln DÜRFEN ungültige Vorgänge NICHT nachträglich zulassen.

## Teilnehmerplätze

`GroupCreated` erzeugt den Platz der Gruppenleitung und bindet ihn an den signierenden Stammschlüssel. Ausgaben verweisen ausschließlich auf Teilnehmer-IDs.

Für die Verwaltung gelten folgende Regeln.

- Nur der Stammschlüssel der Gruppenleitung und ihre autorisierten Geräte dürfen Plätze anlegen, umbenennen, deaktivieren oder zurücksetzen.
- Nur die Gruppenleitung darf Beitrittsberechtigungen ausstellen oder widerrufen.
- Die Übernahme eines Platzes erfordert den Nachweis einer aktiven Berechtigung und die Signatur der beitretenden Stammidentität. `targeted` legt einen Platz fest. Mit `any-unclaimed-slot-reusable` können unterschiedliche Identitäten bis zum Widerruf jeweils einen freien Platz wählen.
- Ein Reset löst die bisherige Schlüsselbindung für die Zukunft. Frühere Ausgaben bleiben erhalten.
- Ein Reset macht frühere Berechtigungen für diesen Platz ungültig. Eine Ersatzeinladung MUSS eine danach ausgestellte Berechtigung verwenden.

## Einladungen und ihre Gültigkeit

```mermaid
stateDiagram-v2
    [*] --> Aktiv: ClaimCapabilityIssued
    Aktiv --> Widerrufen: ClaimCapabilityRevoked
    Aktiv --> Verbraucht: Einmaliger Beitritt
    Aktiv --> Aktiv: Wiederverwendbarer Link
    Widerrufen --> [*]
    Verbraucht --> [*]
```

Für jede persönliche oder offene Einladung entsteht aus einem zufälligen Seed von 32 Byte ein eigenes ML-DSA-65-Schlüsselpaar. Nur die verschlüsselte Einladung enthält den Seed in `claimSecret`. Der signierte Ausstellungsvorgang enthält den Geltungsbereich, `secretCommitment` mit dem Wert `SHA-256(seedBytes)` und den ausdrücklich gekennzeichneten öffentlichen ML-DSA-65-Schlüssel in `proofPublicKey`. Der Seed bleibt außerhalb des Vorgangsverlaufs.

`ParticipantSlotClaimed` enthält `issueOperationId` und `claimProof`. Das Feld `claimSecret` fehlt. `claimProof` ist die mit dem üblichen Präfix kodierte ML-DSA-65-Signatur über das kanonische JSON-Objekt nach RFC 8785 mit genau diesen Feldern.

| Feld | Wert |
|---|---|
| `domain` | `fair-money:v3:reusable-claim:ml-dsa-65:1` |
| `groupId` | Gruppen-UUID |
| `issueOperationId` | ID des konkreten signierten Ausstellungsvorgangs |
| `capabilityId` | UUID der Berechtigung |
| `participantId` | UUID des gewählten Platzes |
| `claimantRootPublicKey` | Öffentlicher Stammschlüssel der beitretenden Person |

Die signierte Ausstellung berechtigt zur Übernahme eines zulässigen Platzes. Die beitretende Person signiert mit ihrem Stammschlüssel den vollständigen Beitrittsvorgang. Ein gültiger Beitritt weist den Platz sofort zu und verbraucht eine persönliche Einladung. Das Mitglied kann ein Gerät mit eigenem Besitznachweis autorisieren. Prüfer ermitteln die kausal zugehörige Ausstellung und prüfen den Nachweis mit deren signiertem öffentlichen Schlüssel. Schon vor der Platzauswahl prüft der Client die Bindung an den Seed und den daraus abgeleiteten öffentlichen Schlüssel. Der Nachweis gilt nur für diese Gruppe, Ausstellung, Platzwahl und Stammidentität. Für ML-DSA-65 gilt [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final).

Eine wiederverwendbare Berechtigung bleibt in einer vollen Gruppe aktiv. Der Beitritt setzt einen zulässigen freien Platz voraus. Später angelegte Plätze sind zulässig. Für seit der Ausstellung zurückgesetzte Plätze braucht es auch bei offenen Links eine neue Berechtigung. Die Gruppenleitung kann den Link jederzeit widerrufen, auch bei voller Gruppe. Eine Stammidentität mit aktivem Platz darf keinen weiteren Platz über einen offenen Link belegen. Eine im kausalen Verlauf bereits verwendete Berechtigungs-ID ist ungültig.

Ein Beitritt MUSS von seiner Ausstellung abstammen und DARF NICHT von einem Widerruf der Berechtigung abstammen. Sobald die Verwendung einer Einmalberechtigung kausal bekannt ist, sind weitere Beitritte darüber ungültig. Bei parallelen Ansprüchen auf denselben Platz oder durch dieselbe Stammidentität entscheidet die aufsteigende Reihenfolge `(lamportClock, operationId)`. Unterlegene Ansprüche bleiben ohne Mitgliedschaft im signierten Verlauf. Eine vor einem Reset ausgestellte Einladung gilt für den zurückgesetzten Platz nicht mehr.

`displayExpiresAt` ist eine optionale Anzeigehilfe. Über die Berechtigung entscheidet der signierte Verlauf. Wer den vollständigen offenen Link besitzt, kann mit einer neuen Stammidentität einen freien zulässigen Platz beanspruchen. Auch Mitglieder können den Link weitergeben. Der Widerruf verhindert neue Beitritte, sobald er kausal bekannt ist. Für bereits erhaltene Gruppendaten und Schlüssel gelten die Grenzen des Schlüsselwechsels.

## Berechtigungen

| Nutzlast | Erforderliche Signatur und kausale Bedingungen |
|---|---|
| `GroupCreated` | Stammschlüssel der Gruppenleitung, einziger Ursprung des Graphen |
| `ParticipantSlotCreated` | Von der Gruppenleitung autorisierter Schlüssel, eindeutige Teilnehmer-ID |
| `ParticipantSlotRenamed` | Von der Gruppenleitung autorisierter Schlüssel, aktiver Platz vorhanden |
| `ParticipantSlotDisabled` | Von der Gruppenleitung autorisierter Schlüssel, eigener Platz der Gruppenleitung ausgeschlossen |
| `ClaimCapabilityIssued` | Von der Gruppenleitung autorisierter Schlüssel, Zielplatz oder mindestens ein zulässiger Platz frei |
| `ClaimCapabilityRevoked` | Von der Gruppenleitung autorisierter Schlüssel, kausal aktive Berechtigung, bei offenen Links auch nach Beitritten |
| `ParticipantSlotClaimed` | Stammschlüssel der beitretenden Person und passender Berechtigungsnachweis |
| `HistoryMerged` | Signierte Zusammenführung ohne fachliche Auswirkung |
| `ParticipantSlotRestored` | Gruppenleitung öffnet einen deaktivierten Platz ohne frühere Identitätsbindung erneut |
| `ParticipantSlotReset` | Von der Gruppenleitung autorisierter Schlüssel, belegter Platz eines anderen Mitglieds |
| `ExpenseCreated` | Autorisiertes Gerät eines aktiven Mitglieds mit belegtem Platz |
| `ExpenseCorrected` | Gerät eines aktiven Mitglieds mit Bearbeitungsrecht laut signierter Gruppenregel |
| `ExpenseVoided` | Gerät eines aktiven Mitglieds mit Bearbeitungsrecht laut signierter Gruppenregel |
| `SettlementVoided` | Aktives Gerät der ursprünglich zahlenden Person storniert deren Zahlung |
| `SettlementCreated` | Autorisiertes Gerät der zahlenden Person, Betrag unter Sicherheitsregel 1 durch den kausalen offenen Saldo begrenzt |
| `SettlementDisputed` | Autorisiertes Gerät des Empfängers mit Verweis auf die ursprüngliche Zahlung |
| `DeviceAuthorized` | Stammschlüssel des Eigentümers und unter Sicherheitsregel 1 Besitzsignatur des Geräts |
| `DeviceRevoked` | Stammschlüssel des Eigentümers oder eines seiner anderen bereits autorisierten Geräte |

Die produktweite Voreinstellung kann sich ändern. Die gewählte Regel ist für jede Gruppe in `GroupCreated` signiert. Lokale Einstellungen können sie nicht überschreiben.

## Projektion von Ausgaben und Zahlungen

- Ausgaben-IDs sind UUIDs der Anwendung. Parallele Erstellungen mit derselben UUID bleiben anhand der authentifizierten Erstellungs-ID unterscheidbar.
- Korrekturen und Löschungen verweisen auf die ID des ursprünglichen Erstellungsvorgangs.
- Bei parallelen oder aufeinanderfolgenden Korrekturen gilt das größte Paar `(lamportClock, operationId)`.
- Jede akzeptierte Löschung macht die Ausgabe dauerhaft unwirksam. Protokoll v3 kennt keine Rücknahme der Löschung.
- Zeigen Metadaten unter mehreren akzeptierten Löschungen einen Vertreter an, gilt das kleinste Paar `(lamportClock, operationId)`. Der Löschstatus bleibt bestehen.
- Korrekturen nach einer kausal bekannten Löschung sind ungültig.
- Die zahlende Person und alle an der Aufteilung Beteiligten MÜSSEN im kausalen Zustand existieren und aktiv sein.
- Anteile MÜSSEN nichtnegative sichere Ganzzahlen sein und in Summe dem positiven Gesamtbetrag entsprechen.
- Die Währung MUSS ein dreistelliger Code in Großbuchstaben nach ISO-Muster sein. Die Salden werden je Währung ausgewiesen.
- Das optionale `expenseDate` ist ein gültiges Kalenderdatum im Format `YYYY-MM-DD`. Es bestimmt weder Berechtigung noch Reihenfolge.
- `importedPayment: true` bezeichnet eine frühere Überweisung als Ausgabe, deren einziger Anteil vollständig einer anderen Person zugeordnet ist. Sie beeinflusst nur die Salden und lässt sich löschen, aber nicht korrigieren. Sie belegt keine in der App signierte Zahlung des Zahlers.
- `SettlementVoided.paymentOperationId` verweist auf eine kausal vorausgehende Zahlung. Platz und ursprüngliche Identität des Zahlers müssen übereinstimmen. Ein bekanntes Storno verhindert ein weiteres. Parallele Stornos wirken nur einmal.
- `ParticipantSlotRestored` beginnt eine neue Platzepoche. Alte Einladungen gelten für diesen Platz nicht mehr. Der Verlauf bleibt erhalten.

Unter Sicherheitsregel 1 beträgt die Grenze für neue Ausgaben und Zahlungen je Vorgang 1.000.000.000 kleinste Währungseinheiten. Anteile werden ganzzahlig summiert. Ein Widerspruch hebt die Wirkung einer Zahlung auf die Salden auf. Der signierte Eintrag bleibt erhalten.

Die Auswertung erfolgt aufsteigend nach `(lamportClock, operationId)`. Sie berücksichtigt die zu diesem Zeitpunkt offenen Salden und die kausale Vergangenheit der Zahlung. Eine bereits kausal überhöhte Zahlung scheitert an der Berechtigungsprüfung. Übersteigt eine gültige parallele Zahlung bei deterministischer Wiedergabe einen der offenen Salden, bleibt sie ohne finanzielle Wirkung im Verlauf. Das gilt in allen Gruppen unabhängig von `createdAt`. Ein späterer Widerspruch oder ein Storno kehrt die angerechnete Zahlung um. Zuvor unberücksichtigte Zahlungen werden dadurch nicht aktiviert.

## Geräteregeln

Stammschlüssel kennzeichnen Personen. Geräteschlüssel signieren alltägliche Vorgänge. Alle Gruppen verwenden `GroupCreated.securityVersion: 1`. Widerruf und Mitgliederausschluss setzen signierte kausale Grenzen. Finanzvorgänge der betroffenen Schlüssel außerhalb dieser Grenzen ändern keine Salden.

`DeviceAuthorized` erfordert die Stammsignatur und einen signierten Besitznachweis des Geräts über kanonisches JSON mit der Domäne `fair-money:v3:device-authorization:1` und den Feldern `groupId`, `ownerRootPublicKey`, `devicePublicKey`, `deviceName` und `keyAgreementPublicKey` mit ML-KEM-768-Kennzeichnung. Ein zuvor verwendeter Geräteschlüssel darf nicht erneut autorisiert werden. Die Aufnahme verwendet einen frischen Signatur-Seed und einen unabhängigen Seed für den Schlüsselaustausch.

## Zulassung neuer Relay-Bereiche

Die Relay-Berechtigung regelt den Zugriff auf einen vorhandenen undurchsichtigen Bereich. Sie belegt keine Herkunft eines neuen Bereichs aus Fair Money. Bei `ADMISSION_REQUIRED` berechnet der Client den angeforderten SHA-256-Arbeitsnachweis mit führenden Nullbits über die versionierte Zulassungsdomäne, Gruppen-UUID, Gruppenberechtigung und hexadezimale Nonce. Er wiederholt die abgelehnte Nachricht mit dieser Nonce. Das Relay verlangt diesen Nachweis nur für unbekannte Bereiche. Er begrenzt die missbräuchliche Speicherbelegung und hat keine Bedeutung für die Gruppenhistorie, Identität oder Gültigkeit der Inhalte.

## Verschlüsselung der Relay-Nachrichten

Für den anfänglichen Gruppenzugang gilt `relayCipherVersion: 1`. HKDF-SHA-256 leitet aus dem 32 Byte langen Gruppengeheimnis mit der UTF-8-kodierten Gruppen-UUID als Salt und der UTF-8-Information `fair-money:v3:relay-cipher:1:aes-256-gcm` einen Schlüssel von 32 Byte ab. Die Nachricht besteht aus Versionsbyte `0x01`, einer frischen Nonce von 12 Byte, dem AES-256-GCM-Chiffretext und dem Authentifizierungstag von 16 Byte. Die zusätzlich authentifizierten Daten (AAD) sind die UTF-8-Zeichenkette `fair-money:v3:relay-cipher:1:<groupId>:<operationId>`.

Der gespeicherte Gruppenzugang bestimmt die Version. Clients MÜSSEN unbekannte oder widersprüchliche Versionen ablehnen. Bei fehlgeschlagener Authentifizierung DÜRFEN sie NICHT ein anderes Verfahren ausprobieren. Archivierte Epochen behalten ihre signierte Version und ihren Bereich. Das Relay behandelt die Nachrichten als undurchsichtige Bytes.

## Gruppenschlüsselepochen und Schlüsselwechsel

`GroupCreated.rotationCoordinatorDevicePublicKey` bestimmt das koordinierende Gerät der Gruppenleitung. Fehlt die Angabe, übernimmt das erste bei kausaler Wiedergabe nachgewiesene Gerät der Gruppenleitung. Bei dessen Widerruf übernimmt ihr frühestes im kausalen Zustand des Widerrufs autorisiertes eigenes Gerät oder eine spätere geeignete Registrierung. Jeder Ausschluss und jeder Reset eines belegten Platzes ändert sofort die finanziellen Berechtigungen. Der Koordinator beginnt den Wechsel, sobald jede verbleibende Stammidentität mit belegtem Platz mindestens einen veröffentlichten, aktiven ML-KEM-768-Geräteschlüssel besitzt.

Der Koordinator wählt zufällige UUIDs für neuen Relay-Bereich und Wechsel sowie unabhängig voneinander je 32 Zufallsbytes für Gruppengeheimnis und Relay-Berechtigung. `materialCommitment` ist SHA-256 über diese 64 Byte in genau dieser Reihenfolge. `GroupKeyDistribution` enthält `rotationId`, eine positive `epoch`, `relayNamespaceId`, `materialCommitment`, ab der zweiten Epoche die ID des vorherigen `GroupKeyRotated` als `previousRotationId` sowie bis zu 16 Schlüsselpakete für Empfänger. Das koordinierende Gerät bestätigt mit `GroupKeyRotated` dieselben Angaben und verweist über die kausalen Vorgänger auf alle Verteilungen. Der Empfänger prüft, dass jedes berechtigte aktive Gerät genau ein Paket erhält und jede belegte Stammidentität mindestens ein Gerät hat.

Jedes Paket enthält `recipientId` als SHA-256 über den UTF-8-kodierten öffentlichen Signaturschlüssel des Geräts, den 1.088 Byte langen ML-KEM-768-Chiffretext `kemCiphertext` und den 92 Byte langen AES-GCM-Rahmen `encryptedMaterial` aus zufälliger Nonce (12 Byte), verschlüsseltem Material (64 Byte) und Tag (16 Byte). Die Chiffretextfelder verwenden kanonisches Base64url ohne Füllzeichen. Der öffentliche KEM-Schlüssel umfasst 1.184 Byte. Das Gerät speichert einen unabhängigen Seed von 64 Byte ([FIPS 203](https://csrc.nist.gov/pubs/fips/203/final)).

Die AAD des Pakets sind kanonisches JSON nach RFC 8785 mit `domain: fair-money:v3:group-key-wrap:ml-kem-768:1`, `groupId`, `recipientId`, `rotationId`, `epoch`, `previousRotationId` (null in Epoche 1), `relayNamespaceId` und `materialCommitment`. HKDF-SHA-256 erhält das gemeinsame ML-KEM-Geheimnis von 32 Byte, die kanonischen AAD-Bytes als Salt und die UTF-8-Information `fair-money:v3:group-key-wrap:1`. Das Ergebnis ist ein AES-Schlüssel von 32 Byte. Nach dem Entschlüsseln vergleicht der Empfänger den SHA-256-Bindungswert mit den signierten Angaben. [RFC 5869](https://www.rfc-editor.org/rfc/rfc5869)

Der Zugang einer neuen Epoche legt Relay-Verschlüsselungsversion 2 fest. HKDF-SHA-256 leitet den AES-Schlüssel aus dem neuen Gruppengeheimnis, dem UTF-8-Salt `<groupId>:<epoch>:<relayNamespaceId>:<rotationOperationId>` und der UTF-8-Information `fair-money:v3:relay-cipher:2:aes-256-gcm` ab. Das Präfix ist Byte 2. Die AAD sind `fair-money:v3:relay-cipher:2:<groupId>:<epoch>:<relayNamespaceId>:<rotationOperationId>:<operationId>`. Der neue Bereich nutzt die unabhängig erzeugte Relay-Berechtigung. Logische Gruppen-UUID und signierte Vorgangs-IDs bleiben gleich.

Der signierte Wechsel widerruft zuvor ausgestellte aktive Berechtigungen. Der lokale Speicher archiviert alte Zugänge ausschließlich für die erneute Veröffentlichung des Übergangs und der vorherigen kausalen Spitzen. Nachfolger werden über den neuen Zugang veröffentlicht. Parallele Wechsel außerhalb der signierten Widerrufsgrenze des Koordinators bleiben unwirksam. Ihre verschlüsselten Nachfolger werden nie mit dem vorherigen Schlüssel erneut veröffentlicht. Der Speicher prüft die lokalen Spitzen und schreibt vorbereitete Vorgänge und Zugang gemeinsam. Bei widersprüchlichen Offline-Angaben zu Mitgliedern oder Geräteschlüsseln wartet der Wechsel auf eine konsistente authentifizierte Empfängermenge.

## Verschlüsseltes Einladungspaket

Die kanonische URL lautet in der Anfangsepoche `https://<join-domain>/invite/9.<ciphertext>#key=<decryption-key>` und nach einem Schlüsselwechsel `https://<join-domain>/invite/10.<ciphertext>#key=<decryption-key>`.

- `<ciphertext>` kodiert eine Nonce von 12 Byte, den AES-256-GCM-Chiffretext und seinen Authentifizierungstag als kanonisches Base64url ohne Füllzeichen.
- `<decryption-key>` ist ein unabhängiger zufälliger AES-Schlüssel von 32 Byte in 43 Base64url-Zeichen ohne Füllzeichen.
- Format 9 authentifiziert die UTF-8-AAD `fair-money:invite:9:aes-256-gcm:cbor` und legt Relay-Verschlüsselungsversion 1 fest. Format 10 verwendet `fair-money:invite:10:aes-256-gcm:cbor`, legt Version 2 fest und ergänzt die UUID des Relay-Bereichs, die positive Schlüsselepoche und den Hash des Wechselvorgangs.
- Die entschlüsselten Bytes bilden ein deterministisch kodiertes CBOR-Array fester Länge nach RFC 8949. UUIDs, Hashes und Geheimnisse sind Bytefolgen. Die dekodierte logische Nutzlast MUSS `invite.schema.json` entsprechen.
- Der Webserver erhält den Pfad mit dem Chiffretext. Browser senden den Schlüssel im Fragment bei HTTP-Anfragen nicht mit.
- Clients MÜSSEN das Fragment bei Kaltstart, Warmstart, Kopieren und Einfügen sowie bei der Linkübergabe durch die Plattform erhalten.
- Bei fehlendem Fragment, fehlgeschlagener Authentifizierung, unbekannten Feldern, unsicherer Beitritts-URL oder einer Relay-URL ohne HTTPS/WSS MUSS der Client den Beitritt ablehnen.

Für Format 9 gilt folgende Reihenfolge. Format 10 ergänzt drei Felder.

| Index | Feld | CBOR-Typ |
|---:|---|---|
| 0 | Protokollversion | Ganzzahl `3` |
| 1 | Geltungsbereich | `0` persönlich, `1` offen und wiederverwendbar |
| 2 | Gruppen-UUID | 16 Byte |
| 3 | Relay-URL | UTF-8-Text |
| 4 | Relay-Berechtigung | 32 Byte |
| 5 | Gruppengeheimnis | 32 Byte |
| 6 | UUID der Beitrittsberechtigung | 16 Byte |
| 7 | Signatur-Seed der Berechtigung | 32 Byte |
| 8 | ID des Ausstellungsvorgangs | 32 Byte |
| 9 | Teilnehmer-UUID | 16 Byte oder null |
| 10 | Unverbindlicher Ablaufzeitpunkt | Positive sichere Ganzzahl oder null |
| 11 | Relay-Verschlüsselungsversion | Ganzzahl `1` (Format 9) oder `2` (Format 10) |

Format 10 ergänzt Position 12 (UUID des Relay-Bereichs, 16 Byte), 13 (Epoche als positive sichere Ganzzahl) und 14 (ID des Wechselvorgangs, 32 Byte).

UUIDs und Hashes verwenden Netzwerk-Byte-Reihenfolge. CBOR kodiert Ganzzahlen und Längen so kurz wie möglich. Base64url ist kanonisch und ohne Füllzeichen. Clients lehnen unbekannte numerische Präfixe und unversionierte Einladungen ab. Das kodierte Token ist auf 16.384 Zeichen begrenzt.

Das Paket enthält die Relay-Adresse und die undurchsichtige Relay-Berechtigung der Gruppe, das Gruppengeheimnis, Geltungsbereich und ID der Beitrittsberechtigung, das Beitrittsgeheimnis und die ID des Ausstellungsvorgangs. Die Teilnehmer-ID ist bei einer persönlichen Einladung gesetzt und bei einer offenen Einladung null. `displayExpiresAt` bleibt unverbindlich. Nach dem Abgleich und vor Veröffentlichung des Beitritts MUSS der Client Geltungsbereich, gegebenenfalls Zielplatz, ID und SHA-256-Bindungswert mit der referenzierten Ausstellung vergleichen. Er prüft auch den abgeleiteten öffentlichen ML-DSA-65-Schlüssel gegen `proofPublicKey`. Bei offenen Links zeigt er die aktuell verfügbaren Plätze an und signiert die Auswahl mit dem Beitritt.

Entfernt ein Messenger oder ein Kopiervorgang das Fragment, ist der Link unbrauchbar. Sein Inhalt bleibt geschützt. Die Einstiegsseite muss auch das Kopieren des vollständigen Links oder Codes ermöglichen.

## Versionierung

- Signierte v3-Objekte erfordern `protocolVersion: 3` und `signatureSuite: "ml-dsa-65"`.
- Der WebSocket-Pfad ist `/ws/v3`. Zustandsprüfung und Verwaltung liegen unter `/api/v3/`.
- Verzeichniseinträge nutzen Version 3. Passwortverschlüsselung und Momentaufnahme der Identitätsübertragung verwenden jeweils Version 4. Die App nutzt eine eigene IndexedDB-Datenbank.
- Clients lehnen nicht unterstützte Hauptversionen und Formate ab.
- Künftige authentifizierte Übergänge müssen akzeptierte v3-Verläufe, Teilnehmerplätze und unterstützte Geräteübertragungen erhalten.

## Dateien

- [JSON-Schema für Vorgänge](../../../../../../../docs/protocol/v3/operation.schema.json)
- [JSON-Schema für Einladungen](../../../../../../../docs/protocol/v3/invite.schema.json)
- [Testvektoren für Signaturen](../../../../../../../docs/protocol/v3/test-vectors.json)
- [Testvektoren für Einladungen, Relay und ML-DSA](../../../../../../../docs/protocol/v3/crypto-agility-vectors.json)
- [Testvektoren für Projektion](../../../../../../../docs/protocol/v3/projection-vectors.json)
