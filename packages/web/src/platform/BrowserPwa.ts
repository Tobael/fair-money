import { BrowserDeviceInfo, type MobilePlatform } from './BrowserDeviceInfo';

/** Register the production application shell. Local development uses Vite directly. */
export async function registerApplicationWorker(): Promise<void> {
    if (!import.meta.env.PROD) return;
    try {
        await navigator.serviceWorker?.register('/service-worker.js', { updateViaCache: 'none' });
    } catch {
        // Embedded browsers can deny even the serviceWorker property access.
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

type InstallationStatus = 'manual' | 'prompt' | 'installed' | 'embedded' | 'hidden';

interface AppInstallPrompt extends Event {
    prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Retain the browser's one-use installation prompt across route changes. */
export class BrowserInstallation {
    readonly platform: MobilePlatform | null;
    private promptEvent: AppInstallPrompt | null = null;
    private installed = false;
    private readonly embedded: boolean;
    private warningDismissed = false;
    private readonly subscribers = new Set<() => void>();
    private readonly standalone: () => boolean;

    constructor(events: EventTarget, standalone: () => boolean, platform: MobilePlatform | null, embedded = false) {
        this.standalone = standalone;
        this.platform = platform;
        this.embedded = embedded;
        // Leave the browser's own install UI available outside the mobile promotion.
        if (!platform || embedded || standalone()) return;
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
        if (!this.platform || this.standalone()) return 'hidden';
        if (this.embedded) return this.warningDismissed ? 'hidden' : 'embedded';
        if (this.installed) return 'installed';
        return this.promptEvent ? 'prompt' : 'manual';
    };

    continueHere = (): void => {
        this.warningDismissed = true;
        this.notify();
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
    if (!installation) {
        const device = new BrowserDeviceInfo();
        installation = new BrowserInstallation(window, isInstalledApplication, device.mobilePlatform, device.embedded);
    }
    return installation;
}
