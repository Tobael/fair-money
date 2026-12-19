# Fair Money Product and Re-architecture Plan

> Status: approved direction and implementation handoff
>
> Last updated: 2026-12-19

This document tracks the intended architecture, completed migration slices and remaining decisions. The [roadmap](08-roadmap.md) summarizes the sequence. Tauri will host the shared React frontend after the web protocol and platform boundaries stabilize.

The application has never been deployed to production. Backward compatibility with v1 code, development storage, APIs, or signed history is explicitly not required. Delete superseded implementations and tests as soon as their v2 replacement is connected; do not add or retain migration shims.

## 1. Product goals

Fair Money is intended to be an open-source, privacy-first expense and debt tracker with:

- A fully functional web application.
- Native iOS, Android, and desktop applications built from the same React frontend, preferably with Tauri 2.
- End-to-end encrypted group data.
- Offline operation and later synchronization.
- Relay servers that anybody can self-host.
- Groups whose participants can be created before those people join.
- Both targeted invitations for a specific participant identity/slot and generic invitations whose recipient chooses a currently unclaimed slot.
- A way for the group creator to revoke and reissue a lost invitation for an unclaimed identity.
- Immutable, auditable editing and voiding of expenses/debts.
- No social identity-recovery ceremony.

The product must not require a central account service. A canonical static link domain may be used to support iOS Universal Links, but it must not store invite contents or prevent use of a self-hosted relay.

## 2. Why a native application is needed

Links opened from Messenger, WhatsApp, and similar applications may run inside an embedded iOS browser. That browser can have storage isolated from Safari and from other embedded browsers. Consequently, a web identity stored in `localStorage` or IndexedDB is not reliably available when an invite is opened.

No web framework can make unrelated iOS browser containers share storage. The solution is an installed application with:

- App-owned persistent identity storage.
- iOS Universal Links and Android App Links.
- A normal HTTPS fallback for users without the app.

Tauri does not replace the web application. It packages the existing web frontend and supplies native capabilities.

```mermaid
flowchart TD
    React[Shared React application]
    React --> Web[Web build]
    Web --> IndexedDB[IndexedDB ledger storage]
    Web --> BrowserIdentity[Browser identity storage]
    React --> Tauri[Tauri build]
    Tauri --> Mobile[iOS and Android]
    Tauri --> Desktop[macOS, Windows, and Linux]
    Tauri --> SQLite[SQLite ledger storage]
    Tauri --> SecureStore[OS-backed secret storage]
    Tauri --> DeepLinks[Universal and App Links]
```

## 3. Target repository architecture

The eventual package boundaries should be:

```mermaid
flowchart LR
    Protocol[protocol: schemas and authorization]
    Core[core: projections and commands]
    WebStorage[storage-web: IndexedDB]
    TauriStorage[storage-tauri: SQL and secrets]
    Relay[relay: encrypted transport]
    UI[web: shared React UI]
    Native[src-tauri: native host]
    UI --> Core
    Core --> Protocol
    UI --> WebStorage
    Native --> UI
    Native --> TauriStorage
    Core --> Relay
```

This can be reached incrementally. Do not move files merely to match this tree before interfaces and tests exist.

### Required platform interfaces

At minimum, remove direct browser API access from business logic behind these interfaces:

```ts
interface IdentityStore {
  load(): Promise<Identity | null>;
  save(identity: Identity): Promise<void>;
  clear(): Promise<void>;
}

interface LedgerStore {
  append(groupId: GroupId, operation: Operation): Promise<void>;
  get(groupId: GroupId): Promise<Operation[]>;
  deleteLocalGroup(groupId: GroupId): Promise<void>;
}

interface LinkReceiver {
  getInitialUrl(): Promise<string | null>;
  subscribe(handler: (url: string) => void): () => void;
}
```

Browser and Tauri implementations must pass the same contract tests.

## 4. Invitation and deep-link architecture

Use a normal HTTPS link as the canonical invitation:

`https://join.fairmoney.example/invite/<opaque-or-encrypted-token>`

