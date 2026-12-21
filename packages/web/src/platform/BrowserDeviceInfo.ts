import type { DeviceInfo } from './DeviceInfo';

export type MobilePlatform = 'ios' | 'android';

function detectMobilePlatform(userAgent: string, maxTouchPoints: number): MobilePlatform | null {
    // iPadOS can request desktop sites with a Macintosh user agent.
    if (/iPad|iPhone|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)) {
        return 'ios';
    }
    if (/Android/i.test(userAgent) && !/Android TV|Smart-TV|\bTV\b/i.test(userAgent)) return 'android';
    return null;
}

function looksEmbedded(platform: MobilePlatform | null, userAgent: string): boolean {
    if (!platform) return false;
    if (/\b(?:FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Telegram|TikTok|BytedanceWebview)\b/i.test(userAgent)) return true;
    if (platform === 'android') return /;\s*wv\b/i.test(userAgent);
    // A bare mobile WebKit user agent is typical of WKWebView. Apps can override it.
    return /AppleWebKit\/.*Mobile\//i.test(userAgent) && !/Safari\/|CriOS\/|FxiOS\/|EdgiOS\/|OPiOS\//i.test(userAgent);
}

export class BrowserDeviceInfo implements DeviceInfo {
    readonly mobilePlatform: MobilePlatform | null;
    readonly embedded: boolean;
    private readonly deviceLabel: string;

    constructor(userAgent = navigator.userAgent, maxTouchPoints = navigator.maxTouchPoints) {
        this.mobilePlatform = detectMobilePlatform(userAgent, maxTouchPoints);
        this.embedded = looksEmbedded(this.mobilePlatform, userAgent);
        if (this.mobilePlatform === 'ios') this.deviceLabel = 'iOS Device';
        else if (this.mobilePlatform === 'android') this.deviceLabel = 'Android Device';
        else if (/Mac OS X/.test(userAgent)) this.deviceLabel = 'Mac';
        else if (/Windows/.test(userAgent)) this.deviceLabel = 'Windows PC';
        else this.deviceLabel = 'Browser';
    }

    deviceName(displayName: string): string {
        return `${displayName}'s ${this.deviceLabel}`.slice(0, 100);
    }
}
