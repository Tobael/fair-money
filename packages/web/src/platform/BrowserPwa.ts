/** Register the production application shell. Local development uses Vite directly. */
export function registerApplicationWorker(): void {
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
        void navigator.serviceWorker.register('/service-worker.js', { updateViaCache: 'none' }).catch(() => {
            // Browsing and IndexedDB remain usable when the browser blocks service workers.
        });
    }
}

export function isInstalledApplication(): boolean {
    return window.matchMedia('(display-mode: standalone)').matches
        || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function reloadApplication(): void {
    window.location.reload();
}

export function applicationHomeUrl(): string {
    return new URL('/', window.location.origin).href;
}

type InstallationStatus = 'manual' | 'prompt' | 'installed' | 'standalone';

interface AppInstallPrompt extends Event {
    prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Retain the browser's one-use installation prompt across route changes. */
export class BrowserInstallation {
    private promptEvent: AppInstallPrompt | null = null;
    private installed = false;
    private readonly subscribers = new Set<() => void>();
    private readonly standalone: () => boolean;

    constructor(events: EventTarget, standalone: () => boolean) {
        this.standalone = standalone;
        events.addEventListener('beforeinstallprompt', (event) => {
            event.preventDefault();
            this.installed = false;
            this.promptEvent = event as AppInstallPrompt;
            this.notify();
        });
        events.addEventListener('appinstalled', () => {
            this.installed = true;
            this.promptEvent = null;
            this.notify();
        });
    }

    getStatus = (): InstallationStatus => {
        if (this.standalone()) return 'standalone';
        if (this.installed) return 'installed';
        return this.promptEvent ? 'prompt' : 'manual';
    };

    subscribe = (listener: () => void): (() => void) => {
        this.subscribers.add(listener);
        return () => { this.subscribers.delete(listener); };
    };

    async install(): Promise<void> {
        const prompt = this.promptEvent;
        if (!prompt) return;
        this.promptEvent = null;
        this.notify();
        try {
            const result = await prompt.prompt();
            if (result.outcome === 'accepted') this.installed = true;
        } catch {
            // Manual installation instructions remain available.
        }
        this.notify();
    }

    private notify(): void {
        for (const listener of this.subscribers) listener();
    }
}

let installation: BrowserInstallation | undefined;

export function browserInstallation(): BrowserInstallation {
    return installation ??= new BrowserInstallation(window, isInstalledApplication);
}