When the application is installed, the operating system opens that URL in Fair Money. Otherwise it opens the web join page.

The join-domain server should be static. The token may contain or resolve encrypted metadata including the selected relay URL. It must not require the canonical Fair Money relay.

Protocol v2 issues `https://join.example/invite/1.<ciphertext>#key=<decryption-key>`. The path contains AES-256-GCM encrypted CBOR and the fragment contains its random key. URL fragments are not sent in HTTP requests, so the static join host cannot decrypt the relay URL, group secret, participant slot, or claim capability. Applications must preserve the complete URL, including its fragment. Previously issued unversioned encrypted JSON URLs remain readable.

An invite carries an opaque group capability, relay URL, claim capability, expiration, and authentication data. A targeted invite also carries its fixed participant-slot ID. A generic invite carries no fixed slot; after loading current group history, the recipient chooses one still-unclaimed slot and binds the single-use capability to that choice in the signed claim operation.

The landing page must offer:

- Open in Fair Money.
- Install the native application.
- Copy the invitation code.
- Continue in the web application.
- A warning that an embedded browser may have an isolated identity.

A custom scheme such as `fairmoney://invite/...` may be a secondary fallback, not the primary link. HTTPS Universal Links/App Links are domain-verified and provide the correct no-app fallback.

## 5. Participant-slot membership model

The protocol-v2 membership model represents people as stable participant slots. An unclaimed slot can participate in expenses before its owner joins.

```ts
interface ParticipantSlot {
  participantId: string;
  displayName: string;
  status: 'unclaimed' | 'claimed' | 'disabled';
  claimedRootPublicKey?: PublicKey;
  createdBy: ParticipantId;
}
```

Expenses reference `participantId`, never a root public key. This allows the creator to add Alice, Bob, and Charlie and enter shared expenses before they install or open the application.

### Claim flow

1. The creator creates an unclaimed participant slot.
2. The creator issues a single-use claim capability for that slot, with optional advisory expiry metadata.
3. The recipient opens the invite in the native or web client.
4. The recipient sees the identity/slot the invite targets.
5. The recipient confirms the choice and binds their locally generated root public key to the slot.
6. The claim capability becomes consumed and cannot be replayed.

For a generic invite, the creator issues a capability with `any-unclaimed-slot` scope. After loading and validating group history, the recipient chooses one currently unclaimed participant slot. The signed claim names that slot. The first valid claim consumes the capability regardless of which slot was selected, and concurrent claims resolve deterministically.

The creator must never generate or retain another participant's private key.

### Lost invite

For an unclaimed slot, the creator can revoke all outstanding claim capabilities and issue another link for the same participant ID.

For an already claimed but lost identity, do not silently “recover” its key. A creator-authorized slot reset/reassignment may be supported as an explicit, auditable administrative action. The UI must warn that this transfers control of that participant slot.

### Authorization decision

Only the group creator should initially be allowed to create participant slots, issue or revoke targeted or generic invites, reset a slot, and remove another participant. This can later become a role/permission system, but the first protocol version should not leave authority implicit.

## 6. Ledger/operation redesign

The protocol-v2 signed operation DAG replaces the former linear ledger and supports concurrent offline writers. Peers can produce operations with the same parent, and deterministic replay preserves valid concurrent branches. The [protocol specification](../protocol/v2/README.md) defines the encoding, authorization and conflict rules.

Implemented operations:

- `GroupCreated`
- `ParticipantSlotCreated`
- `ParticipantSlotRenamed`
- `ClaimCapabilityIssued`
- `ClaimCapabilityRevoked`
- `ParticipantSlotClaimed`
- `ParticipantSlotReset`
- `ParticipantSlotDisabled`
- `ExpenseCreated`
- `ExpenseCorrected`
- `ExpenseVoided`
- `SettlementCreated`
- `DeviceAuthorized`
- `DeviceRevoked`

Every operation needs:

