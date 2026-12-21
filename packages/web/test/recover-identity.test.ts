import { expect, it } from 'vitest';
import {
    createGroupAccessV2, createRootIdentity, GroupServiceV2, InMemoryOperationStorageV2,
    parseIdentityTransfer, synchronizeGroupV2,
} from '@splitledger/core';
import { recover } from '../../../scripts/recover-identity.mts';
import { EncryptedRelay } from '../src/test/EncryptedRelay';

it('recovers access-only backups and recognizes a current backup without contacting a relay', async () => {
    const identity = createRootIdentity('Alice');
    const service = new GroupServiceV2(new InMemoryOperationStorageV2());
    const state = await service.createGroup({ creator: identity.rootKeyPair, creatorDisplayName: 'Alice', groupName: 'Holiday' });
    const relay = new EncryptedRelay();
    const access = createGroupAccessV2(state.groupId, 'wss://relay.example/ws');
    await synchronizeGroupV2(service, access, relay.transport(access));
    const old = {
        format: 'fair-money-identity-transfer', version: 2,
        identity: { displayName: identity.displayName, rootKeyPair: identity.rootKeyPair },
        groupAccess: [access],
    };
    const snapshot = await recover(JSON.stringify(old), relay.transport);
    if (!snapshot || snapshot === 'current') throw new Error('Expected a recovered backup');
    expect(snapshot.version).toBe(3);
    expect(snapshot.groups.map(({ access }) => access.groupId)).toEqual([access.groupId]);
    expect(parseIdentityTransfer(snapshot).groups[0].operations).toEqual(await service.getOperations(state.groupId));
    const offline = () => { throw new Error('Unexpected relay request'); };
    await expect(recover(JSON.stringify(snapshot), offline)).resolves.toBe('current');
    await expect(recover(JSON.stringify({ ...old, version: 4 }), offline)).rejects.toThrow('UNSUPPORTED_TRANSFER');
});
