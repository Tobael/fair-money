# Fair Money

**Release candidate 1.0.0-rc.2** · [Changelog](docs/changelog.md) · [Road to 1.0](docs/design/08-roadmap.md)

**Private, offline-first expense splitting with a signed operation history.**

Fair Money is a privacy-first application for managing shared expenses. It uses end-to-end encryption and signed, tamper-evident operations so relay servers cannot read group contents or forge valid changes.

## Features

-   **Balances and payments**. Review totals per currency, archive groups locally, record partial payments and correct duplicate payment entries.
-   **Expenses**. Split by amount, percentage or shares. Repeat entries, filter the list and inspect the complete change history.
-   **Data exchange**. Review Splitwise group exports before import, share settlement summaries and download CSV. See the [expense guide](docs/flows/03-adding-expense.md).

Update all devices in a group before using the new features. Check the version and build in Settings or the footer. Updates now apply automatically after download, deferring until navigation if you interacted with the page. If an older installation stays on the previous build, reopen it online or open [the update page](https://money.betz.coffee/reload.html) in the same browser. Older clients reject operations containing new fields or operation types. Existing valid v2 histories, invitations and backup formats remain readable in this build.

-   **🔒 End-to-End Encrypted**: Data is encrypted on your device before it ever touches the network.
-   **🛡️ Tamper-Evident**: Uses signed, content-addressed operations to detect unauthorized history changes.
-   **👤 No Accounts**: Identity is a cryptographic key pair generated locally.
-   **⚡ Synchronization**: Exchanges encrypted operations across devices through a WebSocket relay.
-   **📱 Offline First**: Install as a PWA for offline launch and durable local storage where supported; syncs when you reconnect.

## Documentation

Visit the [Fair Money documentation site](https://tobael.github.io/split-ledger/) or the [German guide](https://tobael.github.io/split-ledger/de/) for user guides, self-hosting instructions, architecture, protocol and security documentation, the development roadmap, and changelog.

The [English source](docs/index.md) and [German translation](website/i18n/de/docusaurus-plugin-content-docs/current/index.md) live on main alongside the application. Read the changelog in [English](docs/changelog.md) or [German](website/i18n/de/docusaurus-plugin-content-docs/current/changelog.md) for development milestones. The project is pre-release and awaits external cryptographic and protocol review.

## Quick Start (Development)

To run the project locally for development:

```bash
# 1. Install dependencies
npm install

# 2. Build core library
npm run build --workspace=packages/core

# 3. Start Relay Server (Port 8443)
npm run dev --workspace=packages/relay

# 4. Start Web Client (Port 5173)
npm --workspace=packages/web run dev -- --host
```

Open `http://localhost:5173` in your browser.

See the [development guide](docs/development.md) for verification commands and previewing the Docusaurus website locally.

## License

Private — All rights reserved.
