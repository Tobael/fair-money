import { describe, expect, it } from 'vitest';
import { inviteReference, inviteTokenFromUrl } from './LinkReceiver';

describe('inviteTokenFromUrl', () => {
    it.each([
        ['https://join.example/join?token=abc-123', 'abc-123'],
        ['https://join.example/join?token=ciphertext#key=secret_key', 'ciphertext#key=secret_key'],
        ['https://join.example/invite/abc-123', 'abc-123'],
        ['https://join.example/join/abc%20123', 'abc 123'],
        ['https://join.example/invite/ciphertext#key=secret_key', 'ciphertext#key=secret_key'],
    ])('extracts supported invite URL %s', (url, token) => {
        expect(inviteTokenFromUrl(url)).toBe(token);
    });

    it.each([
        'not a URL',
        'http://join.example/join?token=abc',
        'file:///invite/abc',
        'https://join.example/join',
        'https://join.example/dashboard?token=abc',
        'https://join.example/invite/a/b',
    ])('rejects unsupported URL %s', (url) => {
        expect(inviteTokenFromUrl(url)).toBeNull();
        expect(inviteReference(url)).toBe(url);
    });
});

describe('inviteReference', () => {
    it('passes canonical URLs and compact references through to the protocol parser', () => {
        const url = 'https://join.example/invite/abc?source=chat#key=example';
        expect(inviteReference(url)).toBe(url);
        expect(inviteReference('abc#key=example')).toBe('abc#key=example');
    });
});
