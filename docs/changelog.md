---
title: Changelog
description: Development milestones reconstructed from the Fair Money Git history.
---

# Changelog

Tags through v0.8.0 mark retrospective milestones on main. Dates refer to the original commits. Historical package versions remain unchanged.

| Tag | Date | Commit | Milestone |
| --- | --- | --- | --- |
| [v0.1.0](https://github.com/Tobael/fair-money/tree/v0.1.0) | 2026-02-13 | [1de6622](https://github.com/Tobael/fair-money/commit/1de6622) | Initial expense tracking |
| [v0.2.0](https://github.com/Tobael/fair-money/tree/v0.2.0) | 2026-02-21 | [80652ad](https://github.com/Tobael/fair-money/commit/80652ad) | Identity transfer and synchronization |
| [v0.3.0](https://github.com/Tobael/fair-money/tree/v0.3.0) | 2026-03-09 | [16a167f](https://github.com/Tobael/fair-money/commit/16a167f) | Settlement tracking |
| [v0.4.0](https://github.com/Tobael/fair-money/tree/v0.4.0) | 2026-07-17 | [1fc6107](https://github.com/Tobael/fair-money/commit/1fc6107) | Protocol v2 and responsive web app |
| [v0.5.0](https://github.com/Tobael/fair-money/tree/v0.5.0) | 2026-07-19 | [defe041](https://github.com/Tobael/fair-money/commit/defe041) | Relay quotas and admission controls |
| [v0.6.0](https://github.com/Tobael/fair-money/tree/v0.6.0) | 2026-11-25 | [a9b9e2a](https://github.com/Tobael/fair-money/commit/a9b9e2a) | Multiple devices and history recovery |
| [v0.7.0](https://github.com/Tobael/fair-money/tree/v0.7.0) | 2026-12-19 | [d3cba15](https://github.com/Tobael/fair-money/commit/d3cba15) | Installable PWA and reusable invitations |
| [v0.8.0](https://github.com/Tobael/fair-money/tree/v0.8.0) | 2026-12-21 | [df93a51](https://github.com/Tobael/fair-money/commit/df93a51) | Mobile onboarding and messenger links |

## Protocol v3 candidate — planned for January 1, 2027

Fresh identities and groups, ML-DSA-65 signing and independent ML-KEM-768 device credentials, mandatory possession proofs and creator approval, authenticated relay envelopes, confirmed inventory sync, and current encrypted identity snapshots. Retired protocol v2 formats are rejected. The separate candidate is tracked in [issue #1](https://github.com/Tobael/fair-money/issues/1).

## 2026-12-23 — Planned protocol cutover

January 1, 2027 is the target for a breaking protocol reset. Existing identities, groups, invitations and backups will be incompatible with the new app. The application now displays a notice in English and German. Follow [issue #1](https://github.com/Tobael/fair-money/issues/1) for progress.

## v1.0.5 — 2026-12-22

[Fair Money 1.0.5](https://github.com/Tobael/fair-money/tree/v1.0.5) addresses the security follow-up findings. Update all devices to apply the same settlement projection rules.

- Validate received operation sets in one causal pass and persist accepted records in an atomic batch. Invalid branches cannot force repeated validation of the valid history.
- Upload encrypted records in confirmed batches of up to 32. Retry only missing records after temporary upload rate limits.
- Cap settlement effects by causal and deterministically replayed outstanding balances, including in legacy groups. Retain excess payment claims in history and mark them as uncounted. Disputes and voids reverse counted claims without promoting rejected claims.
- Allow 1,024 concurrent relay WebSockets, at most ten per resolved source. Unauthenticated sockets expire within ten seconds, and authorized idle sockets within one minute at the default settings.

## v1.0.4 — 2026-12-22

[Fair Money 1.0.4](https://github.com/Tobael/fair-money/tree/v1.0.4) contains the security hardening for stability testing. Update all devices before using the new group-key epochs.

- Validate relay messages before processing, bound HTTP bodies, reads, buffered responses, connection counts and daily allocation. Expire empty reservations after one day and make disposable namespace type immutable.
- Exchange paginated operation inventories, fetch missing ciphertext by operation ID, and independently accept valid records. Bound proof-of-work and pagination, while retaining recovery from an empty relay.
- New targeted and reusable invitations use authenticated format 3, bound claim proofs and creator approval. Legacy invitations remain readable. New device registrations require proof of possession. Creator activation checkpoints anchor legacy authorization history. Independent ML-KEM-768 device credentials support group-key rotation. Member removal immediately cuts off write authority. The designated creator device distributes fresh group and relay secrets once every remaining claimed member has a credential. Epoch-aware synchronization preserves old history and recovers transition records from an empty relay.
- Keep concurrent expenses with colliding application IDs distinct, merge broad frontiers with bounded parent lists, use locale-independent ordering, limit monetary values and support recipient payment disputes. Signed membership removals and device revocations exclude unacknowledged financial operations.
- Strengthen identity backup encryption (format 3), retain import of previous backups, require relay consent before joining, and allow explicit CSV number format selection.
- Update Hono and the documentation build dependency domutils to patched versions.
- Restrict deployment to successful main-branch pushes from the project repository, pin actions, require a verified SSH host key, run containers unprivileged and supply application security headers.

The [cryptographic migration](design/15-cryptographic-agility.md) describes the implemented group-key epochs and remaining identity-wide credential limitations. The dedicated Traefik header policy is live. Cloudflare still overrides HSTS with `max-age=0`; the other public security headers are verified. The deployment pins the independently verified SSH host key and migrates existing SQLite ownership with a stopped-relay backup. External protocol and legal review remain outstanding.

## 2026-12-22 — Documentation

[How Fair Money protects your expenses](security.mdx) follows a shared bill from invitation to verified balances. The homepage and security guide share the same animation. Turn on **Show encryption details** at any point to follow the example byte by byte and see what happens if one bit changes. The navigation now leads directly from local development to the protocol reference. The documentation build uses parse5 8.1.1.

## v1.0.3 — 2026-12-21

New icon filenames prevent browsers and shared caches from reusing the old logo.

## v1.0.2 — 2026-12-21

The app and documentation share a euro padlock icon. The app uses the homepage palette and local system fonts, eliminating the request to Google Fonts.

## v1.0.1 — 2026-12-21

The app, packages and [repository](https://github.com/Tobael/fair-money) now share the Fair Money name. The [new homepage](https://tobael.github.io/fair-money/) introduces the guide with an interactive expense split. Data formats are unchanged.

## v1.0.0 — 2026-12-21

[Fair Money 1.0.0](https://github.com/Tobael/fair-money/tree/v1.0.0) ends the beta. Following [device testing](manual-web-test-results.md), the release retains the application logic of [RC.2](https://github.com/Tobael/fair-money/commit/2b06f3c).

### Expenses and settlements

1. **Settlements**. Detect concurrent payments, void mistakes and reopen disabled participant slots.
2. **Dashboard**. Personal totals by currency and a local archive with restore.
3. **Expense entry**. Repeat an earlier expense, reuse frequent inputs and check the split before saving.
4. **Split options**. Divide expenses equally, by exact amount, percentage or shares. Rounding preserves the total.
5. **Expense details**. Show the original entry, corrections and deletions in the history.
6. **Partial payments**. Groups show payment amounts, remaining balances and history.
7. **Search and categories**. Find expenses by text and combined filters.
8. **Currency and date**. Select an expense date and currency and use the correct precision.
9. **Share settlements**. Preview and export CSV without keys or invitation links.
10. **Splitwise import**. Preview data, map participants and detect duplicates before import.

### Groups and devices

- Invite people individually or share a reusable group link. Revoke either type and include people in expenses before they join.
- Launch the installed app offline and synchronize encrypted updates through a self-hostable relay. Transfer your identity and history to other devices with encrypted backups.
- Updates apply automatically and wait for navigation after interaction. Settings and the footer show the version and build.

### Compatibility and security

- Group, invitation and backup formats match RC.2. [Update older installations](flows/04-synchronization.md) on all devices before recording new entries.
- Independent cryptographic and protocol review remains outstanding.

## v1.0.0-rc.2 — 2026-12-21

[v1.0.0-rc.2](https://github.com/Tobael/fair-money/tree/v1.0.0-rc.2) is a release candidate. Group, invitation and backup formats are unchanged.

- The app applies [updates](flows/04-synchronization.md) automatically. After an interaction it waits until navigation.
- Form fields keep visible labels. The empty dashboard shows each action once. Search, filters and sorting share one expandable section.
- The outstanding balance warning appears only when someone tries to disable a participant.

## v1.0.0-rc.1 — 2026-12-21

[v1.0.0-rc.1](https://github.com/Tobael/fair-money/tree/v1.0.0-rc.1) is a release candidate. Update every device in a group before use. Older clients cannot read new expense fields, payment voids or reopened slots. Existing valid v2 histories, invitations and backups remain readable.

- Settings, the footer and HTML source identify the version and build. **Force reload** activates an update. Older installations can use the [update page](https://money.betz.coffee/reload.html).
- Expense entry supports dates, currencies, categories, repeat entry and previews for amounts, percentages and shares. Search and filters respect the selected date range. Removed entries retain their history.
- Original payers can void incorrect payment records. Group creators can reopen disabled slots for fresh invitations. Free slots no longer allow an unknown device to record expenses.
- The [guide](flows/03-adding-expense.md) covers settlement previews, CSV export and reviewed Splitwise import with duplicate detection.
- The dashboard shows what you owe, what others owe you and the net balance per currency. A notice identifies incomplete totals when group history is unavailable.
- Archive and restore groups on this device. Archived groups stay in totals and sync. After import they return to the main list.
- Enter the amount actually paid and review the remainder and payment history. Parallel payments are flagged for review. Outstanding balances on disabled slots remain visible without blocking suggestions between active participants.

## v0.9.0 Beta — 2026-12-21

- Settings and relay health report their package versions. The [product version](https://github.com/Tobael/fair-money/tree/v0.9.0) is independent of protocol and backup formats.
- The app compares two settlement plans and prefers fewer payments. It checks outstanding amounts per currency before recording payments, keeps participants with open balances active and explains blocked payments.
- Added German documentation, language switching and search alongside the English guide.
- The app and recovery tool now create backups through the same validated snapshot writer. The tool recognizes a current backup and directs you to import it in the app. When importing an older access-only backup, the app links to recovery instructions. Existing backups and invitations keep their formats.
- The [recovery guide](identity-export-recovery.md) explains when an older file needs relay history and how to identify a current backup. Fixed the invite sequence diagram, updated the relay retention guidance and separated device revocation from subsequent sync checks in the [manual test plan](manual-web-test-plan.md).

## December 21, 2026 — Mobile installation guidance and invitation handling

Deployed for pre-release testing in [df93a51](https://github.com/Tobael/fair-money/commit/df93a51).

- Fair Money shows platform-specific installation instructions on iOS, iPadOS and Android. Desktop installation uses the browser’s controls.
- Invitation screens keep the complete link available for manual copying when clipboard or storage access fails. Switching invitations discards late previews from earlier links.
- Likely embedded mobile browsers show instructions for switching to Safari, Chrome or the installed app. Messenger previews use the Fair Money logo and generic joining instructions.
- Onboarding checks IndexedDB writes before creating a new identity. Language and relay changes still apply until reload when the browser blocks preference storage.
- Navigation labels use a single arrow icon in both languages.

## December 19, 2026 — Invitation reliability, installable web app and cryptographic agility

The [December 19 candidate](https://github.com/Tobael/fair-money/commit/d3cba15) builds on the [stability build](https://github.com/Tobael/fair-money/commit/4e3eb91), [documentation portal](https://github.com/Tobael/fair-money/commit/bdd66be) and [guided reading path](https://github.com/Tobael/fair-money/commit/86946a6). Physical messenger and browser checks and external cryptographic review remain pending. The [manual web release record](manual-web-test-results.md) tracks physical-device verification.

### Added

- ML-DSA-65 signing for newly generated identities and devices, with mixed Ed25519 and ML-DSA histories supported by the same authorization rules.
- A device signing-key upgrade that atomically authorizes the successor device, revokes the existing device, and preserves the root identity and local group history.
- Versioned AES-256-GCM relay envelopes for newly created namespaces, binding the group ID and operation ID as authenticated data.
- Deterministic interoperability fixtures for compact invitations, the versioned relay envelope, and ML-DSA operations.
- Installable PWA with standalone display, app icons and static versioned offline cache. Storage persistence requests and status are available in Settings, along with installation and identity backup guidance. New arrivals see the main URL after joining and on the dashboard. The onboarding and installation prompts recommend installing the app and support the browser installation dialog where available.
- Docusaurus documentation portal with a guided user journey, architecture walkthrough, local search, Mermaid diagrams, and this reconstructed changelog.

### Changed

- The product targets browser and installed PWA contexts, with Home Screen installation as the iOS distribution path.
- Open group invitations can be shared in a chat and authorize multiple distinct identities to claim eligible places. New reusable links use authenticated compact format 2 and a bound ML-DSA-65 capability proof without publishing the reusable signing seed. The creator can revoke open links even when all places are occupied. Earlier single-use invitations retain their signed meaning.
- New invitations use compact CBOR encrypted with AES-256-GCM. Representative targeted and generic links measure 417 and 395 characters, compared with 805 and 745 characters using the previous format. Previously issued protocol-v2 JSON links remain readable.
- Settings report the active identity and device signing algorithms. New device enrollments can use ML-DSA-65 under an existing Ed25519 root.
- The Fair Money web route was switched to direct, rate-limited Traefik routing with the Cloudflare peer check retained. Its dedicated Anubis container was removed on December 19.
- Consolidated the application and documentation sources on main, with GitHub Pages publishing from main. CI and application containers use Node.js 24 LTS.
- Updated dependencies following a new security audit, including `ws` 8.23.4 for the relay.

### Fixed

- The invitation fragment is preserved when a new user completes onboarding or imports an identity. A missing decryption key now has its own localized error, with instructions to paste the original complete link.
- The join field disables capitalization, autocorrection, and spell-checking for invite references. It shows the full URL and identifies the current local identity.
- Revoked, consumed, unavailable-slot and missing-history invitations are diagnosed before confirmation and localized. Reopening an invitation with an existing group identity resumes device authorization if needed instead of consuming it again.
- Overlapping relay namespace admission challenges are coalesced so duplicate history responses cannot interfere with the publication read barrier.

Root credential rotation, ML-KEM key distribution, and group-key epochs remain planned. See [Cryptographic agility](design/15-cryptographic-agility.md).

## November 25, 2026 — Multi-device synchronization and expense overview

### Added

- Password-encrypted identity transfer format 3 includes validated local group histories and access, so imported groups work offline immediately. Enrolled devices discover later groups through an encrypted identity-private directory.
- Identity-wide device registration and revocation, with synchronization of device decisions across existing and newly discovered groups.
- Expense totals per currency, newest/oldest sorting, and grouping expenses by payer.
- A standalone recovery tool for earlier access-only identity exports that retrieves available relay histories and creates a current encrypted snapshot.

### Fixed

- Republish retained operations after incomplete reads, allowing a complete member to rebuild a pruned or replaced relay.
- Bound relay handshake and read failures, validate pagination, and detect dropped publication. Independent groups continue to synchronize when the directory or another group's relay is unavailable.
- Suppress locally deleted groups after rediscovery, validate imported snapshots before atomic replacement, and reject conflicting group access.
- Remove synchronization logs exposing sensitive protocol material and harden Cloudflare peer verification before using visitor IP headers. The web frontend was placed behind Anubis at this milestone, which was subsequently removed in December.
- Updated dependencies following the deployment security audit.

**Source commits**  [multi-device sync](https://github.com/Tobael/fair-money/commit/87175d2), [proxy hardening](https://github.com/Tobael/fair-money/commit/1a741dd), [Anubis integration](https://github.com/Tobael/fair-money/commit/69bd505), [merge](https://github.com/Tobael/fair-money/commit/fd60d65), [dependency update](https://github.com/Tobael/fair-money/commit/a9fc8aa), [expenses and recovery](https://github.com/Tobael/fair-money/commit/a9b9e2a).

## November 10, 2026 — Deployment repair

- Fixed WireGuard configuration access on Ubuntu 26.04 runners so the deployment job could establish its connection.

**Source commits**  [9ff3745](https://github.com/Tobael/fair-money/commit/9ff3745).

## July 19, 2026 — Relay abuse protections

### Added

- Limits for encrypted operation size, per-group and total byte use, namespace counts, connection counts, and per-source upload and publish rates.
- Configurable proof-of-work admission for unknown relay namespaces, bound to the opaque group identifier and capability.
- Optional authenticated storage statistics and targeted namespace deletion and denylisting for relay operators.
- Physical web release test record covering identity persistence, invitations, expense corrections, settlement, offline behavior, transfer, and messenger links.

### Changed

- Deployment supplies the complete relay environment configuration and administration token together. Relay quota and admission settings remain configurable for self-hosters.

**Source commits**  [storage limits](https://github.com/Tobael/fair-money/commit/4f4886d), [rate limits](https://github.com/Tobael/fair-money/commit/cc2aad2), [administration](https://github.com/Tobael/fair-money/commit/e410047), [deployment secret](https://github.com/Tobael/fair-money/commit/4ef1f4b), [relay settings](https://github.com/Tobael/fair-money/commit/2bb9c2a), [admission proof](https://github.com/Tobael/fair-money/commit/60c58a3), [release record](https://github.com/Tobael/fair-money/commit/defe041).

## July 16–17, 2026 — Web interface and platform boundaries

- Adopted shadcn/ui and Tailwind CSS for responsive group pages, expenses, settings, onboarding, app shell and public pages. Improved mobile participant controls and split the web routes into smaller production chunks.
- Added relay selection, connectivity, locale, lifecycle, sharing, file-download, and device metadata platform adapters, with tested browser implementations.
- Unified password-encrypted identity import and export workflows. Removed the experimental QR flow that embedded the complete identity package. Added disposable, single-use encrypted relay namespaces for future compact handoffs.
- Removed superseded protocol-v1 runtime paths, components, styles, and core implementation. Replaced browser confirmation prompts with application confirmation components.
- Fixed relay routing, IPv4 health checks, namespace bootstrap, and reuse of relay native dependencies in the container build.

**Source commits**  [relay routing](https://github.com/Tobael/fair-money/commit/38b9d4d), [bootstrap and UI](https://github.com/Tobael/fair-money/commit/75fc64d), [responsive interface](https://github.com/Tobael/fair-money/commit/5134a9c), [legacy web removal](https://github.com/Tobael/fair-money/commit/8a642d0), [legacy core removal](https://github.com/Tobael/fair-money/commit/9fb5339), [route splitting](https://github.com/Tobael/fair-money/commit/7860448), [QR removal](https://github.com/Tobael/fair-money/commit/1c31dcb), [disposable namespaces](https://github.com/Tobael/fair-money/commit/3d4053c), [adapter and UI sequence](https://github.com/Tobael/fair-money/compare/3d4053c...2eed7b1), [container dependencies](https://github.com/Tobael/fair-money/commit/1fc6107).

## July 15, 2026 — Protocol v2 re-architecture

### Added

- A concurrent operation graph with signed, content-addressed operations, deterministic validation and projection, along with canonical encoding and conflict test vectors.
- Stable participant slots, including unclaimed participants, targeted and generic single-use invitations, signed claims and revocation.
- Immutable expense corrections and voids, multi-currency balances, settlement operations, and participant administration.
- Durable IndexedDB operation-set storage and separate group-access material. Browser platform boundaries support the shared web client architecture.
- Independently self-hostable relays with opaque namespace capabilities, operation-ID deduplication, cursor pagination, and encrypted set exchange.

### Removed and fixed

- Removed social and threshold recovery ceremonies and the old concurrent-unsafe linear ledger design. Password-encrypted identity transfer was retained.
- Fixed false device revocation during onboarding and established the CI baseline with protocol and relay tests, lint, builds, and container checks.

**Source commits**  [protocol v2 re-architecture](https://github.com/Tobael/fair-money/commit/ed0c96e), [onboarding fix](https://github.com/Tobael/fair-money/commit/9773dfc).

## March 8–9, 2026 — Early identity management and settlements

Historical, pre-v2 development.

- Added name editing and member rename propagation, and experimented with self-authorized root-key transitions in the original ledger.
- Recorded settlements separately from ordinary expense totals.
- Refined onboarding and identity import handling.

**Source commits**  [identity and rename changes](https://github.com/Tobael/fair-money/commit/998cc01), [settlements](https://github.com/Tobael/fair-money/commit/9a7b114), [identity import follow-up](https://github.com/Tobael/fair-money/commit/16a167f).

## February 19–21, 2026 — Early synchronization fixes

Historical, pre-v2 development.

- Added connection status feedback and refined relay synchronization, duplicate handling, and group deletion/leave behavior.
- Improved automatic device authorization, group refresh, identity import, and currency handling in the original group model.

**Source commits**  [connection status](https://github.com/Tobael/fair-money/commit/5bc0454), [group lifecycle and sync](https://github.com/Tobael/fair-money/commit/5adfb1a), [authorization series](https://github.com/Tobael/fair-money/compare/5adfb1a...02c1ef7), [identity fixes](https://github.com/Tobael/fair-money/compare/02c1ef7...80652ad).

## February 14–16, 2026 — Fair Money branding and early identity portability

Historical, pre-v2 development.

- Introduced the Fair Money name, introduced brand assets, and added privacy and legal pages.
- Introduced early encrypted identity file export/import, dedicated import/export components, and experimental device transfer via QR. The full-package QR and recovery ceremonies were later replaced or removed during the protocol-v2 migration.
- Introduced early personal-device group synchronization, and refined responsive forms, group loading, access-denied states, and camera handling.

**Source commits**  [identity export](https://github.com/Tobael/fair-money/commit/4a873fa), [branding](https://github.com/Tobael/fair-money/compare/d731790...88250cd), [group access handling](https://github.com/Tobael/fair-money/commit/b6778de), [responsive layout](https://github.com/Tobael/fair-money/commit/22b7671), [identity transfer](https://github.com/Tobael/fair-money/commit/f92e5ca), [device group sync](https://github.com/Tobael/fair-money/commit/77403fa), [camera handling](https://github.com/Tobael/fair-money/commit/9e3c489).

## February 13, 2026 — Initial project

- Established the TypeScript core, React web client, SQLite relay and deployment configuration, with local identities, encrypted group synchronization, expense balances and invitation-based joining.
- Included the original signed ledger, relay and experimental peer-to-peer transports, and unit and integration test foundations. The original protocol was superseded by v2 in July.
- Adjusted the deployment setup, relay database initialization, and browser join and group creation flows during the initial deployment attempts.

**Source commits**  [first commit](https://github.com/Tobael/fair-money/commit/580867f), [deployment sequence](https://github.com/Tobael/fair-money/compare/580867f...1de6622).

The [complete commit history](https://github.com/Tobael/fair-money/commits/main/) contains the individual development commits, intermediate fixes, and merges.
