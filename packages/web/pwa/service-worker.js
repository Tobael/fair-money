/* The production build injects a version and an allowlist of static files. */
const CACHE_PREFIX = 'fair-money-app-';
const BUILD = __BUILD_VERSION__;
const CACHE_NAME = CACHE_PREFIX + BUILD;
const FILES = __PRECACHE_FILES__;
const STATIC_PATHS = new Set(FILES);
const APP_ROUTE = /^\/(?:dashboard|create-group|(?:join|invite)(?:\/[^/]+)?|group\/[^/]+(?:\/(?:expense|manage))?|settings|transfer|impressum|privacy)?\/?$/;

async function cacheApplication() {
    const cache = await caches.open(CACHE_NAME);
    // addAll commits the complete batch or leaves the existing offline copy intact.
    await cache.addAll(FILES.map((path) => new Request(path, { cache: 'reload', referrerPolicy: 'no-referrer' })));
}

self.addEventListener('install', (event) => {
    event.waitUntil(cacheApplication().then(() => self.skipWaiting()));
});

self.addEventListener('message', (event) => {
    if (event.data?.type === 'GET_APP_BUILD') {
        event.source?.postMessage({ type: 'APP_BUILD', build: BUILD });
        return;
    }
    const port = event.ports[0];
    if (!port || event.data?.type !== 'REFRESH_APPLICATION') return;
    event.waitUntil((async () => {
        try {
            if (event.data.build !== BUILD) throw new Error('Build changed');
            if (event.data.recache) await cacheApplication();
            else await self.skipWaiting();
            port.postMessage({ build: BUILD });
        } catch {
            port.postMessage({ error: true });
        }
    })());
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        const previous = names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME);
        // Keep one previous bundle for lazy imports in tabs with unsaved edits.
        if ((await self.clients.matchAll({ includeUncontrolled: true })).length > 0) previous.pop();
        await Promise.all(previous.map(name => caches.delete(name)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    // Every app navigation uses the same canonical shell cache entry. Invite
    // paths, query strings, relay requests and user data never become cache keys.
    const path = request.mode === 'navigate' && APP_ROUTE.test(url.pathname) ? '/index.html'
        : !url.search && STATIC_PATHS.has(url.pathname) ? url.pathname : null;
    if (!path) {
        if (!url.search && /^\/assets\/[\w.-]+-[\w-]+\.(js|css)$/.test(url.pathname)) {
            event.respondWith((async () => {
                for (const name of await caches.keys()) {
                    if (!name.startsWith(CACHE_PREFIX) || name === CACHE_NAME) continue;
                    const cached = await (await caches.open(name)).match(url.pathname);
                    if (cached) return cached;
                }
                return fetch(request);
            })());
        }
        return;
    }
    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        return await cache.match(path) || fetch(request);
    })());
});
