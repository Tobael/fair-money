# Manual web release results

Complete this record against the deployed HTTPS application in browser and installed PWA contexts. Do not mark an item passed from automated tests alone.

On December 21, 2026 the project owner confirmed successful device testing of RC.2 and approved 1.0.0. The confirmation covers the overall test. Device details and individual test outcomes were not supplied.

## Release under test

| Field | Value |
|---|---|
| Web version | [v1.0.0-rc.2](https://github.com/Tobael/split-ledger/tree/v1.0.0-rc.2) |
| Relay version | [v1.0.0-rc.2](https://github.com/Tobael/split-ledger/tree/v1.0.0-rc.2) |
| Web URL | `https://money.betz.coffee` |
| Relay URL | `https://relay.betz.coffee` |
| Test date | Not recorded |
| Tester | Not recorded |

## Devices

| Label | Hardware | OS version | Browser or messenger | Version |
|---|---|---|---|---|
| A | Not recorded | Not recorded | Not recorded | Not recorded |
| B | Not recorded | Not recorded | Not recorded | Not recorded |
| iOS embedded | Not recorded | Not recorded | Not recorded | Not recorded |

## Results

Use `Pass`, `Fail`, or `Blocked`. Link screenshots or logs only after removing invite fragments, capabilities, identity exports, and private data.

| Area | Result | Evidence or failure notes |
|---|---|---|
| Deployment and authenticated relay administration | Not recorded | |
| Identity persistence after reload | Not recorded | |
| Targeted invite and replay rejection | Not recorded | |
| Reissued targeted invite invalidates the old link | Not recorded | |
| Reusable open invite slot selection, shared link and full group behavior | Not recorded | |
| Compact invitation generation and opening earlier JSON invites | Not recorded | |
| Expense custom distribution and editable shares | Not recorded | |
| Expense correction and void convergence | Not recorded | |
| Settlement authorization and convergence | Not recorded | |
| Empty-relay recovery from an online member | Not recorded | |
| Local group use while relay is unavailable | Not recorded | |
| Password-encrypted identity transfer to a fresh device | Not recorded | |
| New device receives a distinct key | Not recorded | |
| ML-DSA device signing-key upgrade, offline history and revocation | Not recorded | |
| Device revocation | Not recorded | |
| iOS messenger fragment preservation | Not recorded | |
| Isolated-browser explanation | Not recorded | |
| Existing member reopens a consumed invite | Not recorded | |
| Reusable open invitation concurrency, new slots and explicit revocation | Not recorded | |
| iOS Home Screen standalone installation | Not recorded | |
| Android and desktop installation | Not recorded | |
| Persistence API result in installed iOS app | Not recorded | |
| PWA offline cold launch, editing and update | Not recorded | |
| Installed iOS storage after more than seven days of non-use | Not recorded | |
| Complete messenger link paste into installed app | Not recorded | |
| Static-only service worker cache | Not recorded | |

## Go or no-go

Release readiness requires verification of installed app behavior and persistent identities on physical devices as well as invitations, corrections, transfer and empty-relay recovery.

**Approved for 1.0.0.** No blocking failures were reported.
