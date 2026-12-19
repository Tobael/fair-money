# Design overview

Fair Money is an offline-first, end-to-end encrypted expense tracker. The browser remains a complete client; Tauri adds native mobile and desktop hosts for durable storage, secure secret handling, and operating-system link routing.

## Design principles

1. Signed, tamper-evident operations are immutable; corrections and voids reference earlier operations.
2. Stable participant IDs exist independently of cryptographic identities.
3. Relays are untrusted, replaceable, self-hostable, and disposable; they are rendezvous caches rather than durable group authorities.
4. All clients deterministically derive the same state from the same valid operation set.
5. Offline concurrent writes are expected and explicitly represented.
6. Protocol and UI behavior are platform-independent; storage and link delivery use adapters.
7. The web experience remains functional without installing an application.
8. Social recovery is not part of the target product.
9. Any member retaining the required history can repopulate a relay by coming online; missing-history clients explain that dependency to the user.

## Reading the architecture

Start with the [system architecture](01-architecture.md). The [protocol v2 specification](../protocol/v2/README.md) is the normative reference for wire formats, authorization and conflict rules. The [threat model](07-threat-model.md) describes the security boundaries and the [re-architecture plan](14-product-rearchitecture-plan.md) tracks implemented and planned capabilities.
