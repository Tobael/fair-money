# Identity and key-management UX

Users interact with identities, devices, and participant slots. Raw keys remain an advanced diagnostic detail.

## First run

```mermaid
flowchart TD
    Start[Open Fair Money] --> Existing{Identity available?}
    Existing -->|yes| Dashboard[Open dashboard]
    Existing -->|no| Name[Choose display name]
    Name --> Generate[Generate identity and device]
    Generate --> Store[Persist with platform adapter]
    Store --> Dashboard
```

The current web client persists identities in IndexedDB. Embedded browsers can use separate storage. The planned native client will use app-owned secure storage and explain the browser isolation during link reception.

## Invite opened

The current join screen shows the targeted participant name or lets the recipient select an unclaimed slot. It requires explicit confirmation and reports a missing fragment key or unavailable group history. Showing relay operator details and advisory expiry is target work.

Planned embedded-browser actions include opening or installing the native app, copying the code, and continuing with a browser-local identity.

## Devices

Users can inspect and revoke devices and enroll new devices through password-encrypted identity transfer. Device enrollment requires proof from the owning root identity. Revocation is an operation and takes effect for peers that receive it. The device signing-key upgrade replaces a current Ed25519 device key with ML-DSA-65 while preserving the root identity and group history.

A QR device handoff must never embed the complete identity-transfer package. The package grows with group access material and exposes root and group secrets to cameras and screenshots. A future QR flow must contain only a compact, single-use locator and decryption key for a short-lived, end-to-end encrypted relay handoff. Until that flow exists, password-encrypted file export/import is the supported transfer path.

## Identity loss

There is no social recovery flow. The UX distinguishes:

- Transfer to another owned device.
- Password-encrypted identity export and import.
- Creator-authorized participant-slot reassignment, which creates a new identity binding and does not recover the old key.

Slot reassignment must be visibly auditable and warn that control is being transferred.

## Secret presentation

- Never display private keys during normal use.
- Never put private keys into ordinary QR invitations.
- Require re-authentication where the platform supports it before exporting secrets.
- Avoid screenshots, clipboard use, analytics, and logs around secrets.
