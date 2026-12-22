import type { SigningKeyPair } from '../types.js';
import {
    authorizeDeviceCommandV2,
    mergeFrontierV2,
    appendCommandV2,
    claimParticipantSlotCommandV2,
    claimReusableParticipantSlotCommandV2,
    correctExpenseCommandV2,
    createExpenseCommandV2,
    createGroupCommandV2,
    createParticipantSlotCommandV2,
    createSettlementCommandV2,
    disableParticipantSlotCommandV2,
    issueEncryptedInviteCommandV2,
    renameParticipantSlotCommandV2,
    resetParticipantSlotCommandV2,
    revokeClaimCapabilityCommandV2,
    revokeDeviceCommandV2,
    voidExpenseCommandV2,
    type CreateGroupCommandV2,
    type IssueEncryptedInviteCommandV2,
    type IssuedEncryptedInviteV2,
} from './commands.js';
import { claimIssueV2 } from './membership-authorization.js';
import { assertRotatedAccessV2 } from './key-rotation.js';
import { rotationChainV2, rotationCoordinatorV2 } from './rotation-policy.js';
import { parseInviteV2 } from './invite.js';
import { hasOpenBalance } from '../balance.js';
import { deriveGroupStateV2, projectGroupStateV2, type GroupStateV2 } from './projector.js';
import { selectValidOperationsV2 } from './authorization.js';
import { signedOperationV2Schema, type ExpenseDataV2, type SignedOperationV2 } from './schemas.js';
import type { OperationStorageV2 } from './storage.js';

type CreateStoredGroupV2 = Omit<CreateGroupCommandV2, 'creator'> & { creator: SigningKeyPair };
type IssueStoredInviteV2 = Omit<IssueEncryptedInviteCommandV2, 'history' | 'actor'> & {
    actor: SigningKeyPair;
};

/** Validated protocol-v2 application service over a durable operation set. */
export class GroupServiceV2 {
    constructor(private readonly storage: OperationStorageV2) {}

    async createGroup(command: CreateStoredGroupV2): Promise<GroupStateV2> {
        const operation = createGroupCommandV2(command);
        await this.storage.putOperation(operation);
        return deriveGroupStateV2([operation]);
    }

    async getOperations(groupId: string): Promise<SignedOperationV2[]> {
        return this.storage.getOperations(groupId);
    }

    async getGroupState(groupId: string): Promise<GroupStateV2 | null> {
        const history = await this.storage.getOperations(groupId);
        return history.length > 0 ? deriveGroupStateV2(history) : null;
    }

    async getGroupIds(): Promise<string[]> {
        return this.storage.getGroupIds();
    }

    async acceptOperations(groupId: string, values: readonly unknown[]): Promise<GroupStateV2> {
        const incoming = values.map((value) => signedOperationV2Schema.parse(value));
        if (incoming.some((operation) => operation.groupId !== groupId)) {
            throw new Error('Remote operation belongs to another group');
        }
        const local = await this.storage.getOperations(groupId);
        const union = new Map(local.map((operation) => [operation.operationId, operation]));
        for (const operation of incoming) union.set(operation.operationId, operation);
        const accepted = [...union.values()];
        const state = deriveGroupStateV2(accepted);
        await this.storage.putOperations(incoming);
        return state;
    }

    async acceptRemoteOperations(groupId: string, incoming: readonly SignedOperationV2[]) {
        const local = await this.storage.getOperations(groupId);
        const known = new Set(local.map(operation => operation.operationId));
        const { operations, missingHistory } = selectValidOperationsV2(groupId, local, incoming);
        const state = operations.length ? projectGroupStateV2(operations) : null;
        await this.storage.putOperations(operations.filter(operation => !known.has(operation.operationId)));
        return { state, waitingForHistory: missingHistory || !state };
    }

    async activateSecurityPolicy(groupId: string, creator: SigningKeyPair): Promise<void> {
        const history = await this.storage.getOperations(groupId);
        const root = history.find(operation => operation.payload.type === 'GroupCreated');
        if (!root || root.payload.type !== 'GroupCreated' || root.actorPublicKey !== creator.publicKey
            || root.payload.securityVersion === 1 || history.some(op => op.payload.type === 'SecurityPolicyActivated')) return;
        await this.commit(groupId, creator, merged => appendCommandV2({
            history: merged, actor: creator, payload: {
                type: 'SecurityPolicyActivated', version: 1,
                rotationCoordinatorDevicePublicKey: rotationCoordinatorV2(merged, creator.publicKey),
            },
        }));
    }

    async authorizeDevice(
        groupId: string,
        actor: SigningKeyPair,
        device: SigningKeyPair,
        deviceName: string,
        keyAgreementPublicKey?: string,
    ): Promise<SignedOperationV2> {
        return this.commit(groupId, actor, (history) => authorizeDeviceCommandV2(
            { history, actor }, device, deviceName, keyAgreementPublicKey,
        ));
    }

    async createParticipantSlot(
        groupId: string,
        actor: SigningKeyPair,
        displayName: string,
        participantId?: string,
    ): Promise<SignedOperationV2> {
        return this.commit(groupId, actor, (history) => createParticipantSlotCommandV2(
            { history, actor }, displayName, participantId,
        ));
    }

    async renameParticipantSlot(
        groupId: string,
        actor: SigningKeyPair,
        participantId: string,
        displayName: string,
    ): Promise<SignedOperationV2> {
        return this.commit(groupId, actor, (history) => renameParticipantSlotCommandV2(
            { history, actor }, participantId, displayName,
        ));
    }