- Protocol version.
- Globally unique operation ID derived from canonical content.
- Group ID or opaque group namespace.
- Parent/frontier references.
- Lamport clock or equivalent deterministic ordering metadata.
- Actor public key and signature.
- Typed payload validated at the trust boundary.
- Explicit authorization rule.

Do not describe this as a blockchain unless the implementation truly provides blockchain consensus. “Signed, tamper-evident operation history” is more accurate.

## 7. Expense/debt editing

Entries remain immutable. Editing is one `ExpenseCorrection`/`ExpenseCorrected` operation referencing the stable original expense and containing complete replacement data. Voiding is a separate tombstone operation.

The active protocol-v2 runtime now provides:

- `GroupServiceV2.correctExpense()` creates one signed correction operation.
- The React edit form is v2-only and never performs void-then-create.
- The expense feed displays effective expenses and hides voided entries.
- Expense cards expose an Edit action.
- Core tests cover the manager correction path.

Current validation baseline:

- 86 core tests pass, including protocol vectors, legacy compatibility, compact invites, mixed signing suites and overlapping relay admission challenges.
- 30 relay tests pass, including targeted and generic claims, encrypted identity discovery, admission, pagination, edit and revocation integration.
- 50 web tests pass, including offline transfer, atomic identity storage, device signing-key upgrade, automatic group discovery, pruning recovery and device-wide revocation.
- The Node.js 24 web and relay containers built and passed a local health check. An isolated Chromium smoke test created a new identity from a compact invitation, preserved its fragment through onboarding, claimed a group created with an Ed25519 root, and converged through the relay. The physical-device checklist remains pending.
- Full workspace lint passes.
- Full production build passes.
- `better-sqlite3` is upgraded to 12.11.1 for Node 26 compatibility.

The current production build completes without the earlier large-chunk and mixed identity-export loading warnings.

Remaining edit work:

- Confirm the provisional expense correction authorization policy. The signed group configuration already supports collaborative, creator-only and expense-author rules.
- Show correction history/audit information.
- Add browser-level tests covering edit, sync, reload, and another peer.

## 8. Remove recovery

Remove the social recovery feature rather than building further on it:

- [x] `RecoveryManager`
- [x] Threshold `RootKeyRotation` and recovery co-signature operations
- [x] Recovery UI and routes
- [x] Recovery tests

Do not conflate recovery with portability. A later product decision must distinguish:

- Moving an identity to another owned device.
- Backing up/exporting an identity.
- Administratively reassigning a participant slot after identity loss.

The product preserves intentional identity transfer, device enrollment, device revocation, and identity export/import. Self-authorized root rotation remains planned as part of the [cryptographic agility migration](15-cryptographic-agility.md).

## 9. Relay requirements

Anybody must be able to host a relay from documented source or container images. Clients must be able to select a relay, and an invite must carry the relay location without exposing plaintext group data.

The relay is untrusted but still must defend its availability:

- Never receive group plaintext or encryption keys.
- Require an opaque group capability or signed request before reads/writes.
- Deduplicate by authenticated operation ID, not `(group, Lamport clock, sender)`.
- Apply message-size, group-size, connection, and rate limits.
- Validate envelope shape before persistence.
- Prevent arbitrary subscription to guessed group IDs.
- Support idempotent publication and pagination.
- Document retention, pruning, backups, observability, and upgrade behavior.
- Provide health/readiness endpoints and Docker Compose examples.

Protocol-v2 encrypted invitation packages are created by clients. Signed claim operations define invitation authorization and relays hold no invitation records.

## 10. Security invariants

Future changes must preserve these invariants:

1. Relay operators cannot read group contents.
2. Private identity keys never appear in invite links or relay data.
3. A participant claim capability is scoped to one group and one successful claim. A targeted capability fixes the slot; a generic capability lets its bearer choose an unclaimed slot.
4. Claims after a causally known revocation or consumption are invalid. Concurrent claims resolve deterministically. Wall-clock expiry is advisory because offline peers have no trusted deterministic clock.
5. Reissuing an invite does not change historical participant IDs or balances.
6. All network data is schema-validated before domain processing.
7. All operations are authenticated and authorization is deterministic.
8. A malicious relay can delay or omit operations but cannot forge valid ones.
9. Web and native clients derive identical state from the same valid operation set.
10. Secrets are never written to normal logs.

