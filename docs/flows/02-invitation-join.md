# Invite and join

Once the group exists, its creator can give each participant access to the shared history. An invitation gives its recipient permission to claim one participant slot. An open group link can be used by multiple recipients.

## Share an invitation

1. Open your group and find the participant you want to invite.
2. Select **Create invite** next to their name, or select **Create open group invite** to let each recipient choose an eligible free participant.
3. Copy the full targeted link and send it directly to the intended recipient. For a group chat, share a single open group link with the intended group. Each new identity can claim one eligible free place. Generating another open link leaves existing links valid until the creator revokes them.

## Join a group

1. Open the invitation link, or paste it into **Join Group** in your installed app or usual browser.
2. Create or import your identity if prompted, then select **Load invite**.
3. Check the participant name. For an open invitation, choose your own name from the available slots.
4. Confirm with **Join Group**. Existing expenses and balances for that participant become part of your local group history.
5. After joining, open the main Fair Money URL or the installed app icon whenever you want to see your groups. You only need the invitation for the first successful join. The confirmation shows the main URL for the current deployment and recommends installing the app.

Targeted invitations and previously issued single-use generic invitations can be claimed once. New open group invitations remain available until revoked, including when new places are added later. When all eligible places are claimed, recipients can ask the creator to add their place. Keep links within their intended audience. Reopening a link with an identity that already belongs to the group offers to open the existing group. A consumed invitation opened with a different identity explains how to return to the original identity or request a new invitation.

## Install the app

Install Fair Money before creating your identity or joining a group whenever possible. On supported browsers, the installation button opens the browser's installation dialog. On iPhone and iPad, follow the Safari Home Screen instructions. The recommendation appears during onboarding, after joining a group, on the dashboard and in Settings. Copy the invitation before installing so it can be pasted into the installed app. When installing after joining, use Settings → Account Transfer to export your identity and groups and import them in the installed app if it has separate storage.

## Embedded-browser behavior

The HTTPS invitation opens the web application. The whole URL, including the part after `#`, is required to decrypt the invitation. If an invitation opens with an invalid or tampered message, copy the complete original link from the message and paste it into **Join Group**. Open the link in your usual browser if the messenger's embedded browser uses separate identity storage.

The compact encrypted CBOR format shortens invitation links and retains support for earlier protocol-v2 JSON invitations. It is included in the December 19 stability-testing milestone in the [changelog](../changelog.md).

An embedded messenger browser may have identity storage separate from Safari and the installed PWA. On iOS, open the Fair Money site in Safari, use Share → Add to Home Screen, and enable Open as Web App if offered. Start it from the Home Screen, create or import your identity there, and use that app regularly. If a messenger opens a link in another context, copy the complete link and paste it into **Join Group** in the installed app. When switching from an existing browser identity, export it there and import the encrypted file in the installed app before joining. Settings show whether persistent storage has been granted. [Apple installation guide](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios).

The [claim capability lifecycle](../protocol/v2/README.md#claim-capability-lifecycle) defines how single-use and reusable invitations are authorized and how concurrent claims are resolved.

## Lost invite

The creator can use **Replace invite** to revoke active targeted invitations for an unclaimed slot and issue a new one. **Revoke all open invites** explicitly revokes all outstanding open links, including when all places have been claimed. Create a new open group invite if you want to share a new link. Historical expenses and balances continue referencing the same participant ID. If someone loses their identity after joining, they can import a backup of their original identity or request an explicit creator-authorized slot reassignment.

## What happens internally

```mermaid
sequenceDiagram
    actor Creator
    participant CreatorApp
    participant Link as HTTPS join link
    participant Recipient
    participant Client as Browser or PWA
    participant Relay
    Creator->>CreatorApp: Create targeted or generic invite
    CreatorApp->>CreatorApp: Create scoped claim capability
    CreatorApp->>Relay: Publish encrypted issue operation
    CreatorApp-->>Link: Share encrypted invite
    Recipient->>Link: Open from messenger
    Link->>Client: Open web join page
    Client->>Relay: Fetch encrypted group history
    Client->>Client: Decrypt and validate signed capability
    opt Open group invite
        Client-->>Recipient: Show currently unclaimed participant identities
        Recipient->>Client: Choose one participant identity
    end
    Recipient->>Client: Confirm identity and claim
    Client->>Relay: Publish signed claim operation
```

## Rejection conditions

- Invalid signature, missing decryption key, malformed link, or unsupported invite format.
- Revoked, consumed single-use, wrong-group, or wrong-slot capability. A reusable link also requires a free eligible slot. Advisory expiry does not affect deterministic authorization.
- Slot already claimed or disabled.
- Claim secret does not match the signed commitment, or the claimant root signature is invalid.

If the relay lacks required group history, another member with that history must come online. The join screen reports that temporary condition.
