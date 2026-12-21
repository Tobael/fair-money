import { describe, expect, it } from 'vitest';
import { BrowserDeviceInfo } from './BrowserDeviceInfo';

describe('BrowserDeviceInfo', () => {
    it.each([
        ['Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Mobile Safari/537.36', true],
        ['Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36', false],
        ['iPhone AppleWebKit/605.1.15 Mobile/15E148', true],
        ['iPhone AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', false],
        ['iPhone AppleWebKit/605.1.15 FxiOS/100 Mobile/15E148', false],
        ['iPhone Mobile Safari/604.1 [FBAN/FBIOS;FBAV/1]', true],
        ['Android 15 Instagram 123', true],
        ['Android 14 Telegram/11', true],
        ['iPhone WhatsApp/2', true],
        ['Windows NT 10.0 WhatsApp/2', false],
    ])('recognizes likely embedded mobile browsers in %s', (agent, expected) => {
        expect(new BrowserDeviceInfo(agent, 5).embedded).toBe(expected);
    });

    it.each([
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', "Alex's iOS Device"],
        ['Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)', "Alex's Mac"],
        ['Mozilla/5.0 (Linux; Android 15; Pixel 9)', "Alex's Android Device"],
        ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', "Alex's Windows PC"],
        ['Mozilla/5.0 (X11; Linux x86_64)', "Alex's Browser"],
    ])('maps a browser user agent to a device name', (userAgent, expected) => {
        expect(new BrowserDeviceInfo(userAgent, 0).deviceName('Alex')).toBe(expected);
    });

    it.each([
        ['iPhone; CPU iPhone OS like Mac OS X', 1, 'ios'],
        ['iPad; CPU OS like Mac OS X', 5, 'ios'],
        ['Macintosh; Intel Mac OS X', 5, 'ios'],
        ['Macintosh; Intel Mac OS X', 0, null],
        ['Linux; Android 14; Tablet', 5, 'android'],
        ['Linux; Android 14; Mobile', 5, 'android'],
        ['Linux; Android TV', 0, null],
        ['Windows NT 10.0; Win64; x64', 10, null],
        ['X11; Linux x86_64', 0, null],
    ] as const)('detects mobile platforms for %s with %i touch points', (agent, points, platform) => {
        expect(new BrowserDeviceInfo(agent, points).mobilePlatform).toBe(platform);
    });
});
