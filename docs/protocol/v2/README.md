# Fair Money protocol v2 draft

Status: normative draft for implementation and interoperability testing.

The keywords MUST, MUST NOT, REQUIRED, SHOULD, SHOULD NOT, and MAY are normative.

## Encodings and identifiers

- JSON objects MUST be serialized with RFC 8785 JSON Canonicalization Scheme and UTF-8.
- Integers MUST be within JavaScript's safe integer range. Floating-point amounts are forbidden.
- Legacy Ed25519 public keys and signatures, operation IDs, and commitments MUST be lowercase hexadecimal. ML-DSA-65 public keys and signatures use the literal prefix `ml-dsa-65:` followed by canonical unpadded base64url (1952 and 3309 bytes respectively).
- Group, participant, capability, expense, and device IDs MUST be lowercase UUID strings.
- Parent arrays MUST be sorted lexicographically, contain no duplicates, and contain only the current known frontier.
- Unknown fields MUST be rejected in protocol v2 signed objects.

## Signed operation

An unsigned operation contains exactly:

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

The operation ID is lowercase hexadecimal SHA-256 of the RFC 8785 bytes. A transmitted operation adds exactly `operationId` and `signature`.

- If `signatureSuite` is absent, the actor key and signature MUST use the historical Ed25519 encodings. The signed message is the UTF-8 string `fair-money:v2:operation:<operationId>`.
- With `signatureSuite: "ml-dsa-65"`, the actor key and signature MUST use the ML-DSA-65 encodings. The signed message is the UTF-8 prefix `fair-money:v2:operation:ml-dsa-65:` followed by the complete RFC 8785 bytes of the unsigned operation. Use pure ML-DSA-65 (FIPS 204), with the empty FIPS context. Signature verification MUST reject a key, suite, or signature mismatch. Operation IDs and parent references retain their existing sizes and interpretation.

New identities and newly enrolled devices use ML-DSA-65, including devices enrolled under an older Ed25519 root. Existing Ed25519 identities retain their root credentials and may upgrade a device by authorizing its new key and revoking the old one. Groups can contain a mixed operation history. The operation version and authorization model remain protocol v2. A client supporting only the historical encoding must upgrade before participating in a group containing ML-DSA records or key encodings.

`GroupCreated` MUST have no parents and clock zero. Every other operation MUST have at least one parent and its clock MUST equal one plus the maximum parent clock. `createdAt` is advisory and MUST NOT determine authorization. `GroupCreated.expenseEditPolicy` fixes edit authorization for the lifetime of the group; when omitted it is `collaborative`.

## Operation graph and replay

```mermaid
flowchart LR
    Root[GroupCreated] --> A[Concurrent operation A]
    Root --> B[Concurrent operation B]
    A --> Merge[Later operation with frontier parents]
    B --> Merge
```

Clients validate parents before children. A deterministic topological order uses `(lamportClock ascending, operationId ascending)` for simultaneously eligible operations. The graph, rather than this presentation order, determines causality.

Two operations are concurrent when neither is an ancestor of the other. Clients MUST retain valid concurrent operations.

Projection inputs are operations that have already passed schema, hash, signature, causal, and authorization validation. Projection conflict rules MUST NOT turn an invalid operation into an accepted one.

## Participant slots

`GroupCreated` creates and claims the creator slot for the root key that signed it. Expenses refer to participant IDs, never keys.

The initial creator-only administrative policy is:

- Only the creator root or its authorized devices may create, rename, disable, or reset slots.
- Only the creator may issue or revoke claim capabilities.
- A slot claim requires an active capability proof and a claimant root signature. A `targeted` capability fixes one slot. The historical `any-unclaimed-slot` capability permits one selected unclaimed slot and is consumed by a claim. A new `any-unclaimed-slot-reusable` capability permits multiple distinct identities to select available slots until the creator revokes it.
- A reset removes the old key binding prospectively; it never changes historical expenses.
- A reset invalidates all earlier claim capabilities for that slot; a replacement invite MUST use a capability issued after the reset.

Creator-only reset is provisional until the product owner explicitly confirms whether additional approval is required.

## Claim capability lifecycle

