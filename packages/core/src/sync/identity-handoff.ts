import { hash } from '../crypto.js';
import { createGroupAccessV3 } from '../protocol-v3/group-access.js';
import { groupAccessV3Schema, type GroupAccessV3 } from '../protocol-v3/storage.js';
import type { GroupId } from '../types.js';
import { createRecordCipher } from './group-cipher.js';
import { RelayTransport } from './relay-transport.js';

const lifetime = 5 * 60_000;
const partBytes = 60 * 1024;
// Leave room for ordinary group traffic under the default 30 new namespaces/minute limit.
const maxParts = 24;
const encoder = new TextEncoder();

export interface IdentityHandoff {
    access: GroupAccessV3;
    expires: number;
    parts: number;
}

function recordId({ expires, parts }: IdentityHandoff): string {
    return hash(encoder.encode(`fair-money:v3:identity-handoff:1:${expires}:${parts}`));
}

function namespace(id: string, index: number): GroupId {
    // Each disposable namespace holds one record. Reserve the last byte for the part number.
    return (id.slice(0, -2) + index.toString(16).padStart(2, '0')) as GroupId;
}

function checkExpiry(expires: number): void {
    if (expires <= Date.now() || expires > Date.now() + lifetime) throw new Error('Expired transfer');
}

export function parseIdentityHandoff(fragment: string): IdentityHandoff {
    if (fragment.length > 1024) throw new Error('Invalid transfer');
    const params = new URLSearchParams(fragment.replace(/^#/, ''));
    const fields = ['v', 'id', 'relay', 'cap', 'key', 'expires', 'parts'];
    if (params.size !== fields.length || fields.some(field => params.getAll(field).length !== 1)) {
        throw new Error('Invalid transfer');
    }
    const expires = Number(params.get('expires'));
    const parts = Number(params.get('parts'));
    if (params.get('v') !== '1' || !Number.isSafeInteger(expires) ||
        !Number.isInteger(parts) || parts < 1 || parts > maxParts) throw new Error('Invalid transfer');
    checkExpiry(expires);
    const access = groupAccessV3Schema.parse({
        groupId: params.get('id'),
        relayUrl: params.get('relay'),
        relayGroupCapability: params.get('cap'),
        groupSecret: params.get('key'),
        relayCipherVersion: 1,
    });
    if (new URL(access.relayUrl).search || !access.groupId.endsWith('00')) throw new Error('Invalid transfer');
    return { access, expires, parts };
}

function relayFor({ access, parts }: IdentityHandoff): RelayTransport {
    const groupCapabilities: Record<string, string> = {};
    for (let index = 0; index < parts; index++) {
        groupCapabilities[namespace(access.groupId, index)] = access.relayGroupCapability;
    }
    const url = new URL(access.relayUrl);
    if (url.protocol === 'https:') url.protocol = 'wss:';
    return new RelayTransport({ url: url.href, groupCapabilities });
}

export async function publishIdentityHandoff(snapshot: string, relayUrl: string): Promise<{ fragment: string; expires: number }> {
    const access = createGroupAccessV3(namespace(crypto.randomUUID(), 0), relayUrl);
    if (new URL(relayUrl).search) throw new Error('Invalid relay');
    const plaintext = encoder.encode(snapshot);
    // The v1 record envelope adds a version byte, a 12-byte nonce and a 16-byte tag.
    const parts = Math.ceil((plaintext.length + 29) / partBytes);
    if (parts > maxParts) throw new Error('TRANSFER_TOO_LARGE');
    const expires = Date.now() + lifetime;
    const handoff = { access, expires, parts };
    const params = new URLSearchParams({
        v: '1', id: access.groupId, relay: relayUrl, cap: access.relayGroupCapability,
        key: access.groupSecret, expires: String(expires), parts: String(parts),
    });
    const fragment = '#' + params.toString();
    if (fragment.length > 1024) throw new Error('Invalid relay');
    const ciphertext = createRecordCipher(access).encrypt(plaintext, recordId(handoff));
    const relay = relayFor(handoff);
    try {
        await relay.connectDisposable(access.groupId as GroupId);
        for (let index = 0; index < parts; index++) {
            const bytes = ciphertext.subarray(index * partBytes, (index + 1) * partBytes);
            await relay.publishDisposableEntry(namespace(access.groupId, index), {
                operationId: hash(bytes),
                encryptedOperation: btoa(String.fromCharCode(...bytes)),
            });
        }
        checkExpiry(expires);
    } finally {
        await relay.disconnectAll();
    }
    return { fragment, expires };
}

export async function consumeIdentityHandoff(fragment: string): Promise<string> {
    const handoff = parseIdentityHandoff(fragment);
    const { access, parts, expires } = handoff;
    const relay = relayFor(handoff);
    const ciphertext = new Uint8Array(parts * partBytes);
    let offset = 0;
    try {
        await relay.connectDisposable(access.groupId as GroupId);
        for (let index = 0; index < parts; index++) {
            const entries = await relay.consumeEntries(namespace(access.groupId, index));
            if (entries.length !== 1 || !entries[0]) throw new Error('Missing transfer');
            const bytes = Uint8Array.from(atob(entries[0].encryptedOperation), char => char.charCodeAt(0));
            if (!bytes.length || bytes.length > partBytes || (index < parts - 1 && bytes.length !== partBytes)
                || hash(bytes) !== entries[0].operationId) throw new Error('Invalid transfer');
            ciphertext.set(bytes, offset);
            offset += bytes.length;
        }
    } finally {
        await relay.disconnectAll();
    }
    checkExpiry(expires);
    const plaintext = createRecordCipher(access).decrypt(ciphertext.subarray(0, offset), recordId(handoff));
    return new TextDecoder('utf-8', { fatal: true }).decode(plaintext);
}
