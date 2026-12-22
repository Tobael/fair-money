import { describe, expect, it } from 'vitest';
import { generateKeyPair } from '../crypto.js';
import {
    appendCommandV2, claimParticipantSlotCommandV2, deriveGroupStateV2, GroupServiceV2,
    InMemoryOperationStorageV2, parseInviteV2,
} from '../protocol-v2/index.js';

async function openGroup() {
    const service = new GroupServiceV2(new InMemoryOperationStorageV2());
    const creator = generateKeyPair('ed25519');
    const bob = generateKeyPair('ed25519');
    const charlie = generateKeyPair('ed25519');
    const dana = generateKeyPair('ed25519');
    const { groupId } = await service.createGroup({ creator, creatorDisplayName: 'Alice', groupName: 'Trip' });
    const bobId = crypto.randomUUID();
    const charlieId = crypto.randomUUID();
    await service.createParticipantSlot(groupId, creator, 'Bob', bobId);
    await service.createParticipantSlot(groupId, creator, 'Charlie', charlieId);
    const issue = () => service.issueInviteForGroup(groupId, { confirmationRequired: false,
        actor: creator, scope: 'any-unclaimed-slot-reusable',
        joinBaseUrl: 'https://join.example', relayUrl: 'wss://relay.example/ws',
        relayGroupCapability: 'A'.repeat(43), groupSecret: 'B'.repeat(42) + 'A',
    });
    const issued = await issue();
    const link = issued.invite.url;
    const invite = parseInviteV2(link);
    const history = () => service.getOperations(groupId);
    return { service, creator, bob, charlie, dana, bobId, charlieId, groupId, issued, link, invite, issue, history };
}

async function fork(history: Awaited<ReturnType<GroupServiceV2['getOperations']>>, groupId: string) {
    const service = new GroupServiceV2(new InMemoryOperationStorageV2());
    await service.acceptOperations(groupId, history);
    return service;
}

