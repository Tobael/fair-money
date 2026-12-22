import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
    createDeviceIdentity, deviceKeyAgreementPublicKey, createGroupAccessV2, createRootIdentity, GroupServiceV2, IdentitySyncService,
    parseIdentityDirectoryRecord, signIdentityDirectoryRecord, projectIdentityDirectory, exchangeEncryptedSet,
    generateKeyPair, appendCommandV2, relayNamespaceId, createRecordCipher, parseInviteV2,
    type GroupAccessV2, type SyncIdentity,
} from '@fair-money/core';
import { IndexedDbOperationStorageV2 } from '../storage/IndexedDbOperationStorageV2';
import { EncryptedRelay } from '../test/EncryptedRelay';
import { exportIdentitySnapshot, importIdentitySnapshot } from './identity-transfer';

const storages: IndexedDbOperationStorageV2[] = [];
const databases: string[] = [];
function storage() {
    const name = `identity-sync-${crypto.randomUUID()}`;
    databases.push(name);
    const value = new IndexedDbOperationStorageV2(name);
    storages.push(value);
    return value;
}
afterEach(async () => {
    await Promise.all(storages.splice(0).map((value) => value.close()));
    await Promise.all(databases.splice(0).map((name) => new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    })));
});
async function devices(legacy = false) {
    const source = storage();
    const root = legacy ? { rootKeyPair: generateKeyPair('ed25519'), displayName: 'Alice', createdAt: Date.now() } : createRootIdentity('Alice');
    const directoryAccess = createGroupAccessV2(crypto.randomUUID(), 'wss://directory.example/ws');
    if (legacy) delete directoryAccess.relayCipherVersion;
    const identity = { ...root, device: createDeviceIdentity(root.rootKeyPair, 'Phone', legacy ? 'ed25519' : 'ml-dsa-65'), directoryAccess };
    const sourceSync = new IdentitySyncService(source, identity);
    await sourceSync.registerDevice();
    const target = storage();
    const browser = await importIdentitySnapshot(await exportIdentitySnapshot(identity, source), 'Browser', target);
    return { source, target, identity, browser, sourceSync, targetSync: new IdentitySyncService(target, browser), relay: new EncryptedRelay() };
}
async function group(store: IndexedDbOperationStorageV2, identity: SyncIdentity, name: string, legacy = false) {
    const service = new GroupServiceV2(store);
    const state = await service.createGroup({ groupName: name, creatorDisplayName: 'Alice', creator: identity.rootKeyPair });
    await service.authorizeDevice(state.groupId, identity.rootKeyPair, identity.device.deviceKeyPair, identity.device.deviceName, deviceKeyAgreementPublicKey(identity.device));
    const access = createGroupAccessV2(state.groupId, 'wss://groups.example/ws');
    if (legacy) delete access.relayCipherVersion;
    await store.storeGroupAccess(access);
    return { service, state, access };
}

