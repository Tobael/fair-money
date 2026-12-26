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

Every push runs CI. On a dedicated preview host, the timer checks the public repository every five minutes. It publishes only a successful push for the current branch head. The last working preview stays available while a build is pending or fails. Deleting the branch removes its containers, network and disposable relay volume. Production and documentation deployments still use `main`.

A DNS-compatible branch name maps directly to its own origin, for example `https://protocol-v3-cutover.money.betz.coffee`. Other names use a lowercase slug with a hash suffix. Each origin has its own IndexedDB and PWA storage. The default relay uses that same origin at `/ws/v3`. Only the WebSocket and `/api/v3/health` routes reach the branch relay. Use disposable test identities and groups.

### Set up the preview host

1. Use a separate machine with Git, Python 3.11 or later, Docker Compose, systemd and host-native Traefik v3. Give the `fair-money-previews` service account Docker access on that machine. Keep production credentials and data off the host.
2. Point wildcard DNS for `*.money.betz.coffee` to the preview ingress and provision a matching certificate. For Cloudflare proxying, the edge certificate must also cover the nested wildcard. Keep the existing production record. Allow public HTTPS and WebSocket upgrades without an interactive challenge. Disable request-path logging for invitation URLs.
3. Install the trusted files from `scripts/previews/` as shown below. Configure Traefik to read `/etc/traefik/traefik.yaml` and supply the certificate and key at the paths in `edge.yaml`. The two containers publish only loopback ports. The service builds the checked commit and writes the matching routes after both health checks pass.

```bash
sudo install -d /opt/fair-money-previews /var/lib/fair-money-previews/routes
sudo install -m 644 scripts/previews/{reconcile.py,compose.yaml} /opt/fair-money-previews/
sudo install -m 644 scripts/previews/traefik.yaml /etc/traefik/traefik.yaml
sudo install -m 644 scripts/previews/edge.yaml /var/lib/fair-money-previews/routes/
sudo install -m 644 scripts/previews/fair-money-previews.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now fair-money-previews.timer
sudo systemctl start fair-money-previews.service
```

Check the service journal for the published URL. Open the branch in a fresh browser profile, check `/api/v3/health`, and verify that the browser connects to the same hostname over WSS. Share a test invitation and confirm that it opens the same branch. Check that another branch has independent storage and that deleting a test branch removes its preview.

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

The site is configured for the repository's GitHub Pages project URL, `https://tobael.github.io/fair-money/`. The documentation, application and infrastructure sources all live on `main`. GitHub Pages publishes the documentation from `main` after a successful documentation build, and the same branch triggers the application and relay CI and deployment pipeline.

Keep both [changelog](changelog.md) translations in sync. Add user-facing changes under Unreleased and record dated development milestones when integrating a stability-testing candidate. Use links to the commits that introduced historical changes and group related changes by feature or fix. Keep current implementation limitations and target behavior separate.
