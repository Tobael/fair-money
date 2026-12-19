# Synchronization protocol

Two trip participants may record different expenses while offline. Synchronization exchanges their encrypted, content-addressed operations, validates both histories, and converges by set union. Each device derives the same balances once it has the same valid operations.

## Lifecycle

```mermaid
sequenceDiagram
    participant Client
    participant Relay
    Client->>Relay: Authenticate opaque group capability
    Client->>Relay: Fetch paginated operation set
    Relay-->>Client: Return encrypted operations
    Client->>Client: Decrypt, schema-check, and validate
    Client->>Relay: Idempotently republish retained local operation set
    Client->>Relay: Fetch again to verify publication
    Client->>Client: Merge validated set and refresh projection
```

## Requirements

- Publication is idempotent by authenticated operation ID.
- Fetching is paginated and bounded.
- Concurrent admission challenges for the initial subscription and fetch share one proof and retry the pending request once, so duplicate responses cannot satisfy a later read barrier.
- Clients page through available history and defer acceptance of incomplete sets.
- Invalid ciphertext or operations are quarantined or rejected locally.
- Local commands remain available while disconnected.
- The web client retries on startup, periodic lifecycle ticks, connectivity recovery and return to the foreground. Network operations have bounded deadlines.
- Relay errors never cause accepted local operations to be deleted.
- Every reconnect performs anti-entropy in both directions: fetch relay operations and idempotently republish locally retained operations.
- A fresh or replaced relay can be rebuilt from any online member whose local history contains the required operations.
- A group remains locally usable with no relay. A relay is needed only when devices need an asynchronous rendezvous point for synchronization.
- When validation is blocked by unavailable ancestors or an empty relay, the client shows that another member with the missing history must come online.

## Convergence

If two honest clients eventually receive the same valid operation set and use the same protocol version, their derived state must match. Property tests must cover arbitrary delivery order, duplication, delay, and concurrent branches.

Relay persistence improves asynchronous availability but is not a correctness dependency. Operation IDs make complete-set republication safe and idempotent. Clients may optimize exchange with cursors, frontiers, or set reconciliation, but an optimization must not eliminate the ability to seed an empty relay from durable local state.

## Group secrets

Possession of a decryption key is not automatically equivalent to operation authority. Encryption controls confidentiality; signatures and projected permissions control writes.

## Version negotiation

Encrypted operations include the protocol version and an authenticated signing-suite field for ML-DSA. New cipher namespaces pin an authenticated relay envelope version in group access. An upgraded client preserves historical formats and rejects unsupported versions or invalid operations. See [the protocol specification](../protocol/v2/README.md) for wire details.
