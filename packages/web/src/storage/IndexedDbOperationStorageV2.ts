import {
    appendBatchV2,
    type AppendCommandV2,
    type SigningKeyPair,
    type GroupStateV2,
    signedOperationV2Schema,
    storedRootIdentitySchema,
    deviceIdentitySchema,
    ensureDeviceKeyAgreement,
    parseIdentityDirectoryRecord,
    verifyOperationV2,
    signingSuiteForKey,
    type DeviceSigningUpgrade,
    type IdentityDirectoryRecord,
    deriveGroupStateV2,
    groupAccessV2Schema,
    groupAccessMatches,
    archiveGroupAccess,
    assertRotatedAccessV2,
    type GroupAccessStorageV2,
    type GroupAccessV2,
    type OperationStorageV2,
    type SignedOperationV2,
} from '@fair-money/core';
import type { IdentityStore, StoredIdentity, StoredRootIdentity } from './IdentityStore';

const DATABASE_NAME = 'fair-money-v2';
const DATABASE_VERSION = 3;
const OPERATIONS = 'operations';
const GROUP_ACCESS = 'groupAccess';
const DIRECTORY_RECORDS = 'directoryRecords';
const HIDDEN_GROUPS = 'hiddenGroups';
const IDENTITY = 'identity';

interface StoredOperationV2 {
    operationId: string;
    groupId: string;
    operation: SignedOperationV2;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
    });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
    return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed'));
        transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
    });
}

/** Clean v2-only browser operation store. It does not read or migrate the legacy ledger database. */
export class IndexedDbOperationStorageV2 implements OperationStorageV2, GroupAccessStorageV2, IdentityStore {
    private readonly databaseName: string;
    private connection?: Promise<IDBDatabase>;

    constructor(databaseName = DATABASE_NAME) {
        this.databaseName = databaseName;
    }

    private get database(): Promise<IDBDatabase> {
        return this.connection ??= this.open(this.databaseName);
    }