describe('automatic identity group discovery', () => {
    it('imports and synchronizes a legacy identity and existing encrypted namespace without changing its keys', async () => {
        const d = await devices(true);
        const first = await group(d.source, d.identity, 'Existing group', true);
        const history = await d.source.getOperations(first.state.groupId);
        expect(history.every((operation) => !operation.signatureSuite)).toBe(true);
        expect((await d.sourceSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        expect((await d.targetSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        expect(await d.target.getGroupAccess(first.state.groupId)).toEqual(first.access);
        expect(await d.target.getOperations(first.state.groupId)).toEqual(expect.arrayContaining(history));
        await expect(d.target.storeGroupAccess({ ...first.access, relayCipherVersion: 1 })).rejects.toThrow('conflicts');
    });

    it('atomically upgrades an existing device signing key while keeping the legacy root and groups', async () => {
        const d = await devices(true);
        await d.source.saveIdentity({ root: {
            rootKeyPair: d.identity.rootKeyPair, displayName: d.identity.displayName,
            createdAt: d.identity.createdAt, directoryAccess: d.identity.directoryAccess,
        }, device: d.identity.device });
        const first = await group(d.source, d.identity, 'Existing group', true);
        const expense = { description: 'Existing expense', amountMinorUnits: 300, currency: 'EUR', paidBy: first.state.creatorParticipantId, splits: { [first.state.creatorParticipantId]: 300 } };
        const original = await first.service.createExpense(first.state.groupId, d.identity.device.deviceKeyPair, expense);
        const upgrade = await d.sourceSync.prepareDeviceSigningUpgrade();
        const restored = await d.source.commitDeviceSigningUpgrade(upgrade);
        const updated = { ...d.identity, device: restored.device };
        const updatedSync = new IdentitySyncService(d.source, updated);
        expect(restored.root.rootKeyPair.publicKey === d.identity.rootKeyPair.publicKey).toBe(true);
        expect(restored.device.deviceKeyPair.publicKey.startsWith('ml-dsa-65:')).toBe(true);
        expect(await d.sourceSync.isRevoked()).toBe(true);
        expect(await updatedSync.isRevoked()).toBe(false);
        expect(await d.source.getOperation(original.operationId)).toEqual(original);
        expect(await d.source.getGroupAccess(first.state.groupId)).toEqual(first.access);
        const next = await first.service.createExpense(first.state.groupId, updated.device.deviceKeyPair, { ...expense, description: 'After upgrade' });
        expect(next.signatureSuite).toBe('ml-dsa-65');
        await expect(first.service.createExpense(first.state.groupId, d.identity.device.deviceKeyPair, expense)).rejects.toThrow();
        await expect(d.source.commitDeviceSigningUpgrade(upgrade)).rejects.toThrow('Identity changed');
        expect((await updatedSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        expect((await d.targetSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        expect((await updatedSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        const source = await first.service.getGroupState(first.state.groupId);
        const target = await new GroupServiceV2(d.target).getGroupState(first.state.groupId);
        expect(target?.frontier).toEqual(source?.frontier);
        expect(target?.balances).toEqual(source?.balances);
    });
    it('discovers groups created after transfer in both directions and permits concurrent editing', async () => {
        const d = await devices();
        const first = await group(d.source, d.identity, 'New on phone');
        expect((await d.sourceSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        expect((await d.targetSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        const second = await group(d.target, d.browser, 'New in browser');
        await d.targetSync.synchronize(d.relay.transport);
        await d.sourceSync.synchronize(d.relay.transport);
        expect(await d.target.getGroupIds()).toEqual([...await d.source.getGroupIds()].sort());
        expect(await d.source.getGroupAccess(second.state.groupId)).toEqual(second.access);
        const browserService = new GroupServiceV2(d.target);
        const expense = { description: 'Lunch', amountMinorUnits: 300, currency: 'EUR', paidBy: first.state.creatorParticipantId, splits: { [first.state.creatorParticipantId]: 300 } };
        const created = await first.service.createExpense(first.state.groupId, d.identity.device.deviceKeyPair, expense);
        await browserService.createExpense(first.state.groupId, d.browser.device.deviceKeyPair, { ...expense, description: 'Dinner' });
        await d.sourceSync.synchronize(d.relay.transport);
        await d.targetSync.synchronize(d.relay.transport);
        await d.sourceSync.synchronize(d.relay.transport);
        if (created.payload.type !== 'ExpenseCreated') throw new Error('Expected expense');
        await browserService.correctExpense(first.state.groupId, d.browser.device.deviceKeyPair, created.payload.expenseId, { ...expense, description: 'Corrected lunch' }, 'Correction');
        await d.targetSync.synchronize(d.relay.transport);
        await d.sourceSync.synchronize(d.relay.transport);
        expect(await first.service.getGroupState(first.state.groupId)).toEqual(await browserService.getGroupState(first.state.groupId));
        // Directory is separate from product groups and contains ciphertext only on the relay.
        expect(await d.source.getGroupIds()).not.toContain(d.identity.directoryAccess.groupId);
        expect(JSON.stringify([...d.relay.namespaces.values()].map((records) => [...records.values()]))).not.toContain('New on phone');
        expect(JSON.stringify([...d.relay.namespaces.values()].map((records) => [...records.values()]))).not.toContain(first.access.groupSecret);
    });

    it('rebuilds an empty relay and heals missing parents instead of starving republication', async () => {
        const d = await devices();
        const first = await group(d.source, d.identity, 'Pruned trip');
        await d.sourceSync.synchronize(d.relay.transport);
        const root = (await d.source.getOperations(first.state.groupId)).find(({ payload }) => payload.type === 'GroupCreated')!;
        d.relay.namespaces.get(first.state.groupId)!.delete(root.operationId);
        const incomplete = await d.targetSync.synchronize(d.relay.transport);
        expect(incomplete.waitingForHistory.has(first.state.groupId)).toBe(true);
        expect(await d.target.getGroupAccess(first.state.groupId)).toEqual(first.access);
        expect(await d.target.getOperations(first.state.groupId)).toHaveLength(0);
        expect((await d.sourceSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        expect((await d.targetSync.synchronize(d.relay.transport)).waitingForHistory.size).toBe(0);
        d.relay.namespaces.clear();
        expect((await d.targetSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        const phoneState = await first.service.getGroupState(first.state.groupId);
        await d.sourceSync.synchronize(d.relay.transport);
        expect((await first.service.getGroupState(first.state.groupId))!.operationCount).toBeGreaterThanOrEqual(phoneState!.operationCount);
        expect(d.relay.namespaces.get(d.identity.directoryAccess.groupId)!.size).toBeGreaterThan(0);
        expect(d.relay.namespaces.get(first.state.groupId)!.size).toBeGreaterThan(0);
    });

    it('preserves local deletion across discovery, restart, and relay loss', async () => {
        const d = await devices();
        const first = await group(d.source, d.identity, 'Hidden locally');
        await d.sourceSync.synchronize(d.relay.transport);
        await d.targetSync.synchronize(d.relay.transport);
        await d.target.deleteGroup(first.state.groupId);
        await new IdentitySyncService(d.target, d.browser).synchronize(d.relay.transport);
        expect(await d.target.getGroupIds()).not.toContain(first.state.groupId);
        expect(await d.source.getGroupIds()).toContain(first.state.groupId);
        d.relay.namespaces.clear();
        await d.sourceSync.synchronize(d.relay.transport);
        await d.targetSync.synchronize(d.relay.transport);
        expect(await d.target.getGroupIds()).not.toContain(first.state.groupId);
    });

    it('propagates offline revocation to groups unknown to the revoking session and never reenrolls the old key', async () => {
        const d = await devices();
        const first = await group(d.source, d.identity, 'Shared group');
        await d.sourceSync.synchronize(d.relay.transport);
        await d.targetSync.synchronize(d.relay.transport);
        await d.sourceSync.synchronize(d.relay.transport);
        const second = await group(d.target, d.browser, 'Offline browser group');
        await d.sourceSync.revokeDevice(d.browser.device.deviceKeyPair.publicKey);
        const key = d.browser.device.deviceKeyPair.publicKey;
        expect((await first.service.getGroupState(first.state.groupId))!.devices[key].status).toBe('revoked');
        await d.sourceSync.synchronize(d.relay.transport);
        await d.targetSync.synchronize(d.relay.transport);
        expect(await d.targetSync.isRevoked()).toBe(true);
        expect((await second.service.getGroupState(second.state.groupId))!.devices[key].status).toBe('revoked');
        await d.sourceSync.synchronize(d.relay.transport);
        expect(await d.source.getGroupIds()).toContain(second.state.groupId);
        const third = await group(d.source, d.identity, 'After revocation');
        await d.sourceSync.synchronize(d.relay.transport);
        await d.targetSync.synchronize(d.relay.transport);
        expect(await d.target.getGroupIds()).not.toContain(third.state.groupId);
        await expect(d.targetSync.revokeDevice(d.identity.device.deviceKeyPair.publicKey)).rejects.toThrow('Current device is revoked');
        const count = (await second.service.getOperations(second.state.groupId)).filter(({ payload }) => payload.type === 'DeviceAuthorized' && payload.devicePublicKey === key).length;
        await d.targetSync.synchronize(d.relay.transport);
        expect((await second.service.getOperations(second.state.groupId)).filter(({ payload }) => payload.type === 'DeviceAuthorized' && payload.devicePublicKey === key)).toHaveLength(count);
    });

    it('continues syncing independent groups when the discovery relay is unavailable and detects dropped writes', async () => {
        const d = await devices();
        const first = await group(d.source, d.identity, 'Independent');
        d.relay.unavailable.add(d.identity.directoryAccess.groupId);
        const result = await d.sourceSync.synchronize(d.relay.transport);
        expect(result.errors.has(d.identity.directoryAccess.groupId)).toBe(true);
        expect(d.relay.namespaces.get(first.state.groupId)!.size).toBeGreaterThan(0);
        d.relay.discardWrites.add(first.state.groupId);
        await first.service.createParticipantSlot(first.state.groupId, d.identity.device.deviceKeyPair, 'Bob');
        expect((await d.sourceSync.synchronize(d.relay.transport)).errors.has(first.state.groupId)).toBe(true);
    });

    it('rotates group ciphertext and relay capability after removal and recovers old and new namespaces', async () => {
        const d = await devices();
        const first = await group(d.source, d.identity, 'Key rotation');
        const { service, state, access } = first;
        const id = state.groupId;
        const createMember = async (name: string, publishCredential = true) => {
            const memberStore = storage();
            const root = createRootIdentity(name);
            const identity = { ...root, device: createDeviceIdentity(root.rootKeyPair, 'Phone'), directoryAccess: createGroupAccessV2(crypto.randomUUID(), access.relayUrl) };
            const participantId = crypto.randomUUID();
            await service.createParticipantSlot(id, d.identity.rootKeyPair, name, participantId);
            const invite = await service.issueInviteForGroup(id, {
                ...access, actor: d.identity.rootKeyPair, participantId, joinBaseUrl: 'https://join.example',
            });
            const claim = await service.claimInvite(root.rootKeyPair, invite.invite.url);
            const confirm = appendCommandV2({ history: await service.getOperations(id), actor: d.identity.rootKeyPair,
                payload: { type: 'ParticipantSlotClaimConfirmed', claimOperationId: claim.operationId } });
            await service.acceptOperations(id, [confirm]);
            await service.authorizeDevice(id, root.rootKeyPair, identity.device.deviceKeyPair, 'Phone', publishCredential ? deviceKeyAgreementPublicKey(identity.device) : undefined);
            return { identity, memberStore, participantId, sync: new IdentitySyncService(memberStore, identity) };
        };
        const bob = await createMember('Bob');
        const charlie = await createMember('Charlie', false);
        const initial = await service.getOperations(id);
        for (const member of [bob, charlie]) {
            await new GroupServiceV2(member.memberStore).acceptOperations(id, initial);
            await member.memberStore.storeGroupAccess(access);
        }
        expect((await d.sourceSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        await service.disableParticipantSlot(id, d.identity.rootKeyPair, bob.participantId);
        expect((await service.getGroupState(id))?.keyRotation?.pending).toBe(true);
        expect((await service.getGroupState(id))?.keyRotation?.ready).toBe(false);
        expect((await d.sourceSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        expect((await d.source.getGroupAccess(id))?.keyEpoch).toBeUndefined();
        expect((await charlie.sync.synchronize(d.relay.transport)).errors.size).toBe(0);
        const firstSync = await d.sourceSync.synchronize(d.relay.transport);
        expect([...firstSync.errors.values()]).toEqual([]);
        const rotated = (await d.source.getGroupAccess(id))!;
        expect(rotated.keyEpoch).toBe(1);
        expect(rotated.groupSecret).not.toBe(access.groupSecret);
        expect(rotated.relayGroupCapability).not.toBe(access.relayGroupCapability);
        expect(relayNamespaceId(rotated)).not.toBe(id);
        expect((await charlie.sync.synchronize(d.relay.transport)).errors.size).toBe(0);
        expect((await charlie.memberStore.getGroupAccess(id))?.groupSecret).toBe(rotated.groupSecret);
        await bob.sync.synchronize(d.relay.transport);
        expect((await bob.memberStore.getGroupAccess(id))?.groupSecret).toBe(access.groupSecret);
        const expense = await service.createExpense(id, d.identity.device.deviceKeyPair, {
            description: 'After rotation', amountMinorUnits: 100, currency: 'EUR',
            paidBy: state.creatorParticipantId, splits: { [charlie.participantId]: 100 },
        });
        expect((await d.sourceSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        expect(d.relay.namespaces.get(id)?.has(expense.operationId)).toBe(false);
        const envelope = d.relay.namespaces.get(relayNamespaceId(rotated))?.get(expense.operationId);
        expect(envelope).toBeDefined();
        const encryptedBytes = Uint8Array.from(atob(envelope!.encryptedOperation), char => char.charCodeAt(0));
        expect(() => createRecordCipher(access).decrypt(encryptedBytes, expense.operationId)).toThrow();
        expect(() => createRecordCipher({ ...rotated, groupSecret: access.groupSecret }).decrypt(encryptedBytes, expense.operationId)).toThrow();
        await charlie.sync.synchronize(d.relay.transport);
        await bob.sync.synchronize(d.relay.transport);
        expect(await charlie.memberStore.getOperation(expense.operationId)).not.toBeNull();
        expect(await bob.memberStore.getOperation(expense.operationId)).toBeNull();

        d.relay.namespaces.clear();
        d.relay.capabilities.clear();
        expect((await d.sourceSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        expect(d.relay.namespaces.get(id)?.has(rotated.rotationOperationId!)).toBe(true);
        expect(d.relay.namespaces.get(id)?.has(expense.operationId)).toBe(false);
        expect(d.relay.namespaces.get(relayNamespaceId(rotated))?.has(expense.operationId)).toBe(true);

        const newSlot = crypto.randomUUID();
        await service.createParticipantSlot(id, d.identity.rootKeyPair, 'Dana', newSlot);
        const invite = await service.issueInviteForGroup(id, {
            ...rotated, actor: d.identity.rootKeyPair, participantId: newSlot, joinBaseUrl: 'https://join.example',
        });
        expect(invite.invite.token.startsWith('4.')).toBe(true);
        expect(parseInviteV2(invite.invite.url)).toMatchObject({ relayNamespaceId: rotated.relayNamespaceId, keyEpoch: 1 });
        expect((await d.sourceSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        expect((await d.targetSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        const browserGroups = new GroupServiceV2(d.target);
        expect((await browserGroups.getGroupState(id))?.keyRotation?.coordinatorDevicePublicKey).toBe(d.identity.device.deviceKeyPair.publicKey);
        await d.targetSync.revokeDevice(d.identity.device.deviceKeyPair.publicKey);
        expect((await browserGroups.getGroupState(id))?.keyRotation?.coordinatorDevicePublicKey).toBe(d.browser.device.deviceKeyPair.publicKey);
        await browserGroups.resetParticipantSlot(id, d.browser.rootKeyPair, charlie.participantId);
        expect((await d.targetSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        const secondRotation = (await d.target.getGroupAccess(id))!;
        expect(secondRotation.keyEpoch).toBe(2);
        expect(secondRotation.groupSecret).not.toBe(rotated.groupSecret);
        expect((await browserGroups.getGroupState(id))?.capabilities[parseInviteV2(invite.invite.url).capabilityId]?.status).toBe('revoked');
        const newExpense = await browserGroups.createExpense(id, d.browser.device.deviceKeyPair, {
            description: 'Second rotation', amountMinorUnits: 100, currency: 'EUR',
            paidBy: state.creatorParticipantId, splits: { [state.creatorParticipantId]: 100 },
        });
        expect((await d.targetSync.synchronize(d.relay.transport)).errors.size).toBe(0);
        await charlie.sync.synchronize(d.relay.transport);
        expect((await charlie.memberStore.getGroupAccess(id))?.keyEpoch).toBe(1);
        expect(await charlie.memberStore.getOperation(newExpense.operationId)).toBeNull();
    }, 20_000);

    it('keeps synchronizing valid group records in the presence of malformed relay ciphertext', async () => {
        const d = await devices();
        const first = await group(d.source, d.identity, 'Poisoned relay group');
        await d.sourceSync.synchronize(d.relay.transport);
        await d.targetSync.synchronize(d.relay.transport);
        const invalidId = 'f'.repeat(64);
        d.relay.namespaces.get(first.state.groupId)!.set(invalidId, {
            operationId: invalidId, encryptedOperation: 'AA==',
        });
        const participant = first.state.creatorParticipantId;
        await first.service.createExpense(first.state.groupId, d.identity.device.deviceKeyPair, {
            description: 'Valid after malformed record', amountMinorUnits: 100, currency: 'EUR',
            paidBy: participant, splits: { [participant]: 100 },
        });
        await d.sourceSync.synchronize(d.relay.transport);
        const result = await d.targetSync.synchronize(d.relay.transport);
        expect(result.errors.has(first.state.groupId)).toBe(false);
        const target = new GroupServiceV2(d.target);
        expect(Object.values((await target.getGroupState(first.state.groupId))!.expenses)).toHaveLength(1);
        expect(await d.target.getOperation(invalidId)).toBeNull();
    });

    it('rejects forged and cross-identity directory records without replacing local access', async () => {
        const d = await devices();
        const root = createRootIdentity('Mallory');
        const forged = signIdentityDirectoryRecord(root.rootKeyPair, d.identity.directoryAccess.groupId, { type: 'DeviceRevoked', devicePublicKey: d.identity.device.deviceKeyPair.publicKey });
        expect(() => parseIdentityDirectoryRecord(forged, d.identity.rootKeyPair.publicKey, d.identity.directoryAccess.groupId)).toThrow();
        const own = signIdentityDirectoryRecord(d.identity.rootKeyPair, crypto.randomUUID(), forged.payload);
        expect(() => parseIdentityDirectoryRecord(own, d.identity.rootKeyPair.publicKey, d.identity.directoryAccess.groupId)).toThrow();
        await exchangeEncryptedSet({ access: d.identity.directoryAccess, transport: d.relay.transport(d.identity.directoryAccess), local: async () => [forged], id: (record) => record.recordId, parse: (value) => value as typeof forged, accept: async () => {} });
        const result = await d.sourceSync.synchronize(d.relay.transport);
        expect(result.errors.has(d.identity.directoryAccess.groupId)).toBe(false);
        expect(await d.sourceSync.isRevoked()).toBe(false);
        const directory = projectIdentityDirectory(await d.sourceSync.records());
        expect(directory.devices.get(d.identity.device.deviceKeyPair.publicKey)).toBe('Phone');
        const first = await group(d.source, d.identity, 'Preserved access');
        await expect(d.source.storeGroupAccess({ ...first.access, groupSecret: createGroupAccessV2(crypto.randomUUID(), 'wss://relay.example/ws').groupSecret } as GroupAccessV2)).rejects.toThrow('conflicts');
        expect(await d.source.getGroupAccess(first.state.groupId)).toEqual(first.access);
    });
});
