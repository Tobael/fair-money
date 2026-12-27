---
mdx:
  format: mdx
slug: /guide/
title: Fair Money documentation
sidebar_label: Start here
description: Learn how to share expenses with Fair Money, understand its design, and operate or develop it.
---

import useDocusaurusContext from '@docusaurus/useDocusaurusContext';

# Fair Money documentation

Fair Money helps groups track shared expenses, split costs, and settle balances, even when some members are offline. Each member keeps a local, signed, tamper-evident operation history. Clients encrypt updates before sending them through a self-hostable relay.

<a href={useDocusaurusContext().siteConfig.url}>Open Fair Money</a> · [What's new](changelog.md)

## Follow a shared trip

Imagine planning a weekend trip with two friends. You create a group, add both friends, and record the accommodation payment. One friend joins immediately via an invitation; the other joins later and sees their existing share. While traveling, each of you can record expenses offline. When your devices reconnect, the group history and balances converge. At the end, record the payments that settle each balance.

Follow this journey through the guides in order.

1. [Create a group](flows/01-group-creation.md) — create your identity, choose a group name, and add participants.
2. [Invite and join](flows/02-invitation-join.md) — share a targeted invitation or reusable group link and claim a participant's place in the group.
3. [Expenses and settlements](flows/03-adding-expense.md) — add and correct expenses, split costs, and record payments.
4. [Work offline and sync](flows/04-synchronization.md) — understand when updates reach other members and what to do when history is missing.
5. [Use multiple devices](design/11-multi-device-sync.md) — move your identity and groups to another device.

## What makes Fair Money different? {#comparison}

You pay for the cabin in euros, dinner in Swiss francs and settle up at home. Which app fits your group depends on how you want to split bills and what you want to share.

| Situation | Other apps | Fair Money |
| --- | --- | --- |
| **Dinner** | [Splitwise Pro](https://www.splitwise.com/pro) scans receipts and lets you assign individual items. | Enter €60 and split it into €15, €20 and €25. The app checks that the shares add up. |
| **Travel with multiple currencies** | [Splid](https://splid.app/german/) works offline and can convert currencies automatically. | You can also record expenses offline. Euros and francs stay separate, so Jo might owe Mia €40 and Sam CHF 20. |
| **Getting paid back** | [Tricount](https://tricount.com/) offers payment requests and reminders. | Jo sends €40 through a banking app or pays cash. Record the payment to see the updated balance. |

### What can the server see?

[Splitwise’s privacy statement](https://www.splitwise.com/privacy) lists group names, descriptions and amounts among the data you can provide to its service. In Fair Money, Mia’s device encrypts **“Cabin · €120”** before sending it. The server, called a relay, sees ciphertext, identifiers and sync timing. Anyone with the full invitation link can read available entries. [See how encryption works](security.mdx).

You can [run your own relay](relay-self-hosting.md). If it loses its copy, a member with the full history can republish the encrypted entries. A malicious relay can delay, omit, replay or reorder ciphertext even when it cannot forge valid operations.

## Follow the design

The same journey explains the design choices. Participants need stable IDs so expenses can include people before they join. Offline members need an immutable, signed operation history that supports concurrent changes. Encryption allows a relay to exchange updates without reading them.

Start with the [design principles](design/00-overview.md) and continue through the architecture, data model, cryptographic flows, validation, synchronization, relay, and security chapters. The [protocol v3 specification](protocol/v3/README.md) provides the exact wire formats and interoperability fixtures.

## Run and develop Fair Money

- **Self-host** — [run your own relay](relay-self-hosting.md), configure its ingress, and understand storage limits.
- **Develop** — [start the application locally](development.md) and run the checks.
- **Reference** — find the [protocol specification](protocol/v3/README.md), implementation details, testing documents, and identity backup and restore instructions in the sidebar.

## Project status

Fair Money is a complete web client and installable PWA for iOS, Android and desktop. Its local operation history remains available offline. The cryptographic protocol still requires external review. [See how Fair Money protects a shared expense](security.mdx) or read the [changelog](changelog.md).
