# Manual web release results

Complete this record against the deployed HTTPS application in browser and installed PWA contexts. Do not mark an item passed from automated tests alone.

## Release under test

| Field | Value |
|---|---|
| Web version | [v1.0.0-rc.2](https://github.com/Tobael/split-ledger/tree/v1.0.0-rc.2) |
| Relay version | [v1.0.0-rc.2](https://github.com/Tobael/split-ledger/tree/v1.0.0-rc.2) |
| Web URL | `https://money.betz.coffee` |
| Relay URL | `https://relay.betz.coffee` |
| Test date | Pending |
| Tester | Pending |

## Devices

| Label | Hardware | OS version | Browser or messenger | Version |
|---|---|---|---|---|
| A | Pending | Pending | Pending | Pending |
| B | Pending | Pending | Pending | Pending |
| iOS embedded | Pending | Pending | Pending | Pending |

## Results

Use `Pass`, `Fail`, or `Blocked`. Link screenshots or logs only after removing invite fragments, capabilities, identity exports, and private data.

| Area | Result | Evidence or failure notes |
|---|---|---|
| Deployment and authenticated relay administration | Pending | |
| Identity persistence after reload | Pending | |
| Targeted invite and replay rejection | Pending | |
| Reissued targeted invite invalidates the old link | Pending | |
| Reusable open invite slot selection, shared link and full group behavior | Pending | |
| Compact invitation generation and opening earlier JSON invites | Pending | |
| Expense custom distribution and editable shares | Pending | |
| Expense correction and void convergence | Pending | |
| Settlement authorization and convergence | Pending | |
| Empty-relay recovery from an online member | Pending | |
| Local group use while relay is unavailable | Pending | |
| Password-encrypted identity transfer to a fresh device | Pending | |
| New device receives a distinct key | Pending | |
| ML-DSA device signing-key upgrade, offline history and revocation | Pending | |
| Device revocation | Pending | |
| iOS messenger fragment preservation | Pending | |
| Isolated-browser explanation | Pending | |
| Existing member reopens a consumed invite | Pending | |
| Reusable open invitation concurrency, new slots and explicit revocation | Pending | |
| iOS Home Screen standalone installation | Pending | |
| Android and desktop installation | Pending | |
| Persistence API result in installed iOS app | Pending | |
| PWA offline cold launch, editing and update | Pending | |
| Installed iOS storage after more than seven days of non-use | Pending | |
| Complete messenger link paste into installed app | Pending | |
| Static-only service worker cache | Pending | |

## Go or no-go

Release readiness requires verification of installed app behavior and persistent identities on physical devices as well as invitations, corrections, transfer and empty-relay recovery.

Decision: **Pending**

Blocking failures: None recorded yet.
