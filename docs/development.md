---
title: Development setup
---

# Development setup

## Run the application locally

Use Node.js 24 LTS (also used by CI and the application containers), npm, and dependencies from the repository root. Node.js 22.12 or newer is supported.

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

The app icon comes from `packages/web/public/euro-lock.svg`. After editing it, run `sh scripts/build-icons.sh` with `rsvg-convert` installed to generate the PNG icons and copy the SVG into the documentation.

The web build reads `FAIR_MONEY_DOMAIN` to generate the absolute HTTPS image URL for messenger previews. Compose passes the public frontend hostname to the web image. For a standalone build, set this environment variable to the hostname, for example `expenses.example.com`. Local builds without a configured hostname use a relative image path.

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

## Branch previews

The project publishes a preview for each branch after successful push CI. Each preview includes an app, relay and documentation in both languages. The previous version stays available until the update. Merging or deleting the branch removes the preview and its relay storage.

Open `https://<branch-name>-money.betz.coffee/` for the app and `/docs/` for the guide. Branch names that cannot be DNS labels use a slug with a hash suffix. Use test identities and verify invitations, WebSockets, relay health and both language versions.

The workflow on `main` checks the current branch head before publishing. Production uses the protected `.env` in the project directory on the server. The first v3 deployment archives the previous installation and the stopped SQLite database.

## Build and preview the documentation

The Docusaurus website reads the existing `docs/` Markdown and protocol fixtures directly. Keep each topic in that source directory and add new pages to `website/sidebars.js`.

```bash
npm ci --prefix website
npm run docs:dev
```

English is the default language. Keep the same relative page paths under `website/i18n/de/docusaurus-plugin-content-docs/current/` for German. Use [Docusaurus translation files](https://docusaurus.io/docs/i18n/tutorial) for sidebar, navigation, footer and search labels. Keep the protocol schemas and fixtures in the English source directory as the single reference. Preview the German locale with the following commands.

```bash
npm --prefix website run write-translations -- --locale de
npm --prefix website run start -- --locale de
```

Build both languages and check internal links before publishing.

```bash
npm run docs:build
npm run docs:serve
```


Keep both [changelog](changelog.md) translations in sync. Add user-facing changes under Unreleased and record dated development milestones when integrating a stability-testing candidate. Use links to the commits that introduced historical changes and group related changes by feature or fix. Keep current implementation limitations and target behavior separate.
