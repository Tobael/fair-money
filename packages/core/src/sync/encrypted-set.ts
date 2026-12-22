import type { GroupId } from '../types.js';
import { relayNamespaceId, type GroupAccessV2 } from '../protocol-v2/storage.js';
import { createRecordCipher } from './group-cipher.js';
import { RelayTransport } from './relay-transport.js';
import type { Transport, TransportEntry } from './transport.js';

function decodeBase64(value: string): Uint8Array {
    const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}
function encodeBase64(value: Uint8Array): string {
    const chunks: string[] = [];
    for (let offset = 0; offset < value.length; offset += 32768) {
        chunks.push(String.fromCharCode(...value.subarray(offset, offset + 32768)));
    }
    return btoa(chunks.join(''));
}
export function createRelayForAccess(access: GroupAccessV2): Transport {
    const url = new URL(access.relayUrl);
    if (url.protocol === 'https:') url.protocol = 'wss:';
    if (url.protocol === 'http:') url.protocol = 'ws:';
    return new RelayTransport({ url: url.toString(), groupCapabilities: { [relayNamespaceId(access)]: access.relayGroupCapability } });
}

/** Fetch, validate/merge, republish the durable set, then perform a read barrier. */
export async function exchangeEncryptedSet<T>(options: {
    access: GroupAccessV2;
    transport?: Transport;
    parse: (value: unknown, operationId: string) => T;
    local: () => Promise<readonly T[]>;
    known?: () => Promise<readonly T[]>;
    id: (record: T) => string;
    accept: (records: T[]) => Promise<void>;
}): Promise<void> {
    const { access } = options;
    const transport = options.transport ?? createRelayForAccess(access);
    const groupId = relayNamespaceId(access) as GroupId;
    const cipher = createRecordCipher(access);
    const decode = (entries: TransportEntry[]) => {
        const records: T[] = [];
        for (const entry of entries) {
            try {
                records.push(options.parse(
                    JSON.parse(new TextDecoder().decode(cipher.decrypt(decodeBase64(entry.encryptedOperation), entry.operationId))),
                    entry.operationId,
                ));
            } catch {
                // An untrusted relay may supply malformed or unauthentic records.
            }
        }
        return records;
    };
    const publish = (record: T) => transport.publishEntry(groupId, {
        operationId: options.id(record),
        encryptedOperation: encodeBase64(cipher.encrypt(new TextEncoder().encode(JSON.stringify(record)), options.id(record))),
    });
    try {
        await transport.connect(groupId);
        const inventory = transport.getOperationIds?.bind(transport);
        const fetchByIds = transport.getOperationsByIds?.bind(transport);
        if (inventory && fetchByIds) {
            const known = await (options.known ?? options.local)();
            const knownIds = new Set(known.map(options.id));
            const remoteIds = new Set(await inventory(groupId));
            const received = decode(await fetchByIds(groupId, [...remoteIds].filter(id => !knownIds.has(id))));
            await options.accept(received);
            const missing = (await options.local()).filter(record => !remoteIds.has(options.id(record)));
            for (const record of missing) await publish(record);
            if (missing.length) {
                const barrier = new Set(await inventory(groupId));
                if (missing.some(record => !barrier.has(options.id(record)))) throw new Error('Relay did not retain published records');
                const acceptedIds = new Set((await (options.known ?? options.local)()).map(options.id));
                await options.accept(decode(await fetchByIds(groupId, [...barrier].filter(id => !acceptedIds.has(id)))));
            }
        } else {
            const first = decode(await transport.getOperations(groupId));
            await options.accept(first);
            const remoteIds = new Set(first.map(options.id));
            const local = await options.local();
            const missing = local.filter(record => !remoteIds.has(options.id(record)));
            if (missing.length === 0) return;
            for (const record of missing) await publish(record);
            const remote = decode(await transport.getOperations(groupId));
            const ids = new Set(remote.map(options.id));
            if (missing.some(record => !ids.has(options.id(record)))) throw new Error('Relay did not retain published records');
            await options.accept(remote);
        }
    } finally {
        await transport.disconnectAll();
    }
}
