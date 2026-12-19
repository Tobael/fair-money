---
slug: /
title: Fair Money documentation
sidebar_label: Overview
description: Learn how to use, self-host, and develop Fair Money, the offline-first expense tracker.
---

# Fair Money documentation

Fair Money is a privacy-first expense tracker for groups and shared trips. Members can record expenses, correct entries, settle balances, and synchronize their groups across devices. Group data is encrypted on the client and changes form a signed, tamper-evident operation history.

The web application is the complete client today. Native iOS, Android, and desktop hosts built with Tauri 2 are planned. Fair Money is pre-release and the cryptographic protocol still requires external review.

## Start here

| If you want to… | Read |
|---|---|
| Create a group and share an invitation | [Group creation](flows/01-group-creation.md) and [Joining a group](flows/02-invitation-join.md) |
| Understand expenses and balances | [Adding and editing expenses](flows/03-adding-expense.md) and [Synchronization](flows/04-synchronization.md) |
| Use your identity on another device | [Multi-device identity](design/11-multi-device-sync.md) |
| Run your own relay | [Self-hosting a relay](relay-self-hosting.md) |
| Understand the protocol | [Architecture](design/01-architecture.md) and [Protocol v2 specification](protocol/v2/README.md) |
| Evaluate security and privacy | [Threat model](design/07-threat-model.md) and [Cryptographic agility](design/15-cryptographic-agility.md) |
| Contribute to development | [Development](development.md) and [Re-architecture plan](design/14-product-rearchitecture-plan.md) |
| See what has changed | [Changelog](changelog.md) |

## Architecture at a glance

```mermaid
flowchart LR
    A[Member device A] -->|Encrypted operations| R[Self-hostable relay]
    B[Member device B] -->|Encrypted operations| R
    A --> LA[(Local history)]
    B --> LB[(Local history)]
```

Each member retains local validated history. A relay enables asynchronous synchronization and can be rebuilt from a sufficiently complete online member. It cannot read valid encrypted group data without the group key, and it can delay, omit, replay, or reorder ciphertext. The [threat model](design/07-threat-model.md) explains the remaining limitations.

The documentation describes the repository's current implementation and marks planned capabilities and unreleased changes in the [roadmap](design/08-roadmap.md) and [changelog](changelog.md).
