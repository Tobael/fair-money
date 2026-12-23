import { describe, expect, it } from 'vitest';
import { createDeviceIdentity, deviceKeyAgreementPublicKey, appendCommandV3, generateKeyPair, GroupServiceV3, InMemoryOperationStorageV3, parseInviteV3 } from '@fair-money/core';
import { completeInviteClaim, inspectInviteClaim } from './invite-claim';

async function groupWithInvites() {
    const service = new GroupServiceV3(new InMemoryOperationStorageV3());
    const creator = generateKeyPair();
    const bob = generateKeyPair();
    const charlie = generateKeyPair();
    const { groupId } = await service.createGroup({ creator, creatorDisplayName: 'Alice', groupName: 'Trip' });
    const bobId = crypto.randomUUID();
    const charlieId = crypto.randomUUID();
    await service.createParticipantSlot(groupId, creator, 'Bob', bobId);
    await service.createParticipantSlot(groupId, creator, 'Charlie', charlieId);
    const issue = async (participantId?: string) => {
        const issued = await service.issueInviteForGroup(groupId, {
            actor: creator, scope: participantId ? 'targeted' : 'any-unclaimed-slot-reusable', participantId,
            joinBaseUrl: 'https://join.example', relayUrl: 'wss://relay.example/ws/v3',
            relayCipherVersion: 1 as const, relayGroupCapability: 'A'.repeat(43), groupSecret: 'B'.repeat(42) + 'A',
        });
        return { url: issued.invite.url, payload: parseInviteV3(issued.invite.url) };
    };
    const approve = async (claimId: string) => {
        await service.acceptOperations(groupId, [appendCommandV3({ history: await service.getOperations(groupId), actor: creator,
            payload: { type: 'ParticipantSlotClaimConfirmed', claimOperationId: claimId } })]);
    };
    const history = () => service.getOperations(groupId);
    return { service, creator, bob, charlie, bobId, charlieId, history, issue, groupId, approve };
}

