import { v4 as uuidv4 } from 'uuid';

import { generateRandomBytes, hash, signingSuiteForKey, sign, canonicalize } from '../crypto.js';
import type { SigningKeyPair } from '../types.js';
import { validateAuthorizationV2, resolveExpenseCreationV2, type ExpenseEditPolicyV2 } from './authorization.js';
import { createInviteV2, type EncryptedInviteV2, type InvitePayloadV2 } from './invite.js';
import { decodeBase64Url } from '../encoding.js';
import { generateReusableClaimKeyV2, signReusableClaimProofV2 } from './reusable-claim.js';
import { signOperationV2 } from './operation.js';
import type { ClaimCapabilityScopeV2, ExpenseDataV2, OperationPayloadV2, SignedOperationV2 } from './schemas.js';

export interface CommandContextV2 {
    history: readonly unknown[];
    actor: SigningKeyPair;
    createdAt?: number;
}

export interface CreateGroupCommandV2 {
    groupName: string;
    creatorDisplayName: string;
    creator: SigningKeyPair;
    groupId?: string;
    creatorParticipantId?: string;
    rotationCoordinatorDevicePublicKey?: string;
    expenseEditPolicy?: ExpenseEditPolicyV2;
    createdAt?: number;
}

export interface AppendCommandV2 {
    history: readonly unknown[];
    actor: SigningKeyPair;
    payload: Exclude<OperationPayloadV2, { type: 'GroupCreated' }>;
    createdAt?: number;
}

function append(
    context: CommandContextV2,
    payload: Exclude<OperationPayloadV2, { type: 'GroupCreated' }>,
): SignedOperationV2 {
    return appendCommandV2({ ...context, payload });
}

export interface IssueClaimCapabilityCommandV2 {
    history: readonly unknown[];
    actor: SigningKeyPair;
    scope?: ClaimCapabilityScopeV2;
    participantId?: string;
    capabilityId?: string;
    displayExpiresAt?: number;
    confirmationRequired?: boolean;
    createdAt?: number;
}

export interface IssuedClaimCapabilityV2 {
    operation: SignedOperationV2;
    claimSecret: string;
}

export interface IssueEncryptedInviteCommandV2 extends IssueClaimCapabilityCommandV2 {
    joinBaseUrl: string;
    relayUrl: string;
    relayGroupCapability: string;
    groupSecret: string;
    relayCipherVersion?: 1 | 2;
    relayNamespaceId?: string;
    keyEpoch?: number;
    rotationOperationId?: string;
}

export interface IssuedEncryptedInviteV2 extends IssuedClaimCapabilityV2 {
    invite: EncryptedInviteV2;
}

