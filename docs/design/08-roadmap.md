# Implementation roadmap

Fair Money's development follows a sequence that preserves a complete web application throughout. The [changelog](../changelog.md) records completed development milestones, and the [implementation plan](14-product-rearchitecture-plan.md) contains the detailed checklist and unresolved design decisions.

## From beta to 1.0.0

As of December 21, 2026, Fair Money uses SemVer. During beta, fixes increment the patch version and feature packages increment the minor version, for example 0.10.0 after 0.9.0. Breaking changes before 1.0 require a minor bump and explicit changelog entry. Product releases do not renumber data formats.

1. **Settlements** (started in 0.9.0). Protect open balances, reduce unnecessary transfers and explain blocked payments. Previously disabled participants and concurrent offline payments still need resolution.
2. **Dashboard**. Show personal totals across groups by currency and restore archived groups.
3. **Expense entry**. Prefill frequent inputs and check the split before saving.
4. **Percentages and shares**. Distribute rounding remainders transparently and preserve the exact total.
5. **Expense details**. Show the original entry, corrections and deletions in the history.
6. **Partial payments**. Enter a partial amount and show the remaining balance and payment history.
7. **Search and categories**. Find expenses by text and combined filters.
8. **Currency and date**. Select an expense date and currency and use the correct precision.
9. **Share settlements**. Preview and export CSV without keys or invitation links.
10. **Splitwise import**. Preview data, map participants and detect duplicates before import.

The ten packages lead to a release candidate (1.0.0-rc.1). Before 1.0.0, verify the main journeys on iOS, Android and desktop, including offline launch, synchronization and restore. Keep open security questions and the status of external protocol review visible.

## Foundation implemented

The web client now has platform adapters, durable local history, protocol-v2 participant slots and claims, immutable expense corrections, deterministic projection, and a self-hostable encrypted relay. Tests cover offline concurrency, invitation handling, relay recovery, and device transfer. The December 19 stability-testing candidate includes the invitation fixes and first cryptographic migration slice.

## What comes next

```mermaid
flowchart TD
    Web[Web and protocol v2 foundation] --> Migration[Complete cryptographic migration]
    Migration --> Checks[Deploy and verify web on physical devices]
    Checks --> PWA[Verify installed PWA and storage retention]
    PWA --> Release[Release readiness and external review]
```

| Stage | Outcome |
|---|---|
| Complete protocol and crypto migration | Authenticated credential rotation, retirement of old signing suites, recipient key distribution, and group-key epochs. See [cryptographic agility](15-cryptographic-agility.md). |
| Verify the web release | Deploy the invitation and crypto fixes and complete the [physical-device checklist](../manual-web-test-plan.md), including WhatsApp links, offline behavior, transfer, and empty-relay recovery. |
| Verify installed PWA | Install the standalone web app on iOS and Android, verify persistent storage and offline launch, and test transferring the identity and complete invite URL across browser contexts. |
| Prepare for release | Finalize license and governance, operator documentation, platform CI releases, and external cryptographic and protocol review. |

The [implementation plan's migration phases](14-product-rearchitecture-plan.md#11-migration-phases) specify exit criteria for each slice. The complete web client must remain usable at every stage.
