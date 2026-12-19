# Synchronization flow

```mermaid
sequenceDiagram
    participant A as Client A
    participant Relay
    participant B as Client B
    A->>A: Create and persist signed operation offline
    A->>Relay: Reconnect and republish retained encrypted operations
    B->>Relay: Fetch encrypted operation pages on sync
    B->>B: Decrypt, validate schema, signature, parents, and authority
    B->>Relay: Republish retained encrypted operations
    B->>Relay: Read barrier and verify publication
    B->>B: Merge operation set and rebuild projection
```

Clients exchange operation sets rather than a supposedly linear chain. Concurrent branches are normal. Relay delivery order is not trusted and duplicate publication is harmless.

## Failure behavior

- Unavailable relay: retain local operations and retry during later synchronization rounds.
- Missing parents: defer acceptance of incomplete history while continuing to republish retained operations.
- Invalid ciphertext or signature: reject without changing state.
- Unsupported protocol: reject the affected operation set or invitation. Unknown invitation formats display an upgrade-required message.
- Relay omission: another relay or peer backup may restore availability, but the protocol cannot force a malicious relay to serve data.
- Empty or replaced relay: an online member republishes its retained operation set.
- Required history unavailable: keep known local state and show that another member with the missing history needs to come online.

The relay is not required for viewing or changing an already-local group. It is a temporary rendezvous point when independently stored device histories need to exchange operations.
