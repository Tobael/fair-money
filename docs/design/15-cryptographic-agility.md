# Cryptographic agility and key migration

As signing algorithms evolve, existing members still need to verify their accepted group history and retain their participant slots, expenses, and balances. The cryptographic migration extends the protocol with versioned signing and encryption formats. The [changelog](../changelog.md) identifies which changes are awaiting deployment, and the remaining migration steps are described below.

## Current implementation

The protocol retains its participant-slot model and signed operation graph. New identities and their new devices use ML-DSA-65 (FIPS 204) through the pinned Noble implementation. The operation includes an authenticated signing-suite field for ML-DSA; Ed25519 operations retain their original canonical bytes and signature verification. The identity directory uses version 2 for ML-DSA records and retains version 1 for Ed25519. The same projection and authorization rules apply to both schemes.

ML-DSA-65 signs the complete domain-separated canonical operation. SHA-256 operation IDs still reference the history graph, capability commitments and relay records. ML-DSA public keys and signatures are explicitly tagged and encoded in base64url; private key storage uses the 32-byte FIPS 204 key-generation seed. Identity exports retain their versioned encrypted snapshot format and support both signing key types. New device enrollments use ML-DSA-65, including imports of existing Ed25519 root identities. An owner can intentionally upgrade the current Ed25519 device to ML-DSA-65 through Settings. The root signs the new authorization and revocation of the previous device. The new key, group operations and directory records are committed in one local transaction, preserving the root identity and all existing history. The directory propagates the old-device revocation to other enrolled devices and groups discovered later.

New group and directory namespaces pin relay cipher version 1 in access material. AES-256-GCM authenticates the version, group ID and record ID. Legacy namespaces continue to use their existing cipher format; neither an incoming envelope nor an invitation may change retained access. Relays remain opaque caches and require no new storage or API to transport the new signatures or ciphertext.

The canonical invitation uses version-prefixed, encrypted CBOR with native byte strings for UUIDs, hashes and secrets. Its key is the same independent 32-byte random AES key in the URL fragment. Existing encrypted JSON invitations remain readable. Upgraded clients can participate in groups containing both signing suites. A client with the earlier runtime must reload or update before consuming new formats.

Wire formats and authenticated contexts are specified in [the protocol draft](../protocol/v2/README.md).

## Current limitations

- Identity credentials created before the upgrade retain their Ed25519 root keys. A device can upgrade independently; authorization by an Ed25519 root remains part of its security. Mixed groups inherit the authentication risk of any still-authorized Ed25519 member. The signing-suite field is bound to the algorithm of the authorized actor and cannot select a weaker algorithm for an ML-DSA key.
- Participant IDs are stable across expense history, but identity and device authorization currently use the root and device public keys as identifiers. The implementation cannot change those root bindings in place.
- A group has one shared encryption secret. The encryption version is pinned when the namespace is created; it is not an implemented key-rotation epoch. A member retaining an older group secret can still read ciphertext obtained under it.
- SHA-256 operation identifiers remain unchanged for compatibility. A future digest migration must retain existing IDs and references and authenticate the chosen digest algorithm.
- The protocol and implementation require an external cryptographic and protocol review. The availability of a standardized algorithm does not establish security of the complete system.

## Target migration

Preserve the accepted operation history, participant IDs, expenses, balances and identity portability. Design identity IDs separately from credential IDs. Existing root public keys can identify historical credentials while a signed transition binds a new credential to the same stable identity. A current root must authorize the transition while it is still trustworthy, and the new credential must prove possession of its signing key. Carry this through group authorization, identity-wide device discovery and encrypted transfer snapshots. Give clients a deterministic conflict policy for competing offline transitions and a durable monotonic record of accepted epochs.

Before retiring Ed25519 for an existing group, establish an authenticated checkpoint that binds the accepted historical operation set or frontier to the new credential policy. Specify how to handle operations created by offline devices before the checkpoint and discovered afterward. The old clock or a claimed creation timestamp cannot distinguish legitimate late operations from newly forged old-suite signatures. A relay can omit checkpoints or replay old ciphertext, so clients need durable checkpoint anchors and explicit upgrade-required handling.

For group encryption rotation, introduce strictly increasing key epochs and authenticate the epoch in each new envelope. The group creator and membership policy must authorize transitions. Enrolled members need independently generated and authenticated ML-KEM-768 (FIPS 203) key-establishment credentials so a new group secret can be wrapped for each eligible recipient individually. An old shared group key cannot securely distribute its replacement to a group that excludes a holder of that key. Use versioned authenticated key wrapping and keep KEM private material behind identity storage interfaces.

The relay currently deduplicates on operation ID within a namespace. A key transition therefore requires an explicit namespace or envelope-epoch strategy that lets members retain or republish historical operations under the new access without overwriting signed content. Define durable local storage and anti-entropy for all epochs, with clear missing-history behavior after a relay is replaced or pruned.

Implement the migration in vertical slices: credential and identity bindings, causal authorization and checkpoint rules, authenticated key distribution, epoch-aware storage and synchronization, and user-facing rotation. Verify mixed histories, interrupted transitions, concurrent attempts, compromised or revoked credentials, lost relays, offline devices, downgrade attempts and identity export/import. No threshold or social recovery ceremony is needed for intentional rotation.