    private open(databaseName: string): Promise<IDBDatabase> {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(databaseName, DATABASE_VERSION);
            request.onupgradeneeded = () => {
                const database = request.result;
                // Pre-release v2 storage has no migration contract. Reset obsolete
                // development schemas instead of retaining compatibility branches.
                for (const storeName of [...database.objectStoreNames]) {
                    database.deleteObjectStore(storeName);
                }
                const operations = database.createObjectStore(OPERATIONS, { keyPath: 'operationId' });
                operations.createIndex('groupId', 'groupId', { unique: false });
                database.createObjectStore(GROUP_ACCESS, { keyPath: 'groupId' });
                const directory = database.createObjectStore(DIRECTORY_RECORDS, { keyPath: 'recordId' });
                directory.createIndex('directoryId', 'directoryId');
                database.createObjectStore(HIDDEN_GROUPS);
                database.createObjectStore(IDENTITY);
            };
            request.onsuccess = () => {
                const database = request.result;
                database.onversionchange = () => database.close();
                resolve(database);
            };
            request.onerror = () => reject(request.error ?? new Error('Unable to open protocol-v2 IndexedDB'));
            request.onblocked = () => reject(new Error('Protocol-v2 IndexedDB is blocked by another Fair Money tab'));
        });
    }

    async putOperation(operation: SignedOperationV2): Promise<void> {
        await this.putOperations([operation]);
    }

    async putOperations(operations: readonly SignedOperationV2[]): Promise<void> {
        if (!operations.length) return;
        const parsed = operations.map(operation => signedOperationV2Schema.parse(operation));
        const transaction = (await this.database).transaction(OPERATIONS, 'readwrite');
        const done = transactionDone(transaction);
        const store = transaction.objectStore(OPERATIONS);
        try {
            const existing = await Promise.all(parsed.map(operation => requestResult(
                store.get(operation.operationId) as IDBRequest<StoredOperationV2 | undefined>,
            )));
            for (const [index, operation] of parsed.entries()) {
                if (existing[index] && existing[index]?.groupId !== operation.groupId) throw new Error('Operation ID already belongs to another group');
                store.put({ operationId: operation.operationId, groupId: operation.groupId, operation } satisfies StoredOperationV2);
            }
        } catch (error) {
            try { transaction.abort(); } catch { /* The browser may have aborted the transaction already. */ }
            await done.catch(() => undefined);
            throw error;
        }
        await done;
    }

    async appendReviewedChanges(
        { groupId, operationCount, frontier }: GroupStateV2,
        actor: SigningKeyPair,
        changes: readonly AppendCommandV2['payload'][],
    ): Promise<void> {
        const history = await this.getOperations(groupId);
        if (history.length !== operationCount || frontier.some(id => !history.some(op => op.operationId === id))) {
            throw new Error('Group changed since preview');
        }
        const additions = appendBatchV2({ history, actor }, changes);
        const transaction = (await this.database).transaction(OPERATIONS, 'readwrite');
        const done = transactionDone(transaction);
        const store = transaction.objectStore(OPERATIONS);
        try {
            const keys = new Set(await requestResult(store.index('groupId').getAllKeys(groupId)));
            if (history.length !== keys.size || history.some(op => !keys.has(op.operationId))) {
                throw new Error('History changed during review');
            }
            for (const operation of additions) {
                store.add({ operationId: operation.operationId, groupId, operation } satisfies StoredOperationV2);
            }
        } catch (error) {
            try { transaction.abort(); } catch { /* The browser may have aborted the transaction already. */ }
            await done.catch(() => undefined);
            throw error;
        }
        await done;
    }

    async getOperation(operationId: string): Promise<SignedOperationV2 | null> {
        const transaction = (await this.database).transaction(OPERATIONS, 'readonly');
        const stored = await requestResult(
            transaction.objectStore(OPERATIONS).get(operationId) as IDBRequest<StoredOperationV2 | undefined>,
        );
        return stored ? signedOperationV2Schema.parse(stored.operation) : null;
    }

    async getOperations(groupId: string): Promise<SignedOperationV2[]> {
        const transaction = (await this.database).transaction(OPERATIONS, 'readonly');
        const records = await requestResult(
            transaction.objectStore(OPERATIONS).index('groupId').getAll(groupId) as IDBRequest<StoredOperationV2[]>,
        );
        return records
            .map(({ operation }) => signedOperationV2Schema.parse(operation))
            .sort((a, b) => a.lamportClock - b.lamportClock || (a.operationId < b.operationId ? -1 : a.operationId > b.operationId ? 1 : 0));
    }

    async getGroupIds(): Promise<string[]> {
        const transaction = (await this.database).transaction([OPERATIONS, GROUP_ACCESS], 'readonly');
        const [records, accessKeys] = await Promise.all([requestResult(
            transaction.objectStore(OPERATIONS).getAll() as IDBRequest<StoredOperationV2[]>,
        ), requestResult(transaction.objectStore(GROUP_ACCESS).getAllKeys())]);
        return [...new Set([...records.map(({ groupId }) => groupId), ...accessKeys.map(String)])].sort();
    }

    async replaceGroups(groups: { access: GroupAccessV2; operations: SignedOperationV2[] }[], directoryRecords: IdentityDirectoryRecord[] = [], identity?: StoredIdentity | null): Promise<void> {
        const validated = groups.map(({ access, operations }) => {
            const parsedAccess = groupAccessV2Schema.parse(access);
            const parsedOperations = operations.map((operation) => signedOperationV2Schema.parse(operation));
            if (parsedOperations.some(({ groupId }) => groupId !== parsedAccess.groupId)) {
                throw new Error('Transferred history belongs to another group');
            }
            deriveGroupStateV2(parsedOperations);
            return { access: parsedAccess, operations: parsedOperations };
        });
        const parsedIdentity = identity ? this.validateIdentity(identity) : identity;
        const parsedDirectoryRecords = directoryRecords.map((record) => parseIdentityDirectoryRecord(record, record.ownerRootPublicKey, record.directoryId));
        const transaction = (await this.database).transaction([OPERATIONS, GROUP_ACCESS, DIRECTORY_RECORDS, HIDDEN_GROUPS, IDENTITY], 'readwrite');
        const done = transactionDone(transaction);
        const operationsStore = transaction.objectStore(OPERATIONS);
        const accessStore = transaction.objectStore(GROUP_ACCESS);
        operationsStore.clear();
        accessStore.clear();
        if (parsedIdentity === null) transaction.objectStore(IDENTITY).clear();
        else if (parsedIdentity) transaction.objectStore(IDENTITY).put(parsedIdentity, 'current');
        transaction.objectStore(DIRECTORY_RECORDS).clear();
        transaction.objectStore(HIDDEN_GROUPS).clear();
        for (const record of parsedDirectoryRecords) transaction.objectStore(DIRECTORY_RECORDS).put(record);
        for (const { access, operations } of validated) {
            accessStore.put(access);
            for (const operation of operations) {
                operationsStore.put({ operationId: operation.operationId, groupId: operation.groupId, operation } satisfies StoredOperationV2);
            }
        }
        await done;
    }

    // Compound keys keep presentation preferences separate from deletion markers.
    async setArchived(groupId: string, archived: boolean): Promise<void> {
        const transaction = (await this.database).transaction(HIDDEN_GROUPS, 'readwrite');
        const store = transaction.objectStore(HIDDEN_GROUPS);
        const key = ['archive', groupId];
        if (archived) store.put(true, key);
        else store.delete(key);
        await transactionDone(transaction);
    }

    async archivedGroupIds(): Promise<Set<string>> {
        const store = (await this.database).transaction(HIDDEN_GROUPS).objectStore(HIDDEN_GROUPS);
        const keys = await requestResult(store.getAllKeys());
        return new Set(keys.flatMap(key => Array.isArray(key) && key.length === 2
            && key[0] === 'archive' && typeof key[1] === 'string' ? [key[1]] : []));
    }

    async deleteGroup(groupId: string): Promise<void> {
        const transaction = (await this.database).transaction([OPERATIONS, GROUP_ACCESS, HIDDEN_GROUPS], 'readwrite');
        transaction.objectStore(HIDDEN_GROUPS).delete(['archive', groupId]);
        transaction.objectStore(HIDDEN_GROUPS).put(true, groupId);
        const store = transaction.objectStore(OPERATIONS);
        const keys = await requestResult(store.index('groupId').getAllKeys(groupId));
        for (const key of keys) store.delete(key);
        transaction.objectStore(GROUP_ACCESS).delete(groupId);
        await transactionDone(transaction);
    }

    async storeGroupAccess(access: GroupAccessV2): Promise<void> {
        const parsed = groupAccessV2Schema.parse(access);
        const transaction = (await this.database).transaction(GROUP_ACCESS, 'readwrite');
        const store = transaction.objectStore(GROUP_ACCESS);
        const existing = await requestResult(store.get(parsed.groupId)) as GroupAccessV2 | undefined;
        if (existing && !groupAccessMatches(existing, parsed)) {
            throw new Error('Group access conflicts with retained access');
        }
        store.put(existing && (existing.previousEpochs || parsed.previousEpochs) ? archiveGroupAccess(existing, parsed) : parsed);
        await transactionDone(transaction);
    }

    async advanceGroupAccess(previous: GroupAccessV2, next: GroupAccessV2): Promise<void> {
        await this.commitKeyRotation(previous, [], [], next);
    }

    async commitKeyRotation(previous: GroupAccessV2, expectedIds: string[], additions: SignedOperationV2[], next: GroupAccessV2): Promise<void> {
        const parsed = groupAccessV2Schema.parse(next);
        if (parsed.groupId !== previous.groupId) throw new Error('Rotation group mismatch');
        const transaction = (await this.database).transaction([GROUP_ACCESS, OPERATIONS, HIDDEN_GROUPS], 'readwrite');
        const done = transactionDone(transaction);
        const accesses = transaction.objectStore(GROUP_ACCESS);
        const operations = transaction.objectStore(OPERATIONS);
        try {
            const retained = await requestResult(accesses.get(previous.groupId)) as GroupAccessV2 | undefined;
            if (!retained || !groupAccessMatches(retained, previous) || await requestResult(transaction.objectStore(HIDDEN_GROUPS).get(previous.groupId))) {
                throw new Error('Group access changed during rotation');
            }
            const current = await requestResult(operations.index('groupId').getAll(previous.groupId)) as StoredOperationV2[];
            const expected = new Set(expectedIds);
            if (additions.length && (current.length !== expected.size || current.some(record => !expected.has(record.operationId)))) {
                throw new Error('History changed during key rotation');
            }
            const history = [...current.map(record => record.operation), ...additions];
            deriveGroupStateV2(history);
            assertRotatedAccessV2(parsed, history, true);
            for (const operation of additions) operations.put({ operationId: operation.operationId, groupId: operation.groupId, operation } satisfies StoredOperationV2);
            accesses.put(parsed);
        } catch (error) {
            try { transaction.abort(); } catch { /* Already aborted or completed. */ }
            await done.catch(() => undefined);
            throw error;
        }
        await done;
    }

    async getGroupAccess(groupId: string): Promise<GroupAccessV2 | null> {
        const transaction = (await this.database).transaction(GROUP_ACCESS, 'readonly');
        const stored = await requestResult(
            transaction.objectStore(GROUP_ACCESS).get(groupId) as IDBRequest<GroupAccessV2 | undefined>,
        );
        return stored ? groupAccessV2Schema.parse(stored) : null;
    }

    async deleteGroupAccess(groupId: string): Promise<void> {
        const transaction = (await this.database).transaction(GROUP_ACCESS, 'readwrite');
        transaction.objectStore(GROUP_ACCESS).delete(groupId);
        await transactionDone(transaction);
    }

    private validateIdentity(identity: StoredIdentity): StoredIdentity {
        const root = storedRootIdentitySchema.parse(identity.root) as StoredRootIdentity;
        const device = deviceIdentitySchema.parse(identity.device) as StoredIdentity['device'];
        if (device.rootPublicKey !== root.rootKeyPair.publicKey) throw new Error('Device does not belong to stored identity');
        return { root, device };
    }

    async loadIdentity(): Promise<StoredIdentity | null> {
        const transaction = (await this.database).transaction(IDENTITY, 'readonly');
        const stored = await requestResult(transaction.objectStore(IDENTITY).get('current')) as StoredIdentity | undefined;
        return stored ? this.validateIdentity(stored) : null;
    }

    async loadIdentityWithKeyAgreement(): Promise<StoredIdentity | null> {
        const transaction = (await this.database).transaction(IDENTITY, 'readwrite');
        const done = transactionDone(transaction);
        const store = transaction.objectStore(IDENTITY);
        const value = await requestResult(store.get('current')) as StoredIdentity | undefined;
        if (!value) {
            await done;
            return null;
        }
        const identity = this.validateIdentity(value);
        const device = ensureDeviceKeyAgreement(identity.device);
        if (device !== identity.device) store.put({ root: identity.root, device }, 'current');
        await done;
        return { root: identity.root, device };
    }

    /** Check writes before onboarding. The probe exists only inside this transaction. */
    async checkWritable(): Promise<void> {
        const transaction = (await this.database).transaction(IDENTITY, 'readwrite');
        const store = transaction.objectStore(IDENTITY);
        store.put(true, 'write-probe');
        const read = store.get('write-probe');
        store.delete('write-probe');
        await transactionDone(transaction);
        if (read.result !== true) throw new Error('IndexedDB write check failed');
    }

    async saveIdentity(identity: StoredIdentity): Promise<void> {
        const parsed = this.validateIdentity(identity);
        const transaction = (await this.database).transaction(IDENTITY, 'readwrite');
        const done = transactionDone(transaction);
        transaction.objectStore(IDENTITY).put(parsed, 'current');
        await done;
    }

    /** Save the successor key and its authorizations/revocations in one transaction. */
    async commitDeviceSigningUpgrade(upgrade: DeviceSigningUpgrade): Promise<StoredIdentity> {
        const device = deviceIdentitySchema.parse(upgrade.device) as StoredIdentity['device'];
        if (device.rootPublicKey !== upgrade.rootPublicKey || signingSuiteForKey(device.deviceKeyPair.publicKey) !== 'ml-dsa-65') {
            throw new Error('Invalid successor device credential');
        }
        const operations = upgrade.operations.map(verifyOperationV2);
        const records = upgrade.directoryRecords.map((record) => parseIdentityDirectoryRecord(record, upgrade.rootPublicKey, upgrade.directoryId));
        const transaction = (await this.database).transaction([IDENTITY, DIRECTORY_RECORDS, OPERATIONS, HIDDEN_GROUPS], 'readwrite');
        const done = transactionDone(transaction);
        const identityStore = transaction.objectStore(IDENTITY);
        const operationStore = transaction.objectStore(OPERATIONS);
        const directoryStore = transaction.objectStore(DIRECTORY_RECORDS);
        try {
            const stored = await requestResult(identityStore.get('current')) as StoredIdentity | undefined;
            if (!stored || stored.root.rootKeyPair.publicKey !== upgrade.rootPublicKey
                || stored.root.directoryAccess.groupId !== upgrade.directoryId
                || stored.device.deviceKeyPair.publicKey !== upgrade.previousDevicePublicKey) {
                throw new Error('Identity changed during device upgrade');
            }
            const directory = await requestResult(directoryStore.index('directoryId').getAll(upgrade.directoryId)) as IdentityDirectoryRecord[];
            if (directory.some(({ ownerRootPublicKey, payload }) => ownerRootPublicKey === upgrade.rootPublicKey
                && payload.type === 'DeviceRevoked' && payload.devicePublicKey === upgrade.previousDevicePublicKey)) {
                throw new Error('Current device is revoked');
            }
            for (const groupId of new Set(operations.map((operation) => operation.groupId))) {
                if (await requestResult(transaction.objectStore(HIDDEN_GROUPS).get(groupId))) throw new Error('Group changed during device upgrade');
                const current = await requestResult(operationStore.index('groupId').getAll(groupId)) as StoredOperationV2[];
                deriveGroupStateV2([...current.map(({ operation }) => operation), ...operations.filter((operation) => operation.groupId === groupId)]);
            }
            const updated = { root: stored.root, device };
            for (const operation of operations) {
                operationStore.put({ operationId: operation.operationId, groupId: operation.groupId, operation } satisfies StoredOperationV2);
            }
            for (const record of records) directoryStore.put(record);
            identityStore.put(updated, 'current');
            await done;
            return updated;
        } catch (error) {
            try { transaction.abort(); } catch { /* Already aborted or completed. */ }
            await done.catch(() => undefined);
            throw error;
        }
    }

    async getDirectoryRecords(directoryId: string): Promise<IdentityDirectoryRecord[]> {
        const transaction = (await this.database).transaction(DIRECTORY_RECORDS, 'readonly');
        const records = await requestResult(transaction.objectStore(DIRECTORY_RECORDS).index('directoryId').getAll(directoryId)) as IdentityDirectoryRecord[];
        return records.map((record) => parseIdentityDirectoryRecord(record, record.ownerRootPublicKey, directoryId));
    }

    async putDirectoryRecords(records: IdentityDirectoryRecord[]): Promise<void> {
        const parsed = records.map((record) => parseIdentityDirectoryRecord(record, record.ownerRootPublicKey, record.directoryId));
        const transaction = (await this.database).transaction(DIRECTORY_RECORDS, 'readwrite');
        const done = transactionDone(transaction);
        for (const record of parsed) transaction.objectStore(DIRECTORY_RECORDS).put(record);
        await done;
    }

    async isGroupHidden(groupId: string): Promise<boolean> {
        const transaction = (await this.database).transaction(HIDDEN_GROUPS, 'readonly');
        return (await requestResult(transaction.objectStore(HIDDEN_GROUPS).get(groupId))) === true;
    }

    async close(): Promise<void> {
        (await this.connection)?.close();
    }
}
