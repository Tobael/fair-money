# Invite and join

Once the group exists, its creator can give each participant access to the shared history. The invitation gives its recipient permission to claim one participant slot.

## Share an invitation

1. Open your group and find the participant you want to invite.
2. Select **Create invite** next to their name, or select **Create open invite** to let the recipient choose any unclaimed participant.
3. Copy the full link and send it directly to the intended recipient.

## Join a group

1. Open the invitation link, or paste it into **Join Group** in your usual browser.
2. Create or import your identity if prompted, then select **Load invite**.
3. Check the participant name. For an open invitation, choose your own name from the available slots.
4. Confirm with **Join Group**. Existing expenses and balances for that participant become part of your local group history.

Each invitation can be claimed once. Keep the link private until its intended recipient joins.

## Embedded-browser behavior

The HTTPS invitation opens the web application. The whole URL, including the part after `#`, is required to decrypt the invitation. If an invitation opens with an invalid or tampered message, copy the complete original link from the message and paste it into **Join Group**. Open the link in your usual browser if the messenger's embedded browser uses separate identity storage.

The compact encrypted CBOR format shortens invitation links and retains support for earlier protocol-v2 JSON invitations. It is included in the December 19 stability-testing milestone in the [changelog](../changelog.md).

An embedded messenger browser may have identity storage separate from Safari or another browser. The planned native-link experience will offer Open App, Install App, Copy Code, and Continue in Browser with an explanation of browser-local identity storage.

The [claim capability lifecycle](../protocol/v2/README.md#claim-capability-lifecycle) defines how the first valid claim consumes the invitation and how concurrent claims are resolved.

## Lost invite

The creator can use **Replace invite** to revoke active invitations for an unclaimed slot and issue a new one. Historical expenses and balances continue referencing the same participant ID.

## What happens internally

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

## Rejection conditions

- Invalid signature, missing decryption key, malformed link, or unsupported invite format.
- Revoked, consumed, wrong-group, or wrong-slot capability. Advisory expiry does not affect deterministic authorization.
- Slot already claimed or disabled.
- Claim secret does not match the signed commitment, or the claimant root signature is invalid.

If the relay lacks required group history, another member with that history must come online. The join screen reports that temporary condition.