## 11. Migration phases

### Phase A — Stabilize the existing application

- [x] Keep the atomic expense correction slice.
- [x] Fix the existing lint failures.
- [x] Upgrade `better-sqlite3` and restore relay test execution.
- [x] Add CI for test, build, lint, and relay container smoke tests.
- [x] Remove noisy public-key and protocol logging from active sync and relay paths.
- [x] Add structural schema validation to persisted-ledger and relay sync ingress.
- [x] Rewrite the design and flow documents to protocol v2 terminology and Mermaid-only diagrams.

Exit criterion: clean CI and a reproducible baseline before protocol migration.

### Phase B — Introduce platform adapters

- [x] Extract identity and ledger storage interfaces.
- [x] Implement durable IndexedDB ledger and group-state storage for web.
- [x] Stop treating `localStorage` as the primary ledger store; the temporary legacy-ledger migration was subsequently deleted.
- [x] Add an IndexedDB adapter contract test covering entries, ordering, state, identities, isolation, and deletion.
- [x] Move active identity persistence from `localStorage` to the identity storage interface; the temporary legacy-identity migration was subsequently deleted.
- [x] Replace the combined v1 ledger/identity IndexedDB adapter with a dedicated identity-only store and contract test.
- Add parity/contract tests for future Tauri storage implementations.
- [x] Extract invitation reception behind `LinkReceiver` and support canonical `/invite/<token>` web routes.
- [x] Preserve the invitation fragment key when returning from identity creation or import to the web join route; cover the redirect and link extraction with regression tests. On 2026-12-19, the earlier deployed onboarding bundle still omitted the fragment. The fix is included in the stability-testing candidate; physical iOS browser verification remains pending.
- [x] Distinguish a missing invitation fragment key from an unverifiable encrypted invitation, offer full-link paste instructions, and test targeted and generic encrypted invites through the web onboarding redirect.
- [x] Replace the Fair Money Anubis challenge with direct, rate-limited Traefik routing in the homelab configuration to prevent fragment disclosure in challenge requests. Live cutover verified on 2026-12-19 with direct frontend and asset responses, rejection of direct origin access, and removal of the dedicated Anubis container. See [Traefik security](../traefik-security.md).
- [x] Extract device metadata, relay preferences, synchronization lifecycle, connectivity state, and text sharing behind tested browser platform adapters.

Exit criterion: the browser behaves exactly as before through adapters and survives reload/offline use.

### Phase C — Specify protocol v2

- [x] Write the initial canonical operation schema and authorization table.
- [x] Define the operation DAG/frontier and deterministic replay.
- [x] Define participant slots and targeted claim capabilities.
- [x] Define creator permissions, slot reset, edits, voids, and settlements; reset and edit authority remain explicitly provisional product decisions.
- [x] Publish and execute a JSON test vector for canonical encoding, operation hashes, and signatures.
- [x] Publish deterministic projection and conflict-resolution vectors for concurrent claims, corrections, and voids.
- [x] Define a clean v2-only boundary: v1 history and storage are unsupported and require no migration.

The normative draft and machine-readable artifacts live in [the protocol specification](../protocol/v2/README.md). The vectors are exercised by the Phase D projector. The two provisional authorization policies still require confirmation.

Exit criterion: two independent implementations could produce identical hashes and state from the specification.

### Phase D — Implement protocol v2 in TypeScript

