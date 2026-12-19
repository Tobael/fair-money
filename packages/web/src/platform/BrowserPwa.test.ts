import { describe, expect, it, vi } from 'vitest';
import workerTemplate from '../../pwa/service-worker.js?raw';
import { BrowserInstallation } from './BrowserPwa';

type WorkerEvent = {
    request?: { url: string; method: string; mode: string };
    respondWith?: (response: Promise<unknown>) => void;
    waitUntil?: (operation: Promise<unknown>) => void;
};

function setupWorker() {
    const handlers = new Map<string, (event: WorkerEvent) => void>();
    const match = vi.fn(async () => 'cached shell');
    const fetch = vi.fn();
    const deleteCache = vi.fn(async () => true);
    const claim = vi.fn(async () => undefined);
    const self = {
        location: { origin: 'https://money.example' },
        clients: { claim },
        addEventListener: (type: string, handler: (event: WorkerEvent) => void) => handlers.set(type, handler),
    };
    const caches = {
        open: async () => ({ match }),
        keys: async () => ['fair-money-app-previous', 'fair-money-app-current', 'unrelated'],
        delete: deleteCache,
    };
    const script = workerTemplate.replace('__BUILD_VERSION__', '"current"')
        .replace('__PRECACHE_FILES__', '["/index.html", "/assets/Settings-hash.js"]');
    new Function('self', 'caches', 'fetch', script)(self, caches, fetch);
    return { handlers, match, fetch, deleteCache, claim };
}

describe('PWA static application cache', () => {
    it('serves invite navigation from the canonical shell and lazy route files offline', async () => {
        const { handlers, match, fetch } = setupWorker();
        const respondWith = vi.fn();
        const handle = handlers.get('fetch')!;
        handle({ request: { url: 'https://money.example/invite/synthetic#key=synthetic', method: 'GET', mode: 'navigate' }, respondWith });
        await expect(respondWith.mock.calls[0][0]).resolves.toBe('cached shell');
        expect(match).toHaveBeenLastCalledWith('/index.html');
        handle({ request: { url: 'https://money.example/assets/Settings-hash.js', method: 'GET', mode: 'cors' }, respondWith });
        await expect(respondWith.mock.calls[1][0]).resolves.toBe('cached shell');
        expect(match).toHaveBeenLastCalledWith('/assets/Settings-hash.js');
        expect(fetch).not.toHaveBeenCalled();
    });

    it.each([
        ['https://money.example/api/v2/health', 'GET', 'navigate'],
        ['https://relay.example/api/v2/health', 'GET', 'cors'],
        ['https://money.example/index.html?key=synthetic', 'GET', 'cors'],
        ['https://money.example/join', 'POST', 'navigate'],
    ])('leaves network and non-static requests alone: %s', (url, method, mode) => {
        const { handlers, match } = setupWorker();
        const respondWith = vi.fn();
        handlers.get('fetch')!({ request: { url, method, mode }, respondWith });
        expect(respondWith).not.toHaveBeenCalled();
        expect(match).not.toHaveBeenCalled();
    });

    it('only removes obsolete Fair Money app caches on activation', async () => {
        const { handlers, deleteCache, claim } = setupWorker();
        const waitUntil = vi.fn();
        handlers.get('activate')!({ waitUntil });
        await waitUntil.mock.calls[0][0];
        expect(deleteCache).toHaveBeenCalledExactlyOnceWith('fair-money-app-previous');
        expect(claim).toHaveBeenCalledOnce();
    });
});

describe('PWA installation promotion', () => {
    it('retains the available prompt until a user initiates installation', async () => {
        const events = new EventTarget();
        const installation = new BrowserInstallation(events, () => false);
        const prompt = vi.fn(async () => ({ outcome: 'accepted' as const }));
        const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
        const notify = vi.fn();
        const unsubscribe = installation.subscribe(notify);

        expect(installation.getStatus()).toBe('manual');
        events.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
        expect(installation.getStatus()).toBe('prompt');
        unsubscribe();
        expect(prompt).not.toHaveBeenCalled();

        await installation.install();
        await installation.install();
        expect(prompt).toHaveBeenCalledOnce();
        expect(installation.getStatus()).toBe('installed');
    });

    it('keeps manual instructions available when installation is dismissed or fails', async () => {
        const events = new EventTarget();
        const installation = new BrowserInstallation(events, () => false);
        events.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), {
            prompt: async () => ({ outcome: 'dismissed' as const }),
        }));
        await installation.install();
        expect(installation.getStatus()).toBe('manual');

        events.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), {
            prompt: async () => { throw new Error('Unsupported'); },
        }));
        await installation.install();
        expect(installation.getStatus()).toBe('manual');
    });

    it('recognizes installation via the browser and standalone launch', async () => {
        const events = new EventTarget();
        const installation = new BrowserInstallation(events, () => false);
        const prompt = vi.fn();
        events.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt }));
        events.dispatchEvent(new Event('appinstalled'));
        expect(installation.getStatus()).toBe('installed');
        await installation.install();
        expect(prompt).not.toHaveBeenCalled();
        expect(new BrowserInstallation(new EventTarget(), () => true).getStatus()).toBe('standalone');
    });
});
