---
title: Changelog
description: Development milestones reconstructed from the Fair Money Git history.
---

# Changelog

## January 1, 2027 — Fair Money 1.1.1

Existing v3 identities, groups and backups remain compatible. [Changes since 1.1.0](https://github.com/Tobael/fair-money/compare/v1.1.0...v1.1.1)

- **[Quick actions](flows/01-group-creation.md)** — Search groups and open actions with the magnifying glass, Ctrl+K or ⌘K. On phones the menu opens from the bottom.
- **Groups and expenses** — Collapse the member list and open group management beside the add expense button. The app confirms saved expenses and reports failures when creating or deleting a group.
- **Presentation** — Choose a language on the welcome screen. Balance and share updates animate when motion preferences allow it and the displayed amount stays exact. [Interface changes](https://github.com/Tobael/fair-money/commit/c6b2be398763b11243b18a56cb60c4bef53ca0d9)
- **Onboarding** — The welcome screen opens the [documentation in the selected language](https://github.com/Tobael/fair-money/commit/143d3955653f36887810088d4fd2b0672fcf109c).
- **Imports and receipts** — The import preview recognizes grouped shares and completed payments in Fair Money CSV exports. Receipt scanning stops the price column at the total or payment line. [Fixes](https://github.com/Tobael/fair-money/commit/eb189dfd46025e5208ca2a7608b5a577136a3d59)
- **Development** — The [dependency audit](https://github.com/Tobael/fair-money/commit/dedd64c2fdd7ab50ac6345c2e53f763e7b38079d) warns about known advisories in the documentation HTML minifier. Lint dependencies were updated.
- **Documentation and language** – Expanded the German v3 specification and guidance on relay operations, device transfers and backups. The privacy policy and legal notice follow the selected language. The privacy policy explains browser storage, offline caching and automatic exchange rate requests. A new build check compares the documentation in both languages. The export and deletion labels now describe the local identity and groups.

## December 27, 2026 — Fair Money 1.1.0

**Protocol v3** replaces the previous test version. Create a new identity and groups or import a v3 backup. Earlier invitations and backups belong to the retired protocol. The app uses a separate IndexedDB database and the relay has its own new database. [Cutover](https://github.com/Tobael/fair-money/issues/1) · [Changes](https://github.com/Tobael/fair-money/pull/2)

- **Receipt splits** — Choose participants for an item or a selection. Split equally, by amount, by percentage or by shares. The app reads the item column separately.
- **Self-hosting** — The guide explains public access requirements and uses Docker Compose as an example.
- **[Receipt scanning](flows/03-adding-expense.md#scan-a-receipt)** — Scan English and German receipts locally, track progress, correct prices and assign selected items. [Scanning](https://github.com/Tobael/fair-money/commit/79392e615b0d7984b7a369899b93539997d0ddd5) · [Items](https://github.com/Tobael/fair-money/commit/90a94250dbb859f17224dffd56ba0ed6c56f7589)
- **Expenses and balances** — The category picker suggests existing names. Approximate conversions use the latest available ECB reference rates, cached for offline use. [Categories](https://github.com/Tobael/fair-money/commit/e47e6d98295ffdb2f4af76cb9f9d3c9730b074ce) · [Conversions](https://github.com/Tobael/fair-money/commit/e1da22156217ee1d3b3d36b575b3aa6e49e75768)
- **Group management** — Export, import, history and local deletion have separate tabs. PDF statements show payments and shares by person. Map Excel or CSV columns and switch tabs without losing the import preview. [Group management](https://github.com/Tobael/fair-money/commit/5a66f201c3e998a948dc7e88e1ca29a13ec8346c)
- **History and security** — The group graph shows predecessors, concurrent changes and merges. The security guide illustrates encryption, authentication and decryption. [History and animations](https://github.com/Tobael/fair-money/commit/c3c9939c03c61e0d89bc4ad7e6eb9b7a82def0d8)
- **Installation and sync** — Mobile reminders offer installation where supported. The v3 notice stays dismissed. Stale tabs cannot write after identity replacement. The app reports missing records and retries synchronization. The relay limits WebSocket fragments and checks encodings. [Changes](https://github.com/Tobael/fair-money/commit/8c87b65d9dc57605d416c63e59a6e2d8c75bf0da)
- **Documentation** — The feature comparison links to sources and keeps checkmarks visible after the page loads. The footer links to the legal notice and privacy policy. [Comparison](https://github.com/Tobael/fair-money/commit/aca40543f8ffa99465e6af2cd0c00a4908fe59a7) · [Fix](https://github.com/Tobael/fair-money/commit/e1da22156217ee1d3b3d36b575b3aa6e49e75768) · [Legal pages](https://github.com/Tobael/fair-money/commit/79392e615b0d7984b7a369899b93539997d0ddd5)

## December 26, 2026 — v1.1.0 candidate

New file exports accept passwords from eight characters and show live feedback in the transfer panel. A one-time QR code transfers the encrypted snapshot to a phone through the relay.

Loading an invitation connects directly to the group relay. The join screen shows the address only when the relay differs from your default. Both onboarding and invitations now use shorter instructions and clearer keyboard focus.

Both invitation types now allow direct entry. This candidate uses authenticated invitation formats 9 and 10 and requires fresh test groups. CI now runs for every branch push. The project hosts branch previews with their own web app, relay and documentation. A merge removes the preview.

## December 23, 2026 — Protocol v3 candidate

The initial target was January 1, 2027. The candidate establishes ML-DSA-65 signing, independent ML-KEM-768 device credentials, mandatory possession proofs and direct membership through invitations, authenticated relay envelopes, confirmed inventory synchronization and encrypted identity snapshots. Implementation and release status are tracked in [issue #1](https://github.com/Tobael/fair-money/issues/1) and [PR #2](https://github.com/Tobael/fair-money/pull/2). See the [candidate verification record](manual-web-test-results.md).

The web app now validates data without dynamic JavaScript compilation. The web container removes the invalid IPv6 WebSocket source from its content security policy.

## Development milestones

Tags through v0.8.0 mark retrospective milestones on main. Dates refer to the original commits. Detailed historical change notes and review records are available in the [archived documentation in Git](https://github.com/Tobael/fair-money/blob/0c9412e759bb0e99ad3ba8eeea989de13263ee1f/docs/changelog.md).

| Tag | Date | Commit | Milestone |
| --- | --- | --- | --- |
| [v0.1.0](https://github.com/Tobael/fair-money/tree/v0.1.0) | 2026-02-13 | [1de6622](https://github.com/Tobael/fair-money/commit/1de6622) | Initial expense tracking |
| [v0.2.0](https://github.com/Tobael/fair-money/tree/v0.2.0) | 2026-02-21 | [80652ad](https://github.com/Tobael/fair-money/commit/80652ad) | Identity transfer and synchronization |
| [v0.3.0](https://github.com/Tobael/fair-money/tree/v0.3.0) | 2026-03-09 | [16a167f](https://github.com/Tobael/fair-money/commit/16a167f) | Settlement tracking |
| — | 2026-07-15 | [ed0c96e](https://github.com/Tobael/fair-money/commit/ed0c96e) | Concurrent signed operation graph |
| [v0.4.0](https://github.com/Tobael/fair-money/tree/v0.4.0) | 2026-07-17 | [1fc6107](https://github.com/Tobael/fair-money/commit/1fc6107) | Signed operation graph and responsive web app |
| [v0.5.0](https://github.com/Tobael/fair-money/tree/v0.5.0) | 2026-07-19 | [defe041](https://github.com/Tobael/fair-money/commit/defe041) | Relay quotas and admission controls |
| — | 2026-11-10 | [9ff3745](https://github.com/Tobael/fair-money/commit/9ff3745) | Deployment connectivity repair |
| [v0.6.0](https://github.com/Tobael/fair-money/tree/v0.6.0) | 2026-11-25 | [a9b9e2a](https://github.com/Tobael/fair-money/commit/a9b9e2a) | Multiple devices and history recovery |
| [v0.7.0](https://github.com/Tobael/fair-money/tree/v0.7.0) | 2026-12-19 | [d3cba15](https://github.com/Tobael/fair-money/commit/d3cba15) | Installable PWA and reusable invitations |
| [v0.8.0](https://github.com/Tobael/fair-money/tree/v0.8.0) | 2026-12-21 | [df93a51](https://github.com/Tobael/fair-money/commit/df93a51) | Mobile onboarding and messenger links |
| [v0.9.0](https://github.com/Tobael/fair-money/tree/v0.9.0) | 2026-12-21 | [3a59cae](https://github.com/Tobael/fair-money/commit/3a59cae2ca7c472e902527da3d05042a089a8032) | Settlement optimization and bilingual documentation |
| [v1.0.0-rc.1](https://github.com/Tobael/fair-money/tree/v1.0.0-rc.1) | 2026-12-21 | [a909082](https://github.com/Tobael/fair-money/commit/a909082400b7c4b0f116b905d45805f5955e23ba) | Expense splits, imports, settlements and archive |
| [v1.0.0-rc.2](https://github.com/Tobael/fair-money/tree/v1.0.0-rc.2) | 2026-12-21 | [2b06f3c](https://github.com/Tobael/fair-money/commit/2b06f3ccc063374b8a24a984d1fa21115f3bee16) | Automatic app updates |
| [v1.0.0](https://github.com/Tobael/fair-money/tree/v1.0.0) | 2026-12-21 | [f76262a](https://github.com/Tobael/fair-money/commit/f76262a39ff834568520cae3ac3bfa6a941311e4) | Device testing and release |
| [v1.0.1](https://github.com/Tobael/fair-money/tree/v1.0.1) | 2026-12-21 | [69e89f3](https://github.com/Tobael/fair-money/commit/69e89f38866ff01ee63be9a4ae6ca5748a0cce3c) | Fair Money branding and homepage |
| [v1.0.2](https://github.com/Tobael/fair-money/tree/v1.0.2) | 2026-12-21 | [cca99e7](https://github.com/Tobael/fair-money/commit/cca99e7cde353ea8999765835b8f926bcb4bb8f1) | Shared icon and local fonts |
| [v1.0.3](https://github.com/Tobael/fair-money/tree/v1.0.3) | 2026-12-21 | [bf2b4d8](https://github.com/Tobael/fair-money/commit/bf2b4d8206ae8540aeac6fe83a76f58fa0ff3649) | Icon cache refresh |
| [v1.0.4](https://github.com/Tobael/fair-money/tree/v1.0.4) | 2026-12-22 | [07909a5](https://github.com/Tobael/fair-money/commit/07909a5b43218362588abe7a0685de273203e030) | Security hardening and group key rotation |
| [v1.0.5](https://github.com/Tobael/fair-money/tree/v1.0.5) | 2026-12-22 | [d148ed3](https://github.com/Tobael/fair-money/commit/d148ed3b3bc27ced5b90ee4294ebdad67127f031) | Synchronization and settlement hardening |
