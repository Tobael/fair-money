import { describe, expect, it } from 'vitest';
import { createInviteV2, parseInviteV2, type InvitePayloadV2 } from '@splitledger/core';
import { postAuthRoute } from './post-auth-route';
import { inviteReference, inviteTokenFromUrl } from '../platform/LinkReceiver';

describe('postAuthRoute', () => {
    it('returns ordinary logins to the group dashboard', () => {
        expect(postAuthRoute('/settings', '', '#section')).toBe('/dashboard');
        expect(postAuthRoute('/', '', '')).toBe('/dashboard');
    });

    it('preserves invitation destinations', () => {
        expect(postAuthRoute('/invite/token', '?source=message', '')).toBe('/invite/token?source=message');
        expect(postAuthRoute('/join', '?token=value', '')).toBe('/join?token=value');
    });

    it('keeps the invite decryption key available after onboarding', () => {
        const original = new URL('https://join.example/invite/ciphertext?source=message#key=test-key');
        const destination = new URL(postAuthRoute(original.pathname, original.search, original.hash), original.origin);
        expect(destination.href).toBe(original.href);
        expect(inviteTokenFromUrl(destination.href)).toBe('ciphertext#key=test-key');
    });

    it('preserves compact invitation references on the join route', () => {
        const original = new URL('https://join.example/join?token=ciphertext%23key%3Dtest-key');
        const destination = new URL(postAuthRoute(original.pathname, original.search, original.hash), original.origin);
        expect(inviteTokenFromUrl(destination.href)).toBe('ciphertext#key=test-key');
    });

    it.each(['targeted', 'any-unclaimed-slot', 'any-unclaimed-slot-reusable'] as const)('decrypts a %s invite after onboarding and direct opening', (scope) => {
        const payload: InvitePayloadV2 = {
            protocolVersion: 2,
            groupId: '018cc251-f400-7000-8000-000000000001',
            relayUrl: 'wss://relay.example/ws',
            relayGroupCapability: 'A'.repeat(43),
            groupSecret: 'B'.repeat(42) + 'A',
            scope,
            ...(scope === 'targeted' ? { participantId: '018cc251-f400-7000-8000-000000000003' } : {}),
            capabilityId: '018cc251-f400-7000-8000-000000000004',
            claimSecret: 'C'.repeat(42) + 'A',
            issueOperationId: 'd'.repeat(64),
        };
        const { url, token } = createInviteV2(payload, 'https://join.example');
        const original = new URL(url);
        original.searchParams.set('source', 'message');
        const destination = new URL(postAuthRoute(original.pathname, original.search, original.hash), original.origin);
        const openedReference = inviteTokenFromUrl(original.href);
        const onboardedReference = inviteTokenFromUrl(destination.href);
        expect(openedReference).toBeTruthy();
        expect(onboardedReference).toBe(openedReference);
        expect(parseInviteV2(onboardedReference!)).toEqual(payload);

        // A browser or redirect that removes the fragment leaves only the ciphertext.
        const strippedReference = inviteTokenFromUrl(original.origin + original.pathname + original.search);
        expect(() => parseInviteV2(strippedReference!)).toThrow('missing its decryption key');
        expect(parseInviteV2(original.href)).toEqual(payload);
        for (const [route, search] of [['/join', '?token=' + token], ['/invite', '?token=' + token], ['/join/' + token, '']]) {
            const path = postAuthRoute(route, search, original.hash);
            expect(path).toBe(route + search + original.hash);
            expect(parseInviteV2(inviteReference(original.origin + path))).toEqual(payload);
        }
    });
});
