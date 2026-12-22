# Security findings — December 22, 2026

Scope: findings supplied against commit `35d96fb`. The security candidate is intended for stability deployment. The following table records remediation and the remaining operational work.

| Finding | Status in candidate |
|---|---|
| 1 — Relay crash | Strict WebSocket schemas, exception boundary and early error listener. Malformed input regression. |
| 2 — Memory exhaustion | Reject HTTP request bodies, bound responses and socket buffers, connection/read limits and container memory ceiling. |
| 3 — Storage exhaustion | Daily allocation and upload limits, IPv6 /64 buckets, expiry of empty namespaces. Distributed abuse remains limited by global quotas. |
| 4 — Slot takeover | Authenticated format 3, proof-backed targeted invitations, creator confirmation and verification code. Legacy formats remain readable; creator checkpoint anchors previously retained claims. A legacy group awaiting its creator still uses historical rules. |
| 5 — Revoked members | Signed causal cutoffs, independent signed ML-KEM-768 credentials, coordinator-authorized key distribution and fresh epoch-specific group keys and relay capabilities. Rotation waits for at least one credential per remaining claimed member. Tested against both in-memory and real relays. |
| 6 — Sync poisoning | Decode envelopes independently; validate the operation set in one causal pass and atomically store valid branches. |
| 7 — Device takeover | Device possession signature bound to group and owner, verified ownership preference and owner-scoped revocation. |
| 8 — 33 parallel operations | Signed merge operations bound each parent list to 32. |
| 9 — Large-group sync | ID inventory, selected ciphertext retrieval and confirmed uploads of up to 32 records; retry missing records after temporary rate limits. |
| 10 — Disposable namespace conversion | Namespace type is fixed at creation; regression rejects conversion. |
| 11 — Duplicate IDs | Independent projection by creation operation in collisions; specific correction/void references and independent settlement operation IDs. |
| 12 — Locale-dependent replay | Code-unit ordering for signed identifiers and participant settlement suggestions. |
| 13 — Invented payments | Every v2 group applies causal and deterministic replay-order payment caps. Excess claims are retained without balance effect; signed disputes reverse counted payments. |
| 14 — Untrusted relay invitation | User reviews relay origin before a connection, transient preview, retained access checked and bounded admission proof. A submitted pending request retains access until approval. |
| 15 — Security headers | Web image emits CSP, HSTS, nosniff and no-referrer. Dedicated Traefik middleware is live and CSP, no-referrer, nosniff and frame denial verified. Cloudflare still overrides HSTS with max-age=0; a host-specific edge rule requires additional access. |
| 16 — Weak backup | Authenticated envelope version 3, PBKDF2-SHA-256 with 600,000 iterations and minimum 12-character new export password; previous backups remain importable. |
| 17 — Deployment | Successful own-repository main push only, pinned actions and strict verified SSH known_hosts secret. The verified Ed25519 host-key secret has been provisioned and pinned through a host alias. |
| 18 — Privacy policy | Added local storage, relay retention, Cloudflare and deletion contact disclosures. **Open:** legal review and operator verification of actual retention and subprocessors. |
| 19 — Proxy headers | Standalone proxy trust defaults off; homelab retains verified Cloudflare visitor-IP routing. |
| 20 — Root containers | Non-root users, dropped capabilities, read-only filesystems and temporary writable paths. Deployment backs up and migrates the existing database bind-mount ownership with the relay stopped. |
| 21 — Health metadata | Health contains status only; storage statistics remain authenticated. |
| 22 — Infinite pagination | Bound pages, time, size and cursor progress. |
| 23 — Extreme amounts | Exact split sum, safe balance checks and policy 1 per-operation limit. |
| 24 — CSV ambiguity | Ambiguous numbers rejected in automatic mode; explicit decimal and grouping format selection. |

A malicious relay can delay, omit, replay, or reorder ciphertext even when it cannot forge valid operations. Legacy invite rules, offline devices that have yet to learn about a rotation, and identity-wide credential revocation remain subject to the limitations described in [cryptographic agility](../design/15-cryptographic-agility.md). No deployment or external security certification is implied by these changes.

The automated suite includes a pending rotation until a remaining member publishes its key-agreement credential, exclusion of the removed member from a later epoch, replacement of the designated coordinator following revocation, and recovery of both the predecessor and current namespaces after relay loss.

Follow-up — Relay connection exhaustion: the default total limit is 1,024, with ten per resolved source. Excess connections are rejected before WebSocket upgrade; PING does not extend an idle session.