function base64UrlEncode(bytes: Uint8Array): string {
    let base64: string;
    if (typeof Buffer !== 'undefined') base64 = Buffer.from(bytes).toString('base64');
    else base64 = btoa(String.fromCharCode(...bytes));
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function currentFrontier(operations: readonly SignedOperationV2[]): SignedOperationV2[] {
    const referenced = new Set(operations.flatMap(({ parents }) => parents));
    return operations.filter(({ operationId }) => !referenced.has(operationId));
}

export function createGroupCommandV2(command: CreateGroupCommandV2): SignedOperationV2 {
    const operation = signOperationV2({
        protocolVersion: 2,
        ...(signingSuiteForKey(command.creator.publicKey) === 'ml-dsa-65' ? { signatureSuite: 'ml-dsa-65' as const } : {}),
        groupId: command.groupId ?? uuidv4(),
        parents: [],
        lamportClock: 0,
        createdAt: command.createdAt ?? Date.now(),
        actorPublicKey: command.creator.publicKey,
        payload: {
            type: 'GroupCreated',
            groupName: command.groupName,
            creatorParticipantId: command.creatorParticipantId ?? uuidv4(),
            creatorDisplayName: command.creatorDisplayName,
            rotationCoordinatorDevicePublicKey: command.rotationCoordinatorDevicePublicKey,
            securityVersion: 1,
            expenseEditPolicy: command.expenseEditPolicy,
        },
    }, command.creator.secretKey);
    validateAuthorizationV2([operation]);
    return operation;
}

/** Bound the number of parents while retaining every causal branch. */
export function mergeFrontierV2(command: CommandContextV2): SignedOperationV2[] {
    const history = validateAuthorizationV2(command.history);
    const frontier = currentFrontier(history).sort((a, b) => a.lamportClock - b.lamportClock
        || (a.operationId < b.operationId ? -1 : a.operationId > b.operationId ? 1 : 0));
    const merges: SignedOperationV2[] = [];
    while (frontier.length > 32) {
        const parents = frontier.splice(0, 32);
        const merge = signOperationV2({
            protocolVersion: 2,
            ...(signingSuiteForKey(command.actor.publicKey) === 'ml-dsa-65' ? { signatureSuite: 'ml-dsa-65' as const } : {}),
            groupId: history[0]!.groupId,
            parents: parents.map(parent => parent.operationId).sort(),
            lamportClock: Math.max(...parents.map(parent => parent.lamportClock)) + 1,
            createdAt: command.createdAt ?? Date.now(),
            actorPublicKey: command.actor.publicKey,
            payload: { type: 'HistoryMerged' },
        }, command.actor.secretKey);
        merges.push(merge);
        frontier.push(merge);
    }
    return merges;
}

/** Build, sign, and authorize one operation against the current full frontier. */
export function appendCommandV2(command: AppendCommandV2): SignedOperationV2 {
    const additions = appendBatchV2(command, [command.payload]);
    if (additions.length !== 1) throw new Error('Merge the history frontier before appending a single operation');
    return additions[0]!;
}

/** Build one chain for a reviewed import, validating the complete union before storage. */
export function appendBatchV2(
    command: CommandContextV2, payloads: readonly AppendCommandV2['payload'][],
): SignedOperationV2[] {
    const merges = mergeFrontierV2(command);
    const accepted = validateAuthorizationV2([...command.history, ...merges]);
    let frontier = currentFrontier(accepted);
    const additions = payloads.map(payload => {
        const operation = signOperationV2({
            protocolVersion: 2,
            ...(signingSuiteForKey(command.actor.publicKey) === 'ml-dsa-65' ? { signatureSuite: 'ml-dsa-65' as const } : {}),
            groupId: accepted[0]!.groupId,
            parents: frontier.map(({ operationId }) => operationId).sort(),
            lamportClock: Math.max(...frontier.map(({ lamportClock }) => lamportClock)) + 1,
            createdAt: command.createdAt ?? Date.now(),
            actorPublicKey: command.actor.publicKey,
            payload,
        }, command.actor.secretKey);
        frontier = [operation];
        return operation;
    });
    validateAuthorizationV2([...accepted, ...additions]);
    return [...merges, ...additions];
}

/** Issue a capability while keeping its bearer secret outside signed group history. */
export function issueClaimCapabilityCommandV2(
    command: IssueClaimCapabilityCommandV2,
): IssuedClaimCapabilityV2 {
    const scope = command.scope ?? 'targeted';
    if ((scope === 'targeted') !== Boolean(command.participantId)) {
        throw new Error('Targeted claim capabilities require exactly one participant ID');
    }
    const confirmationRequired = command.confirmationRequired ?? scope !== 'any-unclaimed-slot';
    const reusableKey = scope === 'any-unclaimed-slot-reusable' || confirmationRequired ? generateReusableClaimKeyV2() : undefined;
    const claimSecret = reusableKey?.claimSecret ?? base64UrlEncode(generateRandomBytes(32));
    const operation = appendCommandV2({
        history: command.history,
        actor: command.actor,
        createdAt: command.createdAt,
        payload: {
            type: 'ClaimCapabilityIssued',
            capabilityId: command.capabilityId ?? uuidv4(),
            scope,
            participantId: command.participantId,
            secretCommitment: hash(decodeBase64Url(claimSecret)),
            ...(reusableKey ? { proofPublicKey: reusableKey.proofPublicKey } : {}),
            ...(confirmationRequired ? { confirmationRequired: true as const } : {}),
            displayExpiresAt: command.displayExpiresAt,
        },
    });
    return { operation, claimSecret };
}

export function issueEncryptedInviteCommandV2(
    command: IssueEncryptedInviteCommandV2,
): IssuedEncryptedInviteV2 {
    const issued = issueClaimCapabilityCommandV2({
        ...command,
        confirmationRequired: command.confirmationRequired ?? command.scope !== 'any-unclaimed-slot',
    });
    if (issued.operation.payload.type !== 'ClaimCapabilityIssued') {
        throw new Error('Unexpected claim capability operation');
    }
    const invite = createInviteV2({
        protocolVersion: 2,
        groupId: issued.operation.groupId,
        relayUrl: command.relayUrl,
        relayGroupCapability: command.relayGroupCapability,
        groupSecret: command.groupSecret,
        relayCipherVersion: command.relayCipherVersion,
        ...(command.relayCipherVersion === 2 ? { relayNamespaceId: command.relayNamespaceId, keyEpoch: command.keyEpoch,
            rotationOperationId: command.rotationOperationId } : {}),
        scope: issued.operation.payload.scope,
        ...(issued.operation.payload.confirmationRequired ? { confirmationRequired: true } : {}),
        participantId: command.participantId,
        capabilityId: issued.operation.payload.capabilityId,
        claimSecret: issued.claimSecret,
        issueOperationId: issued.operation.operationId,
        displayExpiresAt: command.displayExpiresAt,
    }, command.joinBaseUrl);
    return { ...issued, invite };
}

export function authorizeDeviceCommandV2(
    context: CommandContextV2,
    device: SigningKeyPair,
    deviceName: string,
    keyAgreementPublicKey?: string,
): SignedOperationV2 {
    const groupId = validateAuthorizationV2(context.history)[0]!.groupId;
    const binding = {
        groupId, ownerRootPublicKey: context.actor.publicKey, devicePublicKey: device.publicKey, deviceName,
        ...(keyAgreementPublicKey ? { keyAgreementPublicKey } : {}),
    };
    return append(context, {
        type: 'DeviceAuthorized', ownerRootPublicKey: binding.ownerRootPublicKey,
        devicePublicKey: device.publicKey, deviceName,
        ...(keyAgreementPublicKey ? { keyAgreementPublicKey } : {}),
        deviceProof: sign(canonicalize({ domain: 'fair-money:v2:device-authorization:1', ...binding }), device.secretKey),
    });
}

export function revokeDeviceCommandV2(
    context: CommandContextV2,
    ownerRootPublicKey: string,
    devicePublicKey: string,
    reason?: string,
): SignedOperationV2 {
    return append(context, { type: 'DeviceRevoked', ownerRootPublicKey, devicePublicKey, reason });
}

export function createParticipantSlotCommandV2(
    context: CommandContextV2,
    displayName: string,
    participantId: string = uuidv4(),
): SignedOperationV2 {
    return append(context, { type: 'ParticipantSlotCreated', participantId, displayName });
}

export function renameParticipantSlotCommandV2(
    context: CommandContextV2,
    participantId: string,
    displayName: string,
): SignedOperationV2 {
    return append(context, { type: 'ParticipantSlotRenamed', participantId, displayName });
}

export function disableParticipantSlotCommandV2(
    context: CommandContextV2,
    participantId: string,
    reason?: string,
): SignedOperationV2 {
    return append(context, { type: 'ParticipantSlotDisabled', participantId, reason });
}

export function resetParticipantSlotCommandV2(
    context: CommandContextV2,
    participantId: string,
    reason?: string,
): SignedOperationV2 {
    return append(context, { type: 'ParticipantSlotReset', participantId, reason });
}

export function revokeClaimCapabilityCommandV2(
    context: CommandContextV2,
    capabilityId: string,
): SignedOperationV2 {
    return append(context, { type: 'ClaimCapabilityRevoked', capabilityId });
}

export function claimParticipantSlotCommandV2(
    context: CommandContextV2,
    capabilityId: string,
    participantId: string,
    claimSecret: string,
): SignedOperationV2 {
    return append(context, {
        type: 'ParticipantSlotClaimed', capabilityId, participantId,
        claimantRootPublicKey: context.actor.publicKey, claimSecret,
    });
}

export function claimReusableParticipantSlotCommandV2(
    context: CommandContextV2,
    invite: InvitePayloadV2,
    participantId: string,
): SignedOperationV2 {
    const binding = {
        groupId: invite.groupId, issueOperationId: invite.issueOperationId,
        capabilityId: invite.capabilityId, participantId, claimantRootPublicKey: context.actor.publicKey,
    };
    return append(context, {
        type: 'ParticipantSlotClaimed', capabilityId: invite.capabilityId, participantId,
        claimantRootPublicKey: context.actor.publicKey, issueOperationId: invite.issueOperationId,
        claimProof: signReusableClaimProofV2(binding, invite.claimSecret),
    });
}

export function createExpenseCommandV2(
    context: CommandContextV2,
    expense: ExpenseDataV2,
    expenseId: string = uuidv4(),
): SignedOperationV2 {
    return append(context, { type: 'ExpenseCreated', expenseId, expense });
}

export function correctExpenseCommandV2(
    context: CommandContextV2,
    expenseId: string,
    expense: ExpenseDataV2,
    reason: string,
): SignedOperationV2 {
    const created = resolveExpenseCreationV2(expenseId, validateAuthorizationV2(context.history), true);
    if (!created) throw new Error('Expense correction requires an existing expense');
    return append(context, { type: 'ExpenseCorrected', expenseId: created.operationId, expense, reason });
}

export function voidExpenseCommandV2(
    context: CommandContextV2,
    expenseId: string,
    reason?: string,
): SignedOperationV2 {
    const created = resolveExpenseCreationV2(expenseId, validateAuthorizationV2(context.history), true);
    if (!created) throw new Error('Expense void requires an existing expense');
    return append(context, { type: 'ExpenseVoided', expenseId: created.operationId, reason });
}

export function createSettlementCommandV2(
    context: CommandContextV2,
    from: string,
    to: string,
    amountMinorUnits: number,
    currency: string,
    settlementId: string = uuidv4(),
): SignedOperationV2 {
    return append(context, {
        type: 'SettlementCreated', settlementId, from, to, amountMinorUnits, currency,
    });
}
