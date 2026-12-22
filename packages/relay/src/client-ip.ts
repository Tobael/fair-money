import type { IncomingMessage } from 'node:http';
import { isIP } from 'node:net';
import type { RelayConfig } from './config.js';

// Only trust a header when the relay is inaccessible except through the proxy.
// The homelab router verifies Cloudflare peers before forwarding its IP header.
export function clientIp(req: Pick<IncomingMessage, 'headers' | 'socket'>, config: Pick<RelayConfig, 'trustProxy' | 'trustProxyClientIpHeader'>): string {
    if (!config.trustProxy) return req.socket.remoteAddress ?? 'unknown';
    const forwarded = req.headers[config.trustProxyClientIpHeader];
    if (typeof forwarded !== 'string') return req.socket.remoteAddress ?? 'unknown';
    const ip = config.trustProxyClientIpHeader === 'x-forwarded-for'
        ? forwarded.split(',')[0]?.trim() ?? ''
        : forwarded.trim();
    return isIP(ip) ? ip : 'unknown';
}


/** Collapse temporary IPv6 addresses within the same /64 into one rate-limit source. */
export function rateLimitSource(ip: string): string {
    if (isIP(ip) !== 6) return ip;
    const canonical = new URL(`http://[${ip}]`).hostname.slice(1, -1);
    const [left, right] = canonical.split('::');
    const before = left ? left.split(':') : [];
    const after = right ? right.split(':') : [];
    const segments = right === undefined ? before : [...before, ...Array(8 - before.length - after.length).fill('0'), ...after];
    if (segments.slice(0, 5).every(segment => segment === '0') && segments[5] === 'ffff') {
        const first = Number.parseInt(segments[6]!, 16);
        const second = Number.parseInt(segments[7]!, 16);
        return [first >> 8, first & 255, second >> 8, second & 255].join('.');
    }
    return segments.slice(0, 4).join(':') + '::/64';
}
