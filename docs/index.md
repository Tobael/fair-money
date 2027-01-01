---
mdx:
  format: mdx
slug: /guide/
title: Fair Money documentation
sidebar_label: Start here
description: Learn how to share expenses with Fair Money, understand its design, and operate or develop it.
---

import FeatureComparison from '@site/src/components/FeatureComparison';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';

# Fair Money documentation

Split expenses offline. Your devices keep a signed history and exchange encrypted updates through a relay.

<a href={useDocusaurusContext().siteConfig.url}>Open Fair Money</a> · [What's new](changelog.md)

## Follow a shared trip

You pay for a cabin for three. A friend joins later and sees their share. Add expenses offline, then sync to see who owes what.

1. [Create a group](flows/01-group-creation.md) — create your identity, choose a group name, and add participants.
2. [Invite and join](flows/02-invitation-join.md) — share a targeted invitation or reusable group link and claim a participant's place in the group.
3. [Expenses and settlements](flows/03-adding-expense.md) — scan receipts, split costs and record payments.
4. [Work offline and sync](flows/04-synchronization.md) — understand when updates reach other members and what to do when history is missing.
5. [Use multiple devices](design/11-multi-device-sync.md) — move your identity and groups to another device.

## What makes Fair Money different? {#comparison}

<FeatureComparison/>

### Comparison sources {#comparison-sources}

**?** means the sources reviewed did not establish support. The comparison covers the named editions, including Splitwise Pro.

- **Fair Money** · [Encryption and history](security.mdx) · [Self-hosting](relay-self-hosting.md) · [Receipt scanning, conversion and PDF](flows/03-adding-expense.md)
- **Splitwise Pro** · [Account](https://www.splitwise.com/privacy) · [Offline mode](https://www.splitwise.com/) · [Receipt scanning and conversion](https://www.splitwise.com/pro) · [Balances by currency](https://feedback.splitwise.com/forums/162446-general/suggestions/3323194-currency-conversion)
- **Splid** · [Sign-up, offline mode, PDF and conversion](https://apps.apple.com/us/app/splid-split-group-bills/id991473495)
- **Tricount** · [Getting started and payment requests](https://tricount.com/en-us/) · [Offline mode](https://www.tricount.com/documents/terms-conditions) · [Conversion to the group currency](https://help.tricount.com/articles/how-can-i-manage-my-tricounts-and-expenses)

## Follow the design

Start with the [design principles](design/00-overview.md) to explore the architecture, data model, keys and synchronization. The [protocol specification](protocol/v3/README.md) covers wire formats and test vectors.

## Run and develop Fair Money

- **Self-host** — [run your own relay](relay-self-hosting.md), configure its ingress, and understand storage limits.
- **Develop** — [start the application locally](development.md) and run the checks.
- **Reference** — find the [protocol specification](protocol/v3/README.md), implementation details, testing documents, and identity backup and restore instructions in the sidebar.

## Project status

[Fair Money 1.1.1](changelog.md) keeps your v3 identity, groups and backups. If you last used the app before the switch to protocol v3 on December 27, 2026, create a new identity and groups or import a v3 backup.

Fair Money is a complete web client and installable PWA for iOS, Android and desktop. Its local operation history remains available offline. The cryptographic protocol still requires external review. [See how Fair Money protects a shared expense](security.mdx) or read the [changelog](changelog.md).
