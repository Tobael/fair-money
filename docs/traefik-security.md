# Secure ingress

Choose a network setup appropriate for your deployment. Test the public endpoints from a browser. The relay needs secure WebSockets at `/ws/v3` and a health check at `/api/v3/health`. Restrict optional administration to authorized operators.

If you also host the web app, make invitation routes, installation metadata and the service worker accessible without an interactive challenge.

## Invitation fragment handling

The invitation URL contains encrypted data in the path and its decryption key
in the browser-local fragment. The static web frontend and onboarding flow
must preserve this boundary. Load invitation URLs directly without any
challenge that puts the fragment into an HTTP request.

Verify with a synthetic invite path and a harmless fragment. The web application must load directly, and the marker must remain in the final URL while absent from HTTP paths and queries. If you use a proxy, check that direct connections cannot bypass its protections.

## Security header verification

Check the public web app and invitation routes for Content Security Policy (CSP), HSTS, `Referrer-Policy: no-referrer` and `X-Content-Type-Options: nosniff`. Prevent framing by other sites. See `nginx-security-headers.conf` for the supplied configuration.

**/ocr/worker.js** has its own CSP. Allow `script-src 'self' 'wasm-unsafe-eval'` and `connect-src 'self'` on that route. The worker loads the recognition engine and language data locally. Make sure the proxy neither replaces that policy with the app policy nor appends a second restrictive CSP.