- [x] Introduce strict protocol-v2 operation types, schemas, construction, hashing, signing, and verification while replacement work proceeds.
- [x] Add a v2-only durable operation-set storage contract and isolated IndexedDB implementation without legacy migration.
- [x] Add a storage-backed v2 group service for validated local commands, targeted invite reissue/claim, remote operation acceptance, projection, and deletion.
- [x] Add platform storage for randomly generated group encryption secrets and relay capabilities; never derive them from public group IDs.
- [x] Connect v2 group creation, durable reload, dashboard summaries, read-only detail projection, and deletion to the active web context.
- [x] Connect creator-defined participant slots and targeted lost-invite replacement to the active v2 group page.
- [x] Connect participant management, targeted and generic invitations, expenses, corrections, settlements, and periodic per-group v2 relay synchronization to the active web UI.
- [x] Delete the superseded v1 web runtime, deterministic personal-device groups, legacy synchronizer, combined ledger adapter, utilities, and tests after connecting the v2 paths.
- [x] Delete the superseded v1 core ledger, GroupManager, invite token, storage, schema, balance projection, SyncManager, serialization helpers, public exports, and tests.
- [x] Implement cryptographic DAG-set validation, deterministic replay ordering, expense/claim projections, and conflict-vector tests.
- [x] Implement causal membership authorization for creator administration, targeted capabilities, claims, and device ownership.
- [x] Implement causal expense/settlement authorization with an explicit configurable edit policy.
- [x] Implement complete participant/group projections including capabilities, devices, expenses, settlements, balances, and DAG frontier.
- [x] Enforce reset epochs for claim capabilities and permanent device-key revocation.
- [x] Add validated command construction for group roots, DAG-frontier appends, and secret-backed claim capability issuance.
- [x] Add typed commands for devices, participant slots, claims, expenses, corrections, voids, settlements, and revocations.
- [x] Add a strictly validated encrypted v2 invitation package with ciphertext in the HTTPS path and its key in the fragment.
- [x] Add one validated command that atomically returns the signed capability issue and its matching encrypted invite URL.
- [x] Implement creator-defined participant slots.
- [x] Implement targeted, revocable, single-use invitation links.
- [x] Implement generic, revocable, single-use invitation capabilities and creator-side links that let the recipient choose one currently unclaimed participant slot.
- [x] Connect targeted confirmation, generic-invite slot selection, signed claiming, device authorization, and missing-history handling to the active join UI.
- [x] Connect v2 expense creation, participant-ID splits, immutable corrections, voids, projection, balances, and relay republication to the active web UI.
- [x] Delete the legacy ledger construction and correction fallback from the active expense editor; it now accepts only protocol-v2 groups and uses localized save states.
- [x] Delete legacy group-detail, linear-chain visualization, device-revocation, member-rename, and personal-group fallbacks from the active GroupDetail and Settings pages.
- [x] Make custom expense splits start from equal shares, allow participants to be included or excluded by clicking them, redistribute across the remaining participants, and keep every included share directly editable.
- [x] Connect deterministic per-currency settlement suggestions and payer-signed settlement operations to the active v2 group UI.
- [x] Connect creator-authorized participant rename, disable, and explicit lost-identity slot reassignment to the active v2 group UI.
- [x] Connect v2 authorized-device aggregation and owner-signed device revocation to settings while retaining transfer/export support.
- [x] Replace access-only identity exports with transfer format 3 containing the root identity, per-group access, and complete retained protocol-v2 histories; imports validate the full snapshot before atomically replacing identity, directory, and group storage and authorize a fresh device key locally, so both sessions work offline. See [multi-device behavior and limitations](11-multi-device-sync.md).
- [x] Document a [standalone recovery tool](../identity-export-recovery.md) that retrieves and validates available relay histories for access-only exports and writes a current encrypted snapshot outside the app.
- [x] Implement encrypted identity-private group discovery and a monotonic device registry, so enrolled sessions automatically receive later groups without another export. Keep the directory out of the product group list and preserve explicit local deletion.
- [x] Retain access-only groups in synchronization retries; use device signatures for normal administration and revocation, show revoked current-device status, and keep local edits/revocations successful when publication is unavailable.
- [x] Delete the legacy invite-token and member-add fallback from the active join route; the web application now accepts only encrypted v2 invitations.
- [x] Keep recovery operations out of v2; identity transfer and device sharing remain supported portability flows.
- [x] Issue compact, versioned CBOR invitations with AES-256-GCM, preserving the original v2 JSON invite read path.
- [x] Add versioned ML-DSA-65 signatures for new identities and devices, preserve Ed25519 histories, and verify mixed signing suites through the same authorization and projection path.
- [x] Allow the owner of an existing identity to upgrade the current device signing key to ML-DSA-65 atomically, retaining root ownership, revoking the old device key, and preserving group history.
- [x] Pin an authenticated AES-256-GCM envelope format for newly created namespaces and preserve existing relay ciphertext access.
- Implement authenticated migration of existing identity credentials, stable identity IDs, checkpoint-based retirement of old signing suites, ML-KEM-768 recipient key distribution, and group key epochs. See [cryptographic agility](15-cryptographic-agility.md) for the next migration slices and current limitations.

