---
title: Development setup
---

# Development setup

## Run the application locally

Install Node.js 20.19 or newer, npm, and dependencies from the repository root.

```bash
npm ci
npm run build --workspace=packages/core
```

Start the relay in one terminal and the web client in another.

```bash
npm run dev --workspace=packages/relay
```

```bash
npm --workspace=packages/web run dev -- --host
```

Open `http://localhost:5173`. Vite proxies local relay requests to port 8443. For public use, configure a secure WebSocket endpoint as described in [Self-hosting a relay](relay-self-hosting.md).

## Repository structure

| Path | Responsibility |
|---|---|
| `packages/core` | Shared cryptography, protocol, authorization, projections and synchronization |
| `packages/web` | React web client and browser platform adapters |
| `packages/relay` | Self-hostable Hono, WebSocket and SQLite relay |
| `docs` | Documentation source, protocol schemas and interoperability fixtures |
| `website` | Docusaurus configuration and separate documentation build dependencies |

## Quality checks

```bash
npm run lint
npm test
npm run build
git diff --check
```

The relay integration tests require local HTTP and WebSocket access. See the [testing strategy](design/13-testing-strategy.md) and [manual web release checklist](manual-web-test-plan.md) for additional release criteria.

## Build and preview the documentation

The Docusaurus website reads the existing `docs/` Markdown and protocol fixtures directly. Keep each topic in that source directory and add new pages to `website/sidebars.js`.

```bash
npm ci --prefix website
npm run docs:dev
```

To validate the production site and its links:

```bash
npm run docs:build
npm run docs:serve
```

The site is configured for the repository's GitHub Pages project URL, `https://tobael.github.io/split-ledger/`. The isolated Pages workflow builds only the documentation, with a successful build required before deployment. The app and relay retain their own CI and deployment pipeline.

Add user-facing changes to the [changelog](changelog.md) under Unreleased. Use links to the commits that introduced historical changes and group related changes by feature or fix. Keep current implementation limitations and target behavior separate.
