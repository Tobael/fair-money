import { version } from '../../package.json';

export function applicationVersion() {
    const build = document.querySelector<HTMLMetaElement>('meta[name="app-build"]')?.content;
    return `v${version}${build ? ' · ' + build.slice(0, 10) : ''}`;
}

function waitForState(worker: ServiceWorker, states: ServiceWorkerState[], signal: AbortSignal) {
    return new Promise<void>((resolve, reject) => {
        function check() {
            if (!states.includes(worker.state) && worker.state !== 'redundant' && !signal.aborted) return;
            worker.removeEventListener('statechange', check);
            signal.removeEventListener('abort', check);
            if (states.includes(worker.state)) resolve();
            else reject(new Error('Update unavailable'));
        }
        worker.addEventListener('statechange', check);
        signal.addEventListener('abort', check);
        check();
    });
}

function refreshWorker(worker: ServiceWorker, build: string, signal: AbortSignal) {
    return new Promise<void>((resolve, reject) => {
        const { port1, port2 } = new MessageChannel();
        function finish(ok: boolean) {
            port1.close();
            signal.removeEventListener('abort', abort);
            if (ok) resolve();
            else reject(new Error('App refresh failed'));
        }
        const abort = () => finish(false);
        signal.addEventListener('abort', abort);
        port1.onmessage = event => finish(event.data?.build === build);
        worker.postMessage({ type: 'REFRESH_APPLICATION', build, recache: worker.state === 'activated' }, [port2]);
    });
}

export async function refreshApplication(workers: ServiceWorkerContainer | undefined, signal: AbortSignal) {
    const response = await fetch('/version.json', { cache: 'no-store', referrerPolicy: 'no-referrer', signal });
    if (!response.ok) throw new Error('Build unavailable');
    const { build } = await response.json();
    if (typeof build !== 'string' || !/^[0-9a-f]{64}$/.test(build)) throw new Error('Invalid build');
    const registration = await workers?.getRegistration('/');
    if (!registration) return;
    if (signal.aborted) throw new Error('Update timed out');
    await registration.update();
    const worker = registration.installing ?? registration.waiting ?? registration.active;
    if (!worker) throw new Error('Missing application worker');
    await waitForState(worker, ['installed', 'activating', 'activated'], signal);
    if (signal.aborted) throw new Error('Update timed out');
    await refreshWorker(worker, build, signal);
    await waitForState(worker, ['activated'], signal);
}

export async function forceApplicationReload(recoveryPage = false) {
    if (import.meta.env.PROD) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 45000);
        try {
            let workers: ServiceWorkerContainer | undefined;
            try { workers = navigator.serviceWorker; } catch { /* Storage restrictions can disable workers. */ }
            await Promise.race([
                refreshApplication(workers, controller.signal),
                new Promise<never>((_, reject) => controller.signal.addEventListener('abort', () => reject(new Error('Update timed out')))),
            ]);
        } finally {
            clearTimeout(timer);
        }
    }
    // A normal reload preserves the complete route, search and browser-only fragment.
    if (recoveryPage) window.location.replace('/');
    else window.location.reload();
}