```mermaid
stateDiagram-v2
    [*] --> Active: ClaimCapabilityIssued
    Active --> Revoked: ClaimCapabilityRevoked
    Active --> Consumed: Single-use claim
    Active --> Active: Reusable claim
    Revoked --> [*]
    Consumed --> [*]
```

For a single-use invitation, the 32-byte random capability secret is encoded as unpadded base64url. The signed issue stores `SHA-256(secretBytes)` and the signed claim discloses the secret inside encrypted group history. Authorization compares the hashes in constant time. Historical single-use claims and issue operations retain their original format and meaning.

For a reusable invitation, generate a dedicated ML-DSA-65 key pair from a random 32-byte seed. The encrypted invitation carries the seed in `claimSecret`. The signed issue has scope `any-unclaimed-slot-reusable`, `secretCommitment` equal to `SHA-256(seedBytes)`, and `proofPublicKey` equal to the explicitly tagged ML-DSA-65 public key. The seed remains outside the operation history.

A reusable `ParticipantSlotClaimed` operation contains `issueOperationId` and `claimProof`, with no `claimSecret` field. `claimProof` is an ML-DSA-65 signature, encoded using the existing tagged signature format, on the RFC 8785 canonical JSON object with exactly these fields:

| Field | Value |
|---|---|
| `domain` | `fair-money:v2:reusable-claim:ml-dsa-65:1` |
| `groupId` | Group UUID |
| `issueOperationId` | Exact signed issue operation ID |
| `capabilityId` | Capability UUID |
| `participantId` | Chosen slot UUID |
| `claimantRootPublicKey` | Claimant's root public key |