Exit criterion: complete local group lifecycle and property tests pass without networking.

### Phase E — Harden and version relay sync

- [x] Introduce authenticated opaque group capabilities for reads, writes, and subscriptions.
- [x] Change persistence/deduplication to operation IDs and remove relay Lamport/sender metadata.
- [x] Add bounded cursor pagination and adversarial capability tests.
- [x] Delete the unused libp2p/WebRTC, signaling, and composite-transport implementation.
- [x] Document the self-hosted relay contract, deployment, configuration, backup, retention, and upgrades.
- [x] Implement bidirectional reconnect anti-entropy: fetch remote operations and idempotently republish every locally retained group operation, even when remote history has missing parents. Perform a validating read after publication.
- [x] Bound relay handshakes, reject disconnected publication and invalid wire responses, enforce advancing pagination, and sync independent group relays despite directory failure.
- [x] Detect synchronization blocked by missing history and show that another group member with the required history needs to come online.
- [x] Test recovery from an empty/replaced relay using only one member's durable local operation set.
- [x] Verify two clients converge deterministically after offline concurrent writes arrive in opposite orders.
- [x] Let each web client select the relay used for newly created groups; invitations continue to carry the selected group relay for recipients.
- [x] Show a prominent offline or relay-unavailable notice while preserving local group use.
- [x] Hide deterministic personal device-sync groups from the product group list, including remnants created by earlier local identities.
- [x] Bound opaque relay abuse with WebSocket-frame, per-group byte, total byte, and namespace ceilings; document that arbitrary ciphertext cannot be classified.
- [x] Add shared per-source namespace-creation, publish-count, and upload-byte rate limits across WebSocket connections.
- [x] Add configurable proof-of-work namespace admission bound to the group UUID and capability, without requiring relay accounts.
- [x] Coalesce duplicate namespace admission challenges for an initial subscription and fetch. A real container smoke test exposed duplicate history responses interfering with the publication read barrier; the regression is covered by the transport test suite.
- [x] Add optional token-authenticated storage monitoring and targeted namespace deletion/denylisting without payload inspection.

Exit criterion: web clients on separate devices can use either the project relay or a clean self-hosted relay and converge deterministically.

### Phase F — Add Tauri without removing web

Before beginning this phase, deploy the v2 web application and complete [the manual web release test plan](../manual-web-test-plan.md) on separate browser profiles and physical devices.

- [x] Prepare the pre-Tauri web deployment: external relay build configuration, standalone web image, v2 container health check, gated deployment workflow, release builds, and manual test checklist.
- [x] Establish shadcn/ui and Tailwind CSS as the shared component foundation; migrate pages incrementally while keeping the web build deployable.
- [x] Split web routes and identity-transfer utilities into on-demand production chunks so secondary workflows do not inflate the initial application bundle.
- [x] Remove the unsafe full identity package QR and its oversized scanner dependency; retain password-encrypted file transfer until compact relay-mediated pairing exists.
- Deploy the reviewed commit to the test environment and record the physical-device results.

