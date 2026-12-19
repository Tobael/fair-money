# Cryptographic flows

To synchronize a shared expense securely, the client authenticates its author and protects its contents while they pass through the relay. The signing key proves the origin of the operation, the group encryption key protects its contents, and the invitation's claim secret grants permission to claim one slot. These keys have distinct purposes.

## Primitives

| Purpose | Primitive |
|---|---|
| New identity and device signatures | ML-DSA-65 (FIPS 204) |
| Existing identity and device signatures | Ed25519 |
| Operation identifiers and commitments | SHA-256 |
| Relay payload encryption | AES-256-GCM |
| Group-key derivation | HKDF-SHA-256 |
| Randomness | Platform cryptographic random source |
| Invitation encoding | Versioned CBOR (RFC 8949), AES-256-GCM |

ML-DSA-65 and compact invitations are part of the December 19 stability-testing milestone described in the [changelog](../changelog.md). The [migration design](15-cryptographic-agility.md) explains how earlier signing and envelope formats remain readable.

Canonical encoding must be versioned and covered by cross-platform test vectors. JSON property order must not implicitly define signed bytes.

## Identity creation

```mermaid
sequenceDiagram
    participant Client
    participant SecureStore
    Client->>Client: Generate root key pair
    Client->>Client: Generate device key pair
    Client->>Client: Root signs device authorization
    Client->>SecureStore: Store private material
```

The web adapter persists keys in browser storage. Planned Tauri hosts will use OS-backed secret storage.

## Operation signing

1. Validate the command and payload.
2. Build unsigned versioned content including parent frontier.
3. Canonically encode it.
4. Hash it into `operationId`.
5. Sign the canonical operation with the authorized ML-DSA-65 device key and the domain prefix. Historical Ed25519 credentials sign the existing domain-prefixed operation ID.
6. Persist before attempting network publication.

## Targeted participant claim

```mermaid
sequenceDiagram
    actor Creator
    participant CreatorClient
    participant RecipientClient
    participant Relay
    Creator->>CreatorClient: Issue targeted or generic invite
    CreatorClient->>CreatorClient: Generate capability secret and commitment
    CreatorClient->>Relay: Publish encrypted issue operation
    CreatorClient-->>RecipientClient: Share HTTPS invite with secret
    RecipientClient->>RecipientClient: Generate or load identity
    RecipientClient->>RecipientClient: Verify scope and select allowed slot
    RecipientClient->>Relay: Publish signed claim proof
```

The private capability secret is not written to relay-readable metadata. Reissuance revokes old active capabilities before issuing another.

## Relay encryption

Each operation is encrypted with a group key and a fresh random nonce. New relay namespaces bind the envelope version, group UUID and record ID as authenticated context. Existing access records retain the original cipher format so earlier relay ciphertext and local state remain usable.

Each group receives independent random `groupSecret` and `relayGroupCapability` values. Platform storage persists them separately from the signed operation set. They must never be derived from the public group ID. Browser storage provides persistence but weaker isolation; a future Tauri adapter places this material behind native secure storage.

## No social recovery

Protocol v2 has no threshold recovery. Device transfer, optional export/import, and creator-authorized participant reassignment are separate flows with separate security meaning. Intentional signing-key and group-key rotation remain target work described in [cryptographic agility](15-cryptographic-agility.md).
