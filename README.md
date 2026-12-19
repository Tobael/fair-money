# Fair Money

**Private, offline-first expense splitting with a signed operation history.**

Fair Money is a privacy-first application for managing shared expenses. It uses end-to-end encryption and signed, tamper-evident operations so relay servers cannot read group contents or forge valid changes.

## Features

-   **🔒 End-to-End Encrypted**: Data is encrypted on your device before it ever touches the network.
-   **🛡️ Tamper-Evident**: Uses signed, content-addressed operations to detect unauthorized history changes.
-   **👤 No Accounts**: Identity is a cryptographic key pair generated locally.
-   **⚡ Synchronization**: Exchanges encrypted operations across devices through a WebSocket relay.
-   **📱 Offline First**: Install as a PWA for offline launch and durable local storage where supported; syncs when you reconnect.

## Documentation

Visit the [Fair Money documentation site](https://tobael.github.io/split-ledger/) for user guides, self-hosting instructions, architecture, protocol and security documentation, the development roadmap, and changelog.

The Markdown sources live in [docs](docs/index.md) on main alongside the application. Read the [changelog](docs/changelog.md) for development milestones. The project is pre-release and awaits external cryptographic and protocol review.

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