The claimant root also signs the complete claim operation as usual. Validators select the causal issue and verify the proof against its signed public key. Clients verify the invite seed commitment and its derived public key before offering a claim. The proof cannot be reused for a different group, issue, slot or claimant. ML-DSA-65 uses the existing signing implementation ([FIPS 204](https://csrc.nist.gov/pubs/fips/204/final)).

A reusable capability remains active even when every slot is claimed. It cannot authorize a claim without an eligible unclaimed slot. Later-created slots are eligible, and the same link becomes usable again. Slots explicitly reset after the issue require a new capability, including when the old capability is reusable. The creator may revoke the link at any time, including when the group is full. A root already controlling an active slot cannot claim an additional slot using a reusable capability. A causally repeated reusable capability ID is invalid.

A claim MUST causally descend from its issue and MUST NOT causally descend from a revocation. A single-use capability also rejects claims following a causally known claim. A claim concurrent with a revocation may still win. For reusable claims of distinct slots by distinct roots, both valid claims are preserved. In deterministic replay, competing valid claims for one slot, or competing reusable claims by one root for different slots, are resolved in ascending `(lamportClock, operationId)` order. Losing claims remain in the signed history and leave the other slot available. Eligibility for issuance of a reusable capability and for operations causally following a reusable issue uses effective membership replay, including the consumption and revocation of older single-use capabilities in deterministic order. Operations without such a causal issue retain their historical v2 authorization rules. Reusable claims cannot bind a slot after a reset that sorts after the issuing operation in the replay order.

An optional `displayExpiresAt` is advisory metadata. Authorization uses the signed history instead of wall-clock time. Persistent open invitations are bearer capabilities. Anyone holding the complete link can attempt to claim an eligible free spot using a new root identity. Group members retaining the link can share it, and revocation prevents future valid claims after it is causally known. Previously obtained group data and encryption access remain subject to group-key rotation limitations.

## Authorization

| Payload | Required actor and causal conditions |
|---|---|
| `GroupCreated` | Creator root key; unique root operation |
| `ParticipantSlotCreated` | Creator-authorized key; unique participant ID |
| `ParticipantSlotRenamed` | Creator-authorized key; active slot exists |
| `ParticipantSlotDisabled` | Creator-authorized key; creator slot cannot be disabled |
| `ClaimCapabilityIssued` | Creator-authorized key; targeted slot or at least one generic candidate is unclaimed |
| `ClaimCapabilityRevoked` | Creator-authorized key; capability is active in causal state (reusable links can be revoked after claims) |
| `ParticipantSlotClaimed` | Claimant root key plus a valid single-use secret or reusable signature proof |
| `ParticipantSlotRestored` | Creator reopens a disabled slot without the previous identity binding |
| `ParticipantSlotReset` | Creator-authorized key; target is claimed and not creator |
| `ExpenseCreated` | Authorized device of an active claimed participant |
| `ExpenseCorrected` | Active claimed participant device allowed by the group's signed edit policy |
| `ExpenseVoided` | Active claimed participant device allowed by the group's signed edit policy |
| `SettlementVoided` | Active device of the original payer voids its own payment record |
| `SettlementCreated` | Authorized device of the paying participant |
| `DeviceAuthorized` | Owning root key |
| `DeviceRevoked` | Owning root key or another already authorized owner device |

The product default remains provisional, but each group's selected policy is signed into `GroupCreated` so clients cannot diverge through local configuration.

## Expense projection

- Expense IDs are stable UUIDs supplied by `ExpenseCreated` and unique within a group.
- Corrections and voids reference the original expense ID directly.
- Among concurrent or sequential corrections, the greatest `(lamportClock, operationId)` is effective.
- Any accepted void makes the expense void. Protocol v2 has no unvoid operation.
- If projection metadata exposes one representative among multiple accepted voids, it uses the lowest `(lamportClock, operationId)`; this does not change the permanent void status.
- Corrections after a causally known void are invalid.
- Payer and every split participant MUST exist and be active in causal state.
- Shares MUST be non-negative safe integers whose sum equals the positive amount.
- Currency MUST be one uppercase ISO-style three-letter code; mixed-currency balance presentation is per currency.

- Optional `expenseDate` is a valid `YYYY-MM-DD` civil date. It does not determine authorization or operation order.
- `importedPayment: true` denotes a historical transfer represented as an expense with the entire share assigned to one other participant. It affects balances only and can be voided but cannot be corrected. It does not attest a native payer-signed settlement.
- `SettlementVoided.paymentOperationId` references a causal payment. Both payer slot and original identity must match. A known void prevents a second void. Concurrent voids take effect once.
- `ParticipantSlotRestored` starts a fresh slot epoch. Older invitations cannot claim that slot. History stays intact.
- The additional fields and operations require updated clients. Existing valid v2 operations remain readable.

## Device rules

Root keys identify people; device keys sign routine operations. Device authorization is scoped to one root identity. Revocation applies prospectively in causal state and cannot invalidate historically valid operations. A revoked device public key MUST NOT be authorized again; enrollment uses a new device key.

## Relay namespace admission

Relay capabilities authorize access to an existing opaque namespace but do not prove that a new namespace was created by Fair Money. When a relay responds with `ADMISSION_REQUIRED`, the client computes the announced leading-zero-bit SHA-256 proof over the versioned admission domain, group UUID, group capability, and hexadecimal nonce, then retries the rejected message with that nonce. The proof is required only while the namespace is unknown to that relay. It is an allocation-abuse control, not a group operation, identity credential, or content-validity proof.

## Relay envelope encryption

For group access whose `relayCipherVersion` is absent, retain the previous HKDF-SHA-256 derivation (group UUID UTF-8 salt and info `splitledger-relay-encryption`) and AES-256-GCM frame (12-byte random nonce, ciphertext, 16-byte tag, empty AAD).

New namespaces set `relayCipherVersion: 1` in group access. For this version, HKDF-SHA-256 uses the same salt, a 32-byte group secret as input key material, and UTF-8 info `fair-money:relay-cipher:1:aes-256-gcm` to derive a 32-byte key. Each envelope contains one version byte (`0x01`), a fresh 12-byte nonce, the AES-256-GCM ciphertext, and a 16-byte authentication tag. Its AAD is the UTF-8 string `fair-money:relay-cipher:1:<groupId>:<operationId>`.

The retained group access selects the cipher version. Clients MUST reject unknown or conflicting versions and MUST NOT try another cipher on authentication failure. Existing namespaces retain their format, allowing immutable relay records and local history to be read. The relay continues to treat the frame as opaque bytes.

## Encrypted invitation package

The canonical invitation URL is `https://<join-domain>/invite/1.<ciphertext>#key=<decryption-key>` for single-use invitations and `https://<join-domain>/invite/2.<ciphertext>#key=<decryption-key>` for reusable open invitations.

- `<ciphertext>` is unpadded base64url of a 12-byte nonce followed by AES-256-GCM ciphertext and its authentication tag.
- `<decryption-key>` is an independent random 32-byte AES key encoded as 43-character unpadded base64url.
- The prefix `1.` selects invitation format 1. Its AAD is the UTF-8 string `fair-money:invite:1:aes-256-gcm:cbor`. The prefix `2.` selects reusable invitation format 2, using AAD `fair-money:invite:2:aes-256-gcm:cbor`. The scopes and formats are bound and validated together.
- The decrypted bytes are a definite-length, deterministically encoded CBOR array (RFC 8949). UUIDs, hashes, and secrets are encoded as byte strings. The decoded logical payload MUST conform to `invite.schema.json`.
- The join host receives the ciphertext path but browsers do not send the fragment key in HTTP requests.
- Clients MUST preserve the fragment across cold start, warm start, copy/paste, and platform-link delivery.
- A missing fragment, authentication failure, unknown field, insecure join URL, or non-HTTPS/WSS relay URL MUST fail closed.

Invitation formats 1 and 2 have exactly these array positions:

| Index | Field | CBOR type |
|---:|---|---|
| 0 | Protocol version | Integer `2` |
| 1 | Claim scope | `0` targeted, `1` single-use generic (format 1), `2` reusable generic (format 2) |
| 2 | Group UUID | 16 bytes |
| 3 | Relay URL | UTF-8 text |
| 4 | Relay capability | 32 bytes |
| 5 | Group secret | 32 bytes |
| 6 | Capability UUID | 16 bytes |
| 7 | Claim secret or reusable signing seed | 32 bytes |
| 8 | Issue operation ID | 32 bytes |
| 9 | Participant UUID | 16 bytes or null |
| 10 | Advisory expiration | Positive safe integer or null |
| 11 | Relay cipher version | Integer `1` or null |

Use network-order UUID and hash bytes, shortest CBOR integer and length encodings, and canonical unpadded base64url. Unversioned invitation URLs remain readable with the original `fair-money:v2:invite` AAD and canonical JSON payload. An unversioned invitation has no relay cipher version and supports only the original single-use scopes. Unknown numeric prefixes produce an upgrade-required error and never attempt legacy decryption. Clients bound the encoded token to 16,384 characters.

The package contains the relay address and opaque relay-group capability, group encryption secret, capability scope and ID, claim secret, and issuing operation ID. A targeted package also contains its participant ID; a generic package omits it. `displayExpiresAt` remains advisory. After synchronization, the client MUST verify that the referenced issue operation matches the capability scope, optional target, ID, and SHA-256 commitment before publishing a claim. For format 2, it also verifies the derived ML-DSA-65 public key against `proofPublicKey`. For a generic invite, the client presents currently unclaimed slots and includes the recipient's selection in the signed claim.

Fragment removal by a messenger or copy operation makes the link unusable but does not reveal its contents. The landing page therefore also needs an explicit full-link/code copy fallback.

## Versioning

- Protocol v2 signed objects use `protocolVersion: 2`; the signing suite, relay cipher version, identity-directory record version, and invitation encoding are independently selected and authenticated.
- Historical v2 signed operations, single-use invitations, legacy relay access, identity exports and previously shared unversioned v2 invite URLs remain readable. The signed reusable scope and authenticated invitation format 2 are additive. Older clients must update before accepting reusable capability histories. Changing a signature suite or group cipher for existing credentials requires an authenticated migration; clients MUST NOT silently alter them.
- This pre-release project has no v1 compatibility requirement. Protocol-v2 clients reject and do not migrate v1 history.
- Superseded pre-release formats and implementations are deleted rather than maintained alongside v2.
- Unsupported major versions MUST fail closed with an upgrade-required state.

## Files

- [Operation JSON Schema](operation.schema.json)
- [Decrypted invitation JSON Schema](invite.schema.json)
- [Canonicalization and signature vectors](test-vectors.json)
- [Compact invitation, relay cipher and ML-DSA interoperability vectors](crypto-agility-vectors.json)
- [Projection and conflict vectors](projection-vectors.json)
