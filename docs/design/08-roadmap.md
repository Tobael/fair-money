# Implementation roadmap

Fair Money's development follows a sequence that preserves a complete web application throughout. The [changelog](../changelog.md) records completed development milestones, and the [implementation plan](14-product-rearchitecture-plan.md) contains the detailed checklist and unresolved design decisions.

## Foundation implemented

The web client now has platform adapters, durable local history, protocol-v2 participant slots and claims, immutable expense corrections, deterministic projection, and a self-hostable encrypted relay. Tests cover offline concurrency, invitation handling, relay recovery, and device transfer. The December 19 stability-testing candidate includes the invitation fixes and first cryptographic migration slice.

## What comes next

```mermaid
flowchart TD
    Web[Web and protocol v2 foundation] --> Migration[Complete cryptographic migration]
    Migration --> Checks[Deploy and verify web on physical devices]
    Checks --> Native[Add Tauri hosts]
    Native --> Release[Release readiness and external review]
```

| Stage | Outcome |
|---|---|
| Complete protocol and crypto migration | Authenticated credential rotation, retirement of old signing suites, recipient key distribution, and group-key epochs. See [cryptographic agility](15-cryptographic-agility.md). |
| Verify the web release | Deploy the invitation and crypto fixes and complete the [physical-device checklist](../manual-web-test-plan.md), including WhatsApp links, offline behavior, transfer, and empty-relay recovery. |
| Add native hosts | Ship the same React UI through Tauri 2, add OS-backed storage, and route invitations through iOS Universal Links and Android App Links with an HTTPS fallback. |
| Prepare for release | Finalize license and governance, operator documentation, platform CI releases, and external cryptographic and protocol review. |

The [implementation plan's migration phases](14-product-rearchitecture-plan.md#11-migration-phases) specify exit criteria for each slice. The complete web client must remain usable at every stage.
