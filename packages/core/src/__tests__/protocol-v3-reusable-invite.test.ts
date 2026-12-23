import { describe, expect, it } from 'vitest';
import type { SigningKeyPair } from '../types.js';
import { generateKeyPair } from '../crypto.js';
import {
    appendCommandV3, GroupServiceV3,
    InMemoryOperationStorageV3, parseInviteV3,
} from '../protocol-v3/index.js';

async function confirm(service: GroupServiceV3, groupId: string, creator: SigningKeyPair, claimOperationId: string) {
    await service.acceptOperations(groupId, [appendCommandV3({ history: await service.getOperations(groupId), actor: creator,
        payload: { type: 'ParticipantSlotClaimConfirmed', claimOperationId } })]);
}

async function openGroup() {
    const service = new GroupServiceV3(new InMemoryOperationStorageV3());
    const creator = generateKeyPair();
    const bob = generateKeyPair();
    const charlie = generateKeyPair();
    const dana = generateKeyPair();
    const { groupId } = await service.createGroup({ creator, creatorDisplayName: 'Alice', groupName: 'Trip' });
    const bobId = crypto.randomUUID();
    const charlieId = crypto.randomUUID();
    await service.createParticipantSlot(groupId, creator, 'Bob', bobId);
    await service.createParticipantSlot(groupId, creator, 'Charlie', charlieId);
    const issue = () => service.issueInviteForGroup(groupId, {
        actor: creator, scope: 'any-unclaimed-slot-reusable',
        joinBaseUrl: 'https://join.example', relayUrl: 'wss://relay.example/ws/v3',
        relayCipherVersion: 1 as const, relayGroupCapability: 'A'.repeat(43), groupSecret: 'B'.repeat(42) + 'A',
    });
    const issued = await issue();
    const link = issued.invite.url;
    const invite = parseInviteV3(link);
    const history = () => service.getOperations(groupId);
    return { service, creator, bob, charlie, dana, bobId, charlieId, groupId, issued, link, invite, issue, history };
}

async function fork(history: Awaited<ReturnType<GroupServiceV3['getOperations']>>, groupId: string) {
    const service = new GroupServiceV3(new InMemoryOperationStorageV3());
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
        expect(first.payload).not.toHaveProperty('claimSecret');
        await confirm(service, groupId, creator, first.operationId);
        expect(JSON.stringify(await history()).includes(invite.claimSecret)).toBe(false);
        await expect(service.claimInvite(bob, link, charlieId)).rejects.toThrow('already controls');
        await confirm(service, groupId, creator, (await service.claimInvite(charlie, link, charlieId)).operationId);
        expect((await service.getGroupState(groupId))?.capabilities[invite.capabilityId]?.status).toBe('active');
        await expect(service.claimInvite(dana, link, charlieId)).rejects.toThrow('unclaimed');
        const danaId = crypto.randomUUID();
        await service.createParticipantSlot(groupId, creator, 'Dana', danaId);
        await confirm(service, groupId, creator, (await service.claimInvite(dana, link, danaId)).operationId);
        const state = await service.getGroupState(groupId);
        expect(state?.participants[danaId]?.claimedRootPublicKey).toBe(dana.publicKey);
        expect(state?.participants[bobId]?.claimedRootPublicKey).toBe(bob.publicKey);
        expect(state?.participants[charlieId]?.claimedRootPublicKey).toBe(charlie.publicKey);
    });

    it('can revoke a shared link after all places have been claimed', async () => {
        const { service, creator, bob, charlie, dana, bobId, charlieId, groupId, link, invite } = await openGroup();
        await confirm(service, groupId, creator, (await service.claimInvite(bob, link, bobId)).operationId);
        await confirm(service, groupId, creator, (await service.claimInvite(charlie, link, charlieId)).operationId);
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
        expect(() => appendCommandV3({ history: before, actor: bob,
            payload: { ...claim.payload, participantId: charlieId } })).toThrow('Invalid reusable claim proof');
        expect(() => appendCommandV3({ history: before, actor: charlie,
            payload: { ...claim.payload, claimantRootPublicKey: charlie.publicKey } })).toThrow('Invalid reusable claim proof');
        expect(() => appendCommandV3({ history: before, actor: bob,
            payload: { ...claim.payload, issueOperationId: 'f'.repeat(64) } })).toThrow('Invalid reusable claim proof');

    });

    it('converges when independent clients request different slots and the creator approves both', async () => {
        const { service, creator, bob, charlie, bobId, charlieId, groupId, link, invite, history } = await openGroup();
        const before = await history();
        const left = await fork(before, groupId);
        const right = await fork(before, groupId);
        const first = await left.claimInvite(bob, link, bobId);
        const second = await right.claimInvite(charlie, link, charlieId);
        await service.acceptOperations(groupId, [first, second]);
        await confirm(service, groupId, creator, first.operationId);
        await confirm(service, groupId, creator, second.operationId);
        const accepted = await history();
        const [leftState, rightState] = await Promise.all([left.acceptOperations(groupId, accepted), right.acceptOperations(groupId, accepted)]);
        expect(leftState).toEqual(rightState);
        expect(leftState.participants[bobId]?.claimedRootPublicKey).toBe(bob.publicKey);
        expect(leftState.participants[charlieId]?.claimedRootPublicKey).toBe(charlie.publicKey);
        expect(leftState.capabilities[invite.capabilityId]?.status).toBe('active');
    });

    it('lets the losing claimant choose a different slot after competing requests', async () => {
        const { service, creator, bob, charlie, bobId, charlieId, groupId, link } = await openGroup();
        const first = await service.claimInvite(bob, link, bobId);
        const second = await service.claimInvite(charlie, link, bobId);
        await confirm(service, groupId, creator, first.operationId);
        await expect(confirm(service, groupId, creator, second.operationId)).rejects.toThrow('no longer available');
        await confirm(service, groupId, creator, (await service.claimInvite(charlie, link, charlieId)).operationId);
        expect((await service.getGroupState(groupId))?.participants[charlieId]?.claimedRootPublicKey).toBe(charlie.publicKey);
    });

    it('allows one active slot per identity even when claims compete', async () => {
        const { service, creator, bob, bobId, charlieId, groupId, link } = await openGroup();
        const first = await service.claimInvite(bob, link, bobId);
        const second = await service.claimInvite(bob, link, charlieId);
        await confirm(service, groupId, creator, first.operationId);
        await expect(confirm(service, groupId, creator, second.operationId)).rejects.toThrow('no longer available');
        expect((await service.getGroupState(groupId))?.participants[charlieId]?.status).toBe('unclaimed');
    });

    it('preserves reset epochs while allowing the old link to claim other available slots', async () => {
        const { service, creator, bob, charlie, dana, bobId, charlieId, link, groupId, issue } = await openGroup();
        await confirm(service, groupId, creator, (await service.claimInvite(bob, link, bobId)).operationId);
        await service.resetParticipantSlot(groupId, creator, bobId);
        await expect(service.claimInvite(charlie, link, bobId)).rejects.toThrow('predates');
        await confirm(service, groupId, creator, (await service.claimInvite(charlie, link, charlieId)).operationId);
        const fresh = await issue();
        await confirm(service, groupId, creator, (await service.claimInvite(dana, fresh.invite.url, bobId)).operationId);
        expect((await service.getGroupState(groupId))?.participants[bobId]?.claimedRootPublicKey).toBe(dana.publicKey);
    });
});
