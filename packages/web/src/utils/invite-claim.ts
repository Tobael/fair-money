import {
    claimPredatesResetV2, deriveGroupStateV2, hash, InviteParseError, reusableClaimSeedMatchesKeyV2, type GroupServiceV2, type InvitePayloadV2,
    type ParticipantStateV2, type SignedOperationV2, type SigningKeyPair,
} from '@splitledger/core';

export type InviteJoinFailure = 'waitingForMember' | 'inviteConsumed' | 'inviteRevoked' | 'participantUnavailable' | 'noOpenSlots' | 'deviceRevoked';

export class InviteJoinError extends Error {
    readonly reason: InviteJoinFailure;

    constructor(reason: InviteJoinFailure) {
        super(reason);
        this.reason = reason;
    }
}

export type InvitePreview =
    | { status: 'ready'; groupName: string; participants: ParticipantStateV2[] }
    | { status: 'already-member'; groupName: string; participant: ParticipantStateV2 };

/** Inspect the signed capability and current slot state before offering a claim. */
export function inspectInviteClaim(
    history: readonly SignedOperationV2[], invite: InvitePayloadV2, rootPublicKey: string,
): InvitePreview {
    const issue = history.find(({ operationId }) => operationId === invite.issueOperationId);
    if (!issue) throw new InviteJoinError('waitingForMember');
    const payload = issue.payload;
    const secretBytes = Uint8Array.from(atob(invite.claimSecret.replace(/-/g, '+').replace(/_/g, '/')), (character) => character.charCodeAt(0));
    if (issue.groupId !== invite.groupId || payload.type !== 'ClaimCapabilityIssued'
        || payload.capabilityId !== invite.capabilityId || payload.scope !== invite.scope
        || payload.participantId !== invite.participantId
        || payload.secretCommitment !== hash(secretBytes)
        || (payload.scope === 'any-unclaimed-slot-reusable' && (!payload.proofPublicKey
            || !reusableClaimSeedMatchesKeyV2(invite.claimSecret, payload.proofPublicKey)))) {
        throw new InviteParseError('invalid');
    }
    const state = deriveGroupStateV2(history);
    const participants = Object.values(state.participants);
    const existing = participants.find(({ status, claimedRootPublicKey }) => status === 'claimed' && claimedRootPublicKey === rootPublicKey);
    if (existing) return { status: 'already-member', groupName: state.groupName, participant: existing };

    // The full causal history can contain an unsuccessful concurrent claim. It
    // still ends the capability for subsequent operations under v2 authorization.
    if (history.some(({ payload }) => payload.type === 'ClaimCapabilityRevoked' && payload.capabilityId === invite.capabilityId)) {
        throw new InviteJoinError('inviteRevoked');
    }
    const reusable = invite.scope === 'any-unclaimed-slot-reusable';
    if (!reusable && history.some(({ payload }) => payload.type === 'ParticipantSlotClaimed' && payload.capabilityId === invite.capabilityId)) {
        throw new InviteJoinError('inviteConsumed');
    }
    const available = participants.filter(({ participantId, status }) => status === 'unclaimed'
        && (invite.scope !== 'targeted' || participantId === invite.participantId)
        && !history.some((operation) => (operation.payload.type === 'ParticipantSlotReset' || operation.payload.type === 'ParticipantSlotRestored')
            && operation.payload.participantId === participantId
            && claimPredatesResetV2(issue, operation)));
    if (!available.length) throw new InviteJoinError(reusable ? 'noOpenSlots' : 'participantUnavailable');
    return { status: 'ready', groupName: state.groupName, participants: available };
}

/** Retry after a persisted claim without consuming a second capability or reusing a revoked device key. */
export async function completeInviteClaim(
    service: GroupServiceV2, invite: InvitePayloadV2, inviteLink: string,
    root: SigningKeyPair, devicePublicKey: string, deviceName: string, selectedParticipantId?: string,
): Promise<void> {
    const groupId = invite.groupId;
    const inspect = async () => inspectInviteClaim(await service.getOperations(groupId), invite, root.publicKey);
    const preview = await inspect();
    const currentDevice = (await service.getGroupState(groupId))?.devices[devicePublicKey];
    if (currentDevice?.status === 'revoked' || (currentDevice && currentDevice.ownerRootPublicKey !== root.publicKey)) {
        throw new InviteJoinError('deviceRevoked');
    }
    if (preview.status === 'ready') {
        const participantId = invite.participantId ?? selectedParticipantId;
        if (!preview.participants.some((participant) => participant.participantId === participantId)) {
            throw new InviteJoinError('participantUnavailable');
        }
        try {
            await service.claimInvite(root, inviteLink, participantId);
        } catch (error) {
            // Synchronization can advance the group between preview and commit.
            const updated = await inspect();
            if (updated.status === 'ready') {
                if (!updated.participants.some((participant) => participant.participantId === participantId)) {
                    throw new InviteJoinError('participantUnavailable');
                }
                throw error;
            }
        }
    }
    const state = await service.getGroupState(groupId);
    if (!state || !Object.values(state.participants).some(({ status, claimedRootPublicKey }) => status === 'claimed' && claimedRootPublicKey === root.publicKey)) {
        throw new InviteJoinError('participantUnavailable');
    }
    const device = state.devices[devicePublicKey];
    if (device?.status === 'revoked' || (device && device.ownerRootPublicKey !== root.publicKey)) {
        throw new InviteJoinError('deviceRevoked');
    }
    if (!device) {
        try {
            await service.authorizeDevice(groupId, root, devicePublicKey, deviceName);
        } catch (error) {
            const updated = (await service.getGroupState(groupId))?.devices[devicePublicKey];
            if (updated?.status !== 'active' || updated.ownerRootPublicKey !== root.publicKey) throw error;
        }
    }
}