describe('reusable open group invitations', () => {
    it('claims different spots using the same link, with no reusable seed in history', async () => {
        const { service, bob, charlie, dana, bobId, charlieId, groupId, creator, link, invite, history } = await openGroup();
        const first = await service.claimInvite(bob, link, bobId);
        expect(first.payload).toMatchObject({ type: 'ParticipantSlotClaimed', participantId: bobId, issueOperationId: invite.issueOperationId });
        if (first.payload.type !== 'ParticipantSlotClaimed') throw new Error('Expected claim');
        expect(first.payload.claimProof?.startsWith('ml-dsa-65:')).toBe(true);
        expect(first.payload.claimSecret).toBeUndefined();
        expect(JSON.stringify(await history()).includes(invite.claimSecret)).toBe(false);
        await expect(service.claimInvite(bob, link, charlieId)).rejects.toThrow('already controls');
        await service.claimInvite(charlie, link, charlieId);
        expect((await service.getGroupState(groupId))?.capabilities[invite.capabilityId]?.status).toBe('active');
        await expect(service.claimInvite(dana, link, charlieId)).rejects.toThrow('unclaimed');
        const danaId = crypto.randomUUID();
        await service.createParticipantSlot(groupId, creator, 'Dana', danaId);
        await service.claimInvite(dana, link, danaId);
        const state = await service.getGroupState(groupId);
        expect(state?.participants[danaId]?.claimedRootPublicKey).toBe(dana.publicKey);
        expect(state?.participants[bobId]?.claimedRootPublicKey).toBe(bob.publicKey);
        expect(state?.participants[charlieId]?.claimedRootPublicKey).toBe(charlie.publicKey);
    });

    it('can revoke a shared link after all places have been claimed', async () => {
        const { service, creator, bob, charlie, dana, bobId, charlieId, groupId, link, invite } = await openGroup();
        await service.claimInvite(bob, link, bobId);
        await service.claimInvite(charlie, link, charlieId);
        await service.revokeInvite(groupId, creator, invite.capabilityId);
        expect((await service.getGroupState(groupId))?.capabilities[invite.capabilityId]?.status).toBe('revoked');
        const danaId = crypto.randomUUID();
        await service.createParticipantSlot(groupId, creator, 'Dana', danaId);
        await expect(service.claimInvite(dana, link, danaId)).rejects.toThrow('no longer active');
    });

    it('does not disclose or reuse the proof for a different root, slot, or issue', async () => {
        const { service, bob, charlie, bobId, charlieId, link, invite, history } = await openGroup();
        const before = await history();
        const claim = await service.claimInvite(bob, link, bobId);
        if (claim.payload.type !== 'ParticipantSlotClaimed') throw new Error('Expected claim');
        expect(() => appendCommandV2({ history: before, actor: bob,
            payload: { ...claim.payload, participantId: charlieId } })).toThrow('Invalid reusable claim proof');
        expect(() => appendCommandV2({ history: before, actor: charlie,
            payload: { ...claim.payload, claimantRootPublicKey: charlie.publicKey } })).toThrow('Invalid reusable claim proof');
        expect(() => appendCommandV2({ history: before, actor: bob,
            payload: { ...claim.payload, issueOperationId: 'f'.repeat(64) } })).toThrow('Invalid reusable claim proof');
        expect(() => claimParticipantSlotCommandV2({ history: before, actor: bob }, invite.capabilityId, bobId, invite.claimSecret))
            .toThrow('Invalid reusable claim proof');
    });

    it('converges when two independent clients use the same link for different spots', async () => {
        const { bob, charlie, bobId, charlieId, groupId, link, invite, history } = await openGroup();
        const before = await history();
        const left = await fork(before, groupId);
        const right = await fork(before, groupId);
        await left.claimInvite(bob, link, bobId);
        await right.claimInvite(charlie, link, charlieId);
        const leftOps = await left.getOperations(groupId);
        const rightOps = await right.getOperations(groupId);
        const [leftState, rightState] = await Promise.all([
            left.acceptOperations(groupId, rightOps), right.acceptOperations(groupId, leftOps),
        ]);
        expect(leftState).toEqual(rightState);
        expect(leftState.participants[bobId]?.claimedRootPublicKey).toBe(bob.publicKey);
        expect(leftState.participants[charlieId]?.claimedRootPublicKey).toBe(charlie.publicKey);
        expect(leftState.capabilities[invite.capabilityId]?.status).toBe('active');
    });

    it('resolves concurrent claims of one slot and lets the losing claimant choose a different spot', async () => {
        const { bob, charlie, bobId, charlieId, groupId, link, history } = await openGroup();
        const before = await history();
        const left = await fork(before, groupId);
        const right = await fork(before, groupId);
        const first = await left.claimInvite(bob, link, bobId);
        const second = await right.claimInvite(charlie, link, bobId);
        const merged = await left.acceptOperations(groupId, [second]);
        const loser = first.operationId.localeCompare(second.operationId) < 0 ? charlie : bob;
        expect(merged.participants[bobId]?.claimedRootPublicKey).not.toBe(loser.publicKey);
        await left.claimInvite(loser, link, charlieId);
        expect((await left.getGroupState(groupId))?.participants[charlieId]?.claimedRootPublicKey).toBe(loser.publicKey);
    });

    it('deterministically binds only one spot when the same identity makes concurrent claims', async () => {
        const { bob, charlie, bobId, charlieId, groupId, link, history } = await openGroup();
        const before = await history();
        const left = await fork(before, groupId);
        const right = await fork(before, groupId);
        const first = await left.claimInvite(bob, link, bobId);
        const second = await right.claimInvite(bob, link, charlieId);
        const merged = await left.acceptOperations(groupId, [second]);
        expect(merged).toEqual(deriveGroupStateV2([second, first, ...before]));
        const available = first.operationId.localeCompare(second.operationId) < 0 ? charlieId : bobId;
        expect(merged.participants[available]?.status).toBe('unclaimed');
        await left.claimInvite(charlie, link, available);
        expect((await left.getGroupState(groupId))?.participants[available]?.claimedRootPublicKey).toBe(charlie.publicKey);
    });

    it('opens a remaining place from a historical single-use conflict without changing signed history', async () => {
        const service = new GroupServiceV2(new InMemoryOperationStorageV2());
        const creator = generateKeyPair('ed25519');
        const bob = generateKeyPair('ed25519');
        const charlie = generateKeyPair('ed25519');
        const { groupId } = await service.createGroup({ creator, creatorDisplayName: 'Alice', groupName: 'Trip' });
        const bobId = crypto.randomUUID();
        const charlieId = crypto.randomUUID();
        await service.createParticipantSlot(groupId, creator, 'Bob', bobId);
        await service.createParticipantSlot(groupId, creator, 'Charlie', charlieId);
        const options = { actor: creator, joinBaseUrl: 'https://join.example', relayUrl: 'wss://relay.example/ws',
            relayGroupCapability: 'A'.repeat(43), groupSecret: 'B'.repeat(42) + 'A' };
        const old = await service.issueInviteForGroup(groupId, { confirmationRequired: false, ...options, scope: 'any-unclaimed-slot' });
        const before = await service.getOperations(groupId);
        const peer = await fork(before, groupId);
        const first = await service.claimInvite(bob, old.invite.url, bobId);
        const second = await peer.claimInvite(charlie, old.invite.url, charlieId);
        const merged = await service.acceptOperations(groupId, [second]);
        const bobWon = first.operationId.localeCompare(second.operationId) < 0;
        const loser = bobWon ? charlie : bob;
        const free = bobWon ? charlieId : bobId;
        expect(merged.participants[free]?.status).toBe('unclaimed');
        const fresh = await service.issueInviteForGroup(groupId, { confirmationRequired: false, ...options, scope: 'any-unclaimed-slot-reusable' });
        await service.claimInvite(loser, fresh.invite.url, free);
        const device = generateKeyPair('ed25519');
        await service.authorizeDevice(groupId, loser, device, 'Phone');
        expect((await service.getGroupState(groupId))?.participants[free]?.claimedRootPublicKey).toBe(loser.publicKey);
        expect((await service.getOperations(groupId)).some(({ operationId }) => operationId === second.operationId)).toBe(true);
    });

    it('preserves reset epochs while allowing the old link to claim other available slots', async () => {
        const { service, creator, bob, charlie, dana, bobId, charlieId, link, groupId, issue } = await openGroup();
        await service.claimInvite(bob, link, bobId);
        await service.resetParticipantSlot(groupId, creator, bobId);
        await expect(service.claimInvite(charlie, link, bobId)).rejects.toThrow('predates');
        await service.claimInvite(charlie, link, charlieId);
        const fresh = await issue();
        await service.claimInvite(dana, fresh.invite.url, bobId);
        expect((await service.getGroupState(groupId))?.participants[bobId]?.claimedRootPublicKey).toBe(dana.publicKey);
    });
});