- Initialize Tauri 2 around the existing Vite/React build.
- Add iOS, Android, and desktop targets incrementally.
- Implement SQLite and native secure identity storage adapters.
- Add Tauri deep-link reception.
- Add a compact, single-use, end-to-end encrypted relay pairing flow for device-transfer QR codes; the QR must contain only a locator and decryption key, never the identity package itself.
- Configure iOS Universal Links with an AASA file.
- Configure Android App Links with `assetlinks.json`.
- Add the static web landing/fallback experience.
- Test cold start, warm start, installed/uninstalled app, and embedded messenger browsers on physical devices.

Exit criterion: the same invite opens the installed app with its existing identity or the full web application when the app is absent.

### Phase G — Open-source and release readiness

- Choose an OSI-approved license; do not guess this choice during implementation.
- Replace the current “Private — All rights reserved” README statement.
- Add `CONTRIBUTING.md`, `SECURITY.md`, code of conduct, architecture decision records, and release process.
- [x] Document relay deployment, environment variables, backup/retention, and upgrades.
- Add protocol compatibility/versioning policy.
- Perform an external cryptographic and protocol review before claiming production security.

## 12. Testing matrix

Every major flow should cover:

| Scenario | Web | Tauri iOS | Tauri Android | Desktop |
|---|---:|---:|---:|---:|
| Create identity and reload | Yes | Yes | Yes | Yes |
| Create group with unclaimed slots | Yes | Yes | Yes | Yes |
| Open invite without installed app | Yes | N/A | N/A | Yes |
| Universal/App Link cold start | N/A | Yes | Yes | Yes |
| Link while app is running | N/A | Yes | Yes | Yes |
| Embedded messenger browser fallback | Yes | Yes | Yes | N/A |
| Claim targeted slot once | Yes | Yes | Yes | Yes |
| Choose and claim an unclaimed slot from a generic invite | Yes | Yes | Yes | Yes |
| Reject replayed/revoked invite | Yes | Yes | Yes | Yes |
| Reissue lost unclaimed invite | Yes | Yes | Yes | Yes |
| Edit and void expense | Yes | Yes | Yes | Yes |
| Concurrent offline edits converge | Yes | Yes | Yes | Yes |
| Project relay/self-hosted relay parity | Yes | Yes | Yes | Yes |

Security tests must also cover malformed schemas, forged signatures, guessed group IDs, capability replay, invalid slot reassignment, relay omission/reordering, oversized blobs, quota exhaustion, and conflicting operations.

## 13. Decisions still requiring explicit confirmation

Do not silently decide these:

1. Open-source license: AGPL, GPL, MPL, Apache-2.0, or another OSI license.
2. Whether identity export/import remains available after social recovery is removed.
3. Whether the creator may reset an already claimed slot alone or needs participant/group approval.
4. Whether only the creator can correct all expenses, or participants can correct entries according to authorship/payer rules.
5. Whether a canonical static join domain is acceptable, and who operates it.
7. Whether Rust/WASM protocol implementation is desired after the TypeScript v2 protocol stabilizes.

## 14. Instructions for the next implementation session

1. Read this document before changing platform or protocol code.
2. Inspect `git status` and preserve unrelated changes in the worktree.
3. Run core tests and the full build to confirm the recorded baseline.
4. Continue from the remaining cryptographic migration and physical web release checks before introducing native hosts.
5. Keep the development web build green and preserve the specified protocol-v2 compatibility boundary.
6. Avoid a big-bang Tauri or Rust rewrite.
7. Record protocol decisions as design documents/ADRs and update this status section after each completed vertical slice.

## Proxy integration security (2026-11-25)

The homelab relay route verifies Cloudflare peers before accepting
`CF-Connecting-IP`. The relay selects this header through
`TRUST_PROXY_CLIENT_IP_HEADER=cf-connecting-ip` for per-client WebSocket
connection and protocol limits; an attacker-supplied first `X-Forwarded-For`
address cannot select the limit bucket. Standalone proxies keep explicit
`TRUST_PROXY` configuration and must sanitize the selected header.
The proxy rate limits do not replace relay protocol, size or admission limits.
