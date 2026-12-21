/* The production build injects a version and an allowlist of static files. */
const CACHE_PREFIX = 'fair-money-app-';
const CACHE_NAME = CACHE_PREFIX + __BUILD_VERSION__;
const FILES = __PRECACHE_FILES__;
const STATIC_PATHS = new Set(FILES);
const APP_ROUTE = /^\/(?:dashboard|create-group|(?:join|invite)(?:\/[^/]+)?|group\/[^/]+(?:\/expense)?|settings|impressum|privacy)?\/?$/;

self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(FILES.map((path) => new Request(path, { cache: 'reload', referrerPolicy: 'no-referrer' })));
    })());
});

// Wait until existing clients close before replacing their application bundle.
self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
            .map((name) => caches.delete(name)));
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
    if (!path) return;
    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        return await cache.match(path) || fetch(request);
    })());
});
