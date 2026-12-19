# Invitation and join flow

```mermaid
sequenceDiagram
    actor Creator
    participant CreatorApp
    participant Link as HTTPS join link
    participant Recipient
    participant Client as Web or Tauri client
    participant Relay
    Creator->>CreatorApp: Create targeted or generic invite
    CreatorApp->>CreatorApp: Create single-use claim capability
    CreatorApp->>Relay: Publish encrypted issue operation
    CreatorApp-->>Link: Share encrypted invite
    Recipient->>Link: Open from messenger
    Link->>Client: Open web join page
    Client->>Relay: Fetch encrypted group history
    Client->>Client: Decrypt and validate signed capability
    opt Generic invite
        Client-->>Recipient: Show currently unclaimed participant identities
        Recipient->>Client: Choose one participant identity
    end
    Recipient->>Client: Confirm identity and claim
    Client->>Relay: Publish signed claim operation
```

## Embedded-browser behavior

The HTTPS invitation opens the web application. New users complete onboarding before previewing their invitation. The fragment must survive the redirect; manually pasting the complete original link also works. New links use compact encrypted CBOR and existing protocol-v2 JSON links remain readable.

An embedded messenger browser may have identity storage separate from Safari or another browser. The planned native-link experience will offer Open App, Install App, Copy Code, and Continue in Browser with an explanation of browser-local identity storage.

Targeted invites display their fixed participant identity. Generic invites display the currently unclaimed participant identities after group history is available. A generic capability is still single-use: the first valid claim consumes it, regardless of which slot was selected.

## Lost invite

The creator revokes all active capabilities for the unclaimed slot and issues a new one. Historical expenses and balances continue referencing the same participant ID.

## Rejection conditions

- Invalid signature, missing decryption key, malformed link, or unsupported invite format.
- Revoked, consumed, wrong-group, or wrong-slot capability. Advisory expiry does not affect deterministic authorization.
- Slot already claimed or disabled.
- Claim secret does not match the signed commitment, or the claimant root signature is invalid.

If the relay lacks required group history, another member with that history must come online. The join screen reports that temporary condition.
