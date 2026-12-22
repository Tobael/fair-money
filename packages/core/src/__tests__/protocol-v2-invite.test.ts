import { describe, expect, it } from 'vitest';
import { gcm } from '@noble/ciphers/aes';
import { canonicalize } from '../crypto.js';
import { encodeBase64Url } from '../encoding.js';

import {
    createInviteV2,
    InviteParseError,
    parseInviteV2,
    type InvitePayloadV2,
} from '../protocol-v2/index.js';

const payload: InvitePayloadV2 = {
    protocolVersion: 2,
    groupId: '018cc251-f400-7000-8000-000000000001',
    relayUrl: 'wss://relay.example/sync',
    relayGroupCapability: 'A'.repeat(43),
    groupSecret: 'B'.repeat(42) + 'A',
    scope: 'targeted',
    participantId: '018cc251-f400-7000-8000-000000000003',
    capabilityId: '018cc251-f400-7000-8000-000000000004',
    claimSecret: 'C'.repeat(42) + 'A',
    issueOperationId: 'd'.repeat(64),
    displayExpiresAt: 1767830400000,
};

describe('protocol v2 encrypted invitations', () => {
    it('round-trips a strictly validated invite through its HTTPS URL', () => {
        const invite = createInviteV2(payload, 'https://join.example');
        expect(invite.url).toMatch(/^https:\/\/join\.example\/invite\/.+#key=/);
        expect(parseInviteV2(invite.url)).toEqual(payload);
        expect(parseInviteV2(`${invite.token}#key=${invite.decryptionKey}`)).toEqual(payload);
        expect(invite.token.startsWith('1.')).toBe(true);
        expect(invite.url.length).toBeLessThan(450);
    });

    it('reads previously shared unversioned JSON invitations', () => {
        const key = new Uint8Array(32).fill(7);
        const nonce = new Uint8Array(12).fill(8);
        const ciphertext = gcm(key, nonce, new TextEncoder().encode('fair-money:v2:invite')).encrypt(canonicalize(payload));
        const token = encodeBase64Url(Uint8Array.from([...nonce, ...ciphertext]));
        expect(parseInviteV2(`https://join.example/invite/${token}#key=${encodeBase64Url(key)}`)).toEqual(payload);
    });

    it('round-trips generic compact invites with an explicit relay cipher version', () => {
        const { participantId: _participant, ...generic } = payload;
        const value = { ...generic, scope: 'any-unclaimed-slot' as const, relayCipherVersion: 1 as const };
        const invite = createInviteV2(value, 'https://join.example');
        expect(invite.url.length).toBeLessThan(425);
        expect(parseInviteV2(invite.url)).toEqual(value);
    });

    it('uses the authenticated format 2 prefix for reusable open invites', () => {
        const { participantId: _participant, ...generic } = payload;
        const value = { ...generic, scope: 'any-unclaimed-slot-reusable' as const };
        const invite = createInviteV2(value, 'https://join.example');
        expect(invite.token.startsWith('2.')).toBe(true);
        expect(invite.url.length).toBeLessThan(430);
        expect(parseInviteV2(invite.url)).toEqual(value);
        expect(() => parseInviteV2(`1.${invite.token.slice(2)}#key=${invite.decryptionKey}`)).toThrow('tampered');
    });

    it('keeps the decryption key and plaintext fields out of the server request path', () => {
        const invite = createInviteV2(payload, 'https://join.example');
        const url = new URL(invite.url);
        expect(url.pathname).not.toContain(invite.decryptionKey);
        expect(url.pathname).not.toContain(payload.groupId);
        expect(url.pathname).not.toContain(payload.relayUrl);
        expect(url.pathname).not.toContain(payload.claimSecret);
        expect(() => parseInviteV2(`https://join.example${url.pathname}`)).toThrow('missing its decryption key');
        expect(() => parseInviteV2(invite.token)).toThrow('missing its decryption key');
        expect(() => parseInviteV2(`${invite.token}#key=`)).toThrow('missing its decryption key');
    });

    it('rejects tampered ciphertext and incorrect fragment keys', () => {
        const invite = createInviteV2(payload, 'https://join.example');
        const replacement = invite.token[2] === 'A' ? 'B' : 'A';
        const tampered = `1.${replacement}${invite.token.slice(3)}#key=${invite.decryptionKey}`;
        expect(() => parseInviteV2(tampered)).toThrow('tampered');
        expect(() => parseInviteV2(`${invite.token}#key=${'D'.repeat(43)}`)).toThrow('tampered');
        expect(() => parseInviteV2(`${invite.token.slice(0, -4)}#key=${invite.decryptionKey}`)).toThrow('tampered');
        expect(() => parseInviteV2(`${invite.token}#key=${invite.decryptionKey.slice(0, -1)}`)).toThrow('tampered');
        expect(() => parseInviteV2('not a link')).toThrow(InviteParseError);
        expect(() => parseInviteV2(`${invite.token.slice(2)}#key=${invite.decryptionKey}`)).toThrow('tampered');
        expect(() => parseInviteV2(`2.${invite.token.slice(2)}#key=${invite.decryptionKey}`)).toThrow('tampered');
        expect(() => parseInviteV2(`3.${invite.token.slice(2)}#key=${invite.decryptionKey}`)).toThrow('Invalid');
        expect(() => parseInviteV2(`4.${invite.token.slice(2)}#key=${invite.decryptionKey}`)).toThrow('Invalid');
        expect(() => parseInviteV2(`5.${invite.token.slice(2)}#key=${invite.decryptionKey}`)).toThrow('Unsupported invite version');
    });

    it('rejects insecure join and relay URLs', () => {
        expect(() => createInviteV2(payload, 'http://join.example')).toThrow('HTTPS');
        expect(() => createInviteV2({ ...payload, relayUrl: 'http://relay.example' }, 'https://join.example'))
            .toThrow();
    });

    it('allows insecure loopback URLs only for local development', () => {
        const invite = createInviteV2(
            { ...payload, relayUrl: 'ws://localhost:8787/ws' },
            'http://localhost:5173',
        );
        expect(invite.url).toMatch(/^http:\/\/localhost:5173\/invite\//);
        expect(parseInviteV2(invite.url).relayUrl).toBe('ws://localhost:8787/ws');
        expect(() => createInviteV2(
            { ...payload, relayUrl: 'ws://relay.example/ws' },
            'https://join.example',
        )).toThrow();
    });
});