describe('invitation claim preview and completion', () => {
    it('diagnoses consumed targeted invitations while independent links remain usable', async () => {
        const { service, bob, charlie, bobId, charlieId, history, issue, approve } = await groupWithInvites();
        const first = await issue(bobId);
        const second = await issue(charlieId);
        await approve((await service.claimInvite(bob, first.url, bobId)).operationId);
        const awaitedHistory = await history();
        expect(() => inspectInviteClaim(awaitedHistory, first.payload, charlie.publicKey)).toThrow('inviteConsumed');
        expect(inspectInviteClaim(awaitedHistory, second.payload, charlie.publicKey)).toMatchObject({ status: 'ready', participants: [{ participantId: charlieId }] });
    });

    it('keeps a shared invite available to other identities until slots are filled or it is revoked', async () => {
        const { service, creator, bob, charlie, bobId, charlieId, history, issue, groupId, approve } = await groupWithInvites();
        const open = await issue();
        const bobDevice = generateKeyPair();
        expect(await completeInviteClaim(service, open.payload, open.url, bob, bobDevice, 'Bob phone', bobId, deviceKeyAgreementPublicKey(createDeviceIdentity(bob, 'Test')))).toBe(false);
        await approve((await service.getGroupState(groupId))!.pendingClaims![0].claimOperationId);
        await completeInviteClaim(service, open.payload, open.url, bob, bobDevice, 'Bob phone', bobId, deviceKeyAgreementPublicKey(createDeviceIdentity(bob, 'Test')));
        expect(inspectInviteClaim(await history(), open.payload, bob.publicKey)).toMatchObject({ status: 'already-member' });
        expect(inspectInviteClaim(await history(), open.payload, charlie.publicKey)).toMatchObject({ status: 'ready', participants: [{ participantId: charlieId }] });
        const charlieDevice = generateKeyPair();
        expect(await completeInviteClaim(service, open.payload, open.url, charlie, charlieDevice, 'Charlie phone', charlieId, deviceKeyAgreementPublicKey(createDeviceIdentity(charlie, 'Test')))).toBe(false);
        await approve((await service.getGroupState(groupId))!.pendingClaims![0].claimOperationId);
        await completeInviteClaim(service, open.payload, open.url, charlie, charlieDevice, 'Charlie phone', charlieId, deviceKeyAgreementPublicKey(createDeviceIdentity(charlie, 'Test')));
        const next = generateKeyPair();
        const full = await history();
        expect(() => inspectInviteClaim(full, open.payload, next.publicKey)).toThrow('noOpenSlots');
        const newId = crypto.randomUUID();
        await service.createParticipantSlot(groupId, creator, 'Next', newId);
        expect(inspectInviteClaim(await history(), open.payload, next.publicKey)).toMatchObject({ status: 'ready', participants: [{ participantId: newId }] });
        await service.revokeInvite(groupId, creator, open.payload.capabilityId);
        const revoked = await history();
        expect(() => inspectInviteClaim(revoked, open.payload, next.publicKey)).toThrow('inviteRevoked');
    });

    it('reports a replaced invitation and missing issue history separately', async () => {
        const { service, creator, bob, bobId, groupId, history, issue } = await groupWithInvites();
        const beforeIssue = await history();
        const first = await issue(bobId);
        expect(() => inspectInviteClaim(beforeIssue, first.payload, bob.publicKey)).toThrow('waitingForMember');
        await service.revokeInvite(groupId, creator, first.payload.capabilityId);
        const current = await history();
        expect(() => inspectInviteClaim(current, first.payload, bob.publicKey)).toThrow('inviteRevoked');
    });

    it('rejects a targeted invite issued before a slot reset and accepts a fresh one', async () => {
        const { service, creator, bob, charlie, bobId, groupId, history, issue, approve } = await groupWithInvites();
        const old = await issue(bobId);
        const used = await issue(bobId);
        await approve((await service.claimInvite(bob, used.url)).operationId);
        await service.resetParticipantSlot(groupId, creator, bobId);
        const fresh = await issue(bobId);
        const current = await history();
        expect(() => inspectInviteClaim(current, old.payload, charlie.publicKey)).toThrow('participantUnavailable');
        expect(inspectInviteClaim(current, fresh.payload, charlie.publicKey)).toMatchObject({ status: 'ready', participants: [{ participantId: bobId }] });
    });

    it('rejects a decrypted payload that does not match the signed commitment', async () => {
        const { bob, history, issue } = await groupWithInvites();
        const invite = await issue();
        const current = await history();
        expect(() => inspectInviteClaim(current, { ...invite.payload, claimSecret: 'A'.repeat(43) }, bob.publicKey))
            .toThrow('Invalid or tampered protocol v3 invite');
    });

    it('resumes a locally persisted claim and does not add another claim or device authorization on retry', async () => {
        const { service, bob, bobId, history, issue, groupId, approve } = await groupWithInvites();
        const invite = await issue();
        const device = generateKeyPair();
        const claim = await service.claimInvite(bob, invite.url, bobId);
        expect(inspectInviteClaim(await history(), invite.payload, bob.publicKey)).toMatchObject({ status: 'pending' });
        await approve(claim.operationId);
        expect(inspectInviteClaim(await history(), invite.payload, bob.publicKey)).toMatchObject({ status: 'already-member', participant: { participantId: bobId } });
        await completeInviteClaim(service, invite.payload, invite.url, bob, device, 'Phone', undefined, deviceKeyAgreementPublicKey(createDeviceIdentity(bob, 'Test')));
        const count = (await history()).length;
        await completeInviteClaim(service, invite.payload, invite.url, bob, device, 'Phone', undefined, deviceKeyAgreementPublicKey(createDeviceIdentity(bob, 'Test')));
        expect(await history()).toHaveLength(count);
        expect((await service.getGroupState(groupId))?.devices[device.publicKey]?.status).toBe('active');
        await service.revokeDevice(groupId, bob, bob.publicKey, device.publicKey);
        await expect(completeInviteClaim(service, invite.payload, invite.url, bob, device, 'Phone', undefined, deviceKeyAgreementPublicKey(createDeviceIdentity(bob, 'Test')))).rejects.toThrow('deviceRevoked');
    });

    it('rejects a stale selected slot with a fresh open invitation', async () => {
        const { service, bob, charlie, bobId, history, issue, approve } = await groupWithInvites();
        const first = await issue(bobId);
        const second = await issue();
        expect(inspectInviteClaim(await history(), second.payload, charlie.publicKey)).toMatchObject({ status: 'ready' });
        await approve((await service.claimInvite(bob, first.url)).operationId);
        const device = generateKeyPair();
        await expect(completeInviteClaim(service, second.payload, second.url, charlie, device, 'Phone', bobId, deviceKeyAgreementPublicKey(createDeviceIdentity(charlie, 'Test'))))
            .rejects.toThrow('participantUnavailable');
    });
});