    async disableParticipantSlot(
        groupId: string,
        actor: SigningKeyPair,
        participantId: string,
        reason?: string,
    ): Promise<SignedOperationV2> {
        return this.commit(groupId, actor, (history) => {
            if (hasOpenBalance(deriveGroupStateV2(history).balances, participantId)) {
                throw new Error('Participant has an open balance');
            }
            return disableParticipantSlotCommandV2({ history, actor }, participantId, reason);
        });
    }

    async resetParticipantSlot(
        groupId: string,
        actor: SigningKeyPair,
        participantId: string,
        reason?: string,
    ): Promise<SignedOperationV2> {
        return this.commit(groupId, actor, (history) => resetParticipantSlotCommandV2(
            { history, actor }, participantId, reason,
        ));
    }

    async issueInviteForGroup(
        groupId: string,
        command: IssueStoredInviteV2,
    ): Promise<IssuedEncryptedInviteV2> {
        const history = await this.mergeHistory(groupId, command.actor);
        const rotation = rotationChainV2(history).at(-1);
        if (rotation?.operationId !== command.rotationOperationId) throw new Error('Synchronize the current group key before creating an invitation');
        assertRotatedAccessV2({
            groupId, relayUrl: command.relayUrl, relayGroupCapability: command.relayGroupCapability,
            groupSecret: command.groupSecret, relayCipherVersion: command.relayCipherVersion,
            relayNamespaceId: command.relayNamespaceId, keyEpoch: command.keyEpoch, rotationOperationId: command.rotationOperationId,
        }, history);
        const issued = issueEncryptedInviteCommandV2({ ...command, history });
        await this.storage.putOperation(issued.operation);
        return issued;
    }

    async revokeInvite(groupId: string, actor: SigningKeyPair, capabilityId: string): Promise<SignedOperationV2> {
        return this.commit(groupId, actor, (history) => revokeClaimCapabilityCommandV2(
            { history, actor }, capabilityId,
        ));
    }

    async claimInvite(
        actor: SigningKeyPair,
        inviteUrl: string,
        selectedParticipantId?: string,
    ): Promise<SignedOperationV2> {
        const invite = parseInviteV2(inviteUrl);
        const participantId = invite.scope === 'targeted' ? invite.participantId : selectedParticipantId;
        if (!participantId) throw new Error('A participant slot must be selected for a generic invite');
        return this.commit(invite.groupId, actor, history => {
            const issue = claimIssueV2(history, invite.capabilityId);
            return issue?.payload.type === 'ClaimCapabilityIssued' && issue.payload.proofPublicKey
                ? claimReusableParticipantSlotCommandV2({ history, actor }, invite, participantId)
                : claimParticipantSlotCommandV2({ history, actor }, invite.capabilityId, participantId, invite.claimSecret);
        });
    }

    async createExpense(
        groupId: string,
        actor: SigningKeyPair,
        expense: ExpenseDataV2,
        expenseId?: string,
    ): Promise<SignedOperationV2> {
        return this.commit(groupId, actor, (history) => createExpenseCommandV2(
            { history, actor }, expense, expenseId,
        ));
    }

    async correctExpense(
        groupId: string,
        actor: SigningKeyPair,
        expenseId: string,
        expense: ExpenseDataV2,
        reason: string,
    ): Promise<SignedOperationV2> {
        return this.commit(groupId, actor, (history) => correctExpenseCommandV2(
            { history, actor }, expenseId, expense, reason,
        ));
    }

    async voidExpense(
        groupId: string,
        actor: SigningKeyPair,
        expenseId: string,
        reason?: string,
    ): Promise<SignedOperationV2> {
        return this.commit(groupId, actor, (history) => voidExpenseCommandV2(
            { history, actor }, expenseId, reason,
        ));
    }

    async createSettlement(
        groupId: string,
        actor: SigningKeyPair,
        from: string,
        to: string,
        amountMinorUnits: number,
        currency: string,
        settlementId?: string,
    ): Promise<SignedOperationV2> {
        return this.commit(groupId, actor, (history) => {
            const balances = deriveGroupStateV2(history).balances[currency];
            if (amountMinorUnits > -(balances?.[from] ?? 0) || amountMinorUnits > (balances?.[to] ?? 0)) {
                throw new Error('Payment exceeds the open balance');
            }
            return createSettlementCommandV2({ history, actor }, from, to, amountMinorUnits, currency, settlementId);
        });
    }

    async revokeDevice(
        groupId: string,
        actor: SigningKeyPair,
        ownerRootPublicKey: string,
        devicePublicKey: string,
        reason?: string,
    ): Promise<SignedOperationV2> {
        return this.commit(groupId, actor, (history) => revokeDeviceCommandV2(
            { history, actor }, ownerRootPublicKey, devicePublicKey, reason,
        ));
    }

    async deleteGroup(groupId: string): Promise<void> {
        await this.storage.deleteGroup(groupId);
    }

    private async requireHistory(groupId: string): Promise<SignedOperationV2[]> {
        const history = await this.storage.getOperations(groupId);
        if (history.length === 0) throw new Error('Group history is unavailable');
        return history;
    }

    private async mergeHistory(groupId: string, actor: SigningKeyPair): Promise<SignedOperationV2[]> {
        const history = await this.requireHistory(groupId);
        const merges = mergeFrontierV2({ history, actor });
        for (const merge of merges) await this.storage.putOperation(merge);
        return [...history, ...merges];
    }

    private async commit(
        groupId: string,
        actor: SigningKeyPair,
        build: (history: readonly SignedOperationV2[]) => SignedOperationV2,
    ): Promise<SignedOperationV2> {
        const history = await this.mergeHistory(groupId, actor);
        const operation = build(history);
        await this.storage.putOperation(operation);
        return operation;
    }
}
