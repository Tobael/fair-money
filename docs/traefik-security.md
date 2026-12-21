# Traefik security

The homelab Traefik file provider routes HTTPS requests for
`money.betz.coffee` directly to the network alias of `fair-money-web` on port 80 on the shared Docker
network. The browser container has `traefik.enable=false` because the route
is managed centrally. The `public-browser` middleware verifies the Cloudflare
peer, rate-limits requests using `CF-Connecting-IP`, and applies the shared
security headers. The websecure entry point applies the global noindex header.

The separate relay hostname uses the Cloudflare-verified `public-api`
middleware and protocol limits. WebSocket connections, installation metadata, the service worker and
invitation routes remain accessible without an interactive challenge.

## Invitation fragment handling

The invitation URL contains encrypted data in the path and its decryption key
in the browser-local fragment. The static web frontend and onboarding flow
must preserve this boundary. Load invitation URLs directly without any
challenge that puts the fragment into an HTTP request.

The homelab configuration replaces the Anubis challenge after verification
that the former challenge sent the fragment in its validation query. The
live routing change was verified on 2026-12-19 using a synthetic invite
path and the frontend JavaScript (HTTP 200). Direct LAN requests to the
public origin received HTTP 403. The dedicated Anubis container was removed
and the relay remained healthy. The matching homelab Compose change must be
included in the next normal deployment. Verify the onboarding fix separately
after deploying the web build.
