import {
    claimPredatesResetV2, deriveGroupStateV2, hash, InviteParseError, reusableClaimSeedMatchesKeyV2, type GroupServiceV2, type InvitePayloadV2,
    type ParticipantStateV2, type SignedOperationV2, type SigningKeyPair,
} from '@fair-money/core';

export type InviteJoinFailure = 'waitingForMember' | 'inviteConsumed' | 'inviteRevoked' | 'participantUnavailable' | 'noOpenSlots' | 'deviceRevoked' | 'waitingForApproval';

export class InviteJoinError extends Error {
    readonly reason: InviteJoinFailure;

    constructor(reason: InviteJoinFailure) {
        super(reason);
        this.reason = reason;
    }
}

export type InvitePreview =
    | { status: 'ready'; groupName: string; participants: ParticipantStateV2[] }
    | { status: 'pending'; groupName: string; participant: ParticipantStateV2 }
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
        || payload.confirmationRequired !== invite.confirmationRequired
        || payload.participantId !== invite.participantId
        || payload.secretCommitment !== hash(secretBytes)
        || (payload.proofPublicKey && !reusableClaimSeedMatchesKeyV2(invite.claimSecret, payload.proofPublicKey))) {
        throw new InviteParseError('invalid');
    }
    const state = deriveGroupStateV2(history);
    const participants = Object.values(state.participants);
    const existing = participants.find(({ status, claimedRootPublicKey }) => status === 'claimed' && claimedRootPublicKey === rootPublicKey);
    if (existing) return { status: 'already-member', groupName: state.groupName, participant: existing };

    // The full causal history can contain an unsuccessful concurrent claim. It
    // still ends the capability for subsequent operations under v2 authorization.
    if (state.capabilities[invite.capabilityId]?.status === 'revoked' || history.some(({ payload }) => payload.type === 'ClaimCapabilityRevoked' && payload.capabilityId === invite.capabilityId)) {
        throw new InviteJoinError('inviteRevoked');
    }
    const pending = state.pendingClaims?.find(claim => claim.capabilityId === invite.capabilityId && claim.claimantRootPublicKey === rootPublicKey);
    if (pending) return { status: 'pending', groupName: state.groupName, participant: state.participants[pending.participantId] };
    const reusable = invite.scope === 'any-unclaimed-slot-reusable';
    if (!reusable && state.capabilities[invite.capabilityId]?.status === 'consumed') {
        throw new InviteJoinError('inviteConsumed');
    }
    const available = participants.filter(({ participantId, status }) => status === 'unclaimed'
        && (invite.scope !== 'targeted' || participantId === invite.participantId)
        && !history.some((operation) => (operation.payload.type === 'ParticipantSlotReset' || operation.payload.type === 'ParticipantSlotRestored')
            && operation.payload.participantId === participantId
            && claimPredatesResetV2(issue, operation, history)));
    if (!available.length) throw new InviteJoinError(reusable ? 'noOpenSlots' : 'participantUnavailable');
    return { status: 'ready', groupName: state.groupName, participants: available };
}

/** Retry after a persisted claim without consuming a second capability or reusing a revoked device key. */
export async function completeInviteClaim(
    service: GroupServiceV2, invite: InvitePayloadV2, inviteLink: string,
    root: SigningKeyPair, deviceKeyPair: SigningKeyPair, deviceName: string, selectedParticipantId?: string, keyAgreementPublicKey?: string,
): Promise<boolean> {
    const groupId = invite.groupId;
    const devicePublicKey = deviceKeyPair.publicKey;
    const inspect = async () => inspectInviteClaim(await service.getOperations(groupId), invite, root.publicKey);
    const preview = await inspect();
    if (preview.status === 'pending') return false;
    const currentDevice = (await service.getGroupState(groupId))?.devices[devicePublicKey];
    if (currentDevice && ((currentDevice.ownerRootPublicKey === root.publicKey && currentDevice.status === 'revoked')
        || (currentDevice.proofVerified && currentDevice.ownerRootPublicKey !== root.publicKey))) {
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
    if ((await inspect()).status === 'pending') return false;
    const state = await service.getGroupState(groupId);
    if (!state || !Object.values(state.participants).some(({ status, claimedRootPublicKey }) => status === 'claimed' && claimedRootPublicKey === root.publicKey)) {
        throw new InviteJoinError('participantUnavailable');
    }
    const device = state.devices[devicePublicKey];
    if (device && ((device.ownerRootPublicKey === root.publicKey && device.status === 'revoked')
        || (device.proofVerified && device.ownerRootPublicKey !== root.publicKey))) {
        throw new InviteJoinError('deviceRevoked');
    }
    if (!device || !device.proofVerified || (keyAgreementPublicKey && !device.keyAgreementPublicKey)) {
        try {
            await service.authorizeDevice(groupId, root, deviceKeyPair, deviceName, keyAgreementPublicKey);
        } catch (error) {
            const updated = (await service.getGroupState(groupId))?.devices[devicePublicKey];
            if (updated?.status !== 'active' || updated.ownerRootPublicKey !== root.publicKey) throw error;
        }
    }
    return true;
}
