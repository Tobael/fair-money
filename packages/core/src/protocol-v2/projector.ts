import {
    ancestorsFor,
    validateAuthorizationV2,
} from './authorization.js';
import { claimPredatesResetV2 } from './membership-authorization.js';
import type { ClaimCapabilityScopeV2, ExpenseDataV2, OperationPayloadV2, SignedOperationV2 } from './schemas.js';

export interface ProjectionOperationV2 {
    operationId: string;
    lamportClock: number;
    createdAt?: number;
    payload: Pick<OperationPayloadV2, 'type'> & Record<string, unknown>;
}

export interface ParticipantClaimProjectionV2 {
    participantId: string;
    claimedRootPublicKey: string;
    winningOperationId: string;
}

export interface EffectiveExpenseProjectionV2 {
    expenseId: string;
    status: 'effective';
    effectiveOperationId: string;
    createdAt?: number;
    expense: ExpenseDataV2;
}

export interface VoidedExpenseProjectionV2 {
    expenseId: string;
    status: 'void';
    voidOperationId: string;
}

export type ExpenseProjectionV2 = EffectiveExpenseProjectionV2 | VoidedExpenseProjectionV2;

export interface ParticipantStateV2 {
    participantId: string;
    displayName: string;
    status: 'unclaimed' | 'claimed' | 'disabled';
    claimedRootPublicKey?: string;
}

export interface CapabilityStateV2 {
    capabilityId: string;
    scope: ClaimCapabilityScopeV2;
    participantId?: string;
    secretCommitment: string;
    proofPublicKey?: string;
    displayExpiresAt?: number;
    status: 'active' | 'consumed' | 'revoked';
}

export interface DeviceStateV2 {
    devicePublicKey: string;
    ownerRootPublicKey: string;
    deviceName: string;
    status: 'active' | 'revoked';
}

export interface SettlementStateV2 {
    createdAt: number;
    concurrent: boolean;
    voidedAt?: number;
    settlementId: string;
    from: string;
    to: string;
    amountMinorUnits: number;
    currency: string;
    operationId: string;
}

interface ExpenseRevision {
    operationId: string;
    createdAt: number;
    author?: string;
    payload: Extract<OperationPayloadV2, { type: 'ExpenseCreated' | 'ExpenseCorrected' | 'ExpenseVoided' }>;
}

export interface GroupStateV2 {
    protocolVersion: 2;
    groupId: string;
    groupName: string;
    creatorParticipantId: string;
    participants: Record<string, ParticipantStateV2>;
    capabilities: Record<string, CapabilityStateV2>;
    devices: Record<string, DeviceStateV2>;
    expenses: Record<string, ExpenseProjectionV2>;
    revisions: Record<string, ExpenseRevision[]>;
    settlements: Record<string, SettlementStateV2>;
    balances: Record<string, Record<string, number>>;
    frontier: string[];
    operationCount: number;
}

function compareTuple(a: ProjectionOperationV2, b: ProjectionOperationV2): number {
    return a.lamportClock - b.lamportClock || a.operationId.localeCompare(b.operationId);
}

export function projectParticipantClaimsV2(
    operations: readonly ProjectionOperationV2[],
): Map<string, ParticipantClaimProjectionV2> {
    const claims = new Map<string, ParticipantClaimProjectionV2>();
    const candidates = operations
        .filter(({ payload }) => payload.type === 'ParticipantSlotClaimed');
    candidates.sort(compareTuple);

    for (const operation of candidates) {
        const participantId = operation.payload.participantId as string;
        if (!claims.has(participantId)) {
            claims.set(participantId, {
                participantId,
                claimedRootPublicKey: operation.payload.claimantRootPublicKey as string,
                winningOperationId: operation.operationId,
            });
        }
    }
    return claims;
}

export function projectExpensesV2(
    operations: readonly ProjectionOperationV2[],
): Map<string, ExpenseProjectionV2> {
    const byExpense = new Map<string, ProjectionOperationV2[]>();
    for (const operation of operations) {
        if (!['ExpenseCreated', 'ExpenseCorrected', 'ExpenseVoided'].includes(operation.payload.type)) continue;
        const expenseId = operation.payload.expenseId as string;
        const entries = byExpense.get(expenseId) ?? [];
        entries.push(operation);
        byExpense.set(expenseId, entries);
    }

    const result = new Map<string, ExpenseProjectionV2>();
    for (const [expenseId, entries] of byExpense) {
        const voidOperations = entries
            .filter(({ payload }) => payload.type === 'ExpenseVoided');
        voidOperations.sort(compareTuple);
        const voidOperation = voidOperations[0];
        if (voidOperation) {
            result.set(expenseId, {
                expenseId,
                status: 'void',
                voidOperationId: voidOperation.operationId,
            });
            continue;
        }

        const effectiveEntries = entries
            .filter(({ payload }) => ['ExpenseCreated', 'ExpenseCorrected'].includes(payload.type));
        effectiveEntries.sort(compareTuple);
        const effective = effectiveEntries.at(-1);
        if (effective) {
            const createdAt = effectiveEntries.find(({ payload }) => payload.type === 'ExpenseCreated')?.createdAt;
            result.set(expenseId, {
                expenseId,
                status: 'effective',
                effectiveOperationId: effective.operationId,
                ...(createdAt === undefined ? {} : { createdAt }),
                expense: effective.payload.expense as ExpenseDataV2,
            });
        }
    }
    return result;
}

function addBalance(
    balances: Record<string, Record<string, number>>,
    currency: string,
    participantId: string,
    amount: number,
): void {
    const currencyBalances = balances[currency] ?? {};
    currencyBalances[participantId] = (currencyBalances[participantId] ?? 0) + amount;
    balances[currency] = currencyBalances;
}

/** Project operations that have already passed full v2 authorization. */
export function projectGroupStateV2(operations: readonly SignedOperationV2[]): GroupStateV2 {
    const ordered = [...operations].sort(compareTuple);
    const root = ordered[0];
    if (!root || root.payload.type !== 'GroupCreated') {
        throw new Error('Group state projection requires a GroupCreated root');
    }

    const participants: Record<string, ParticipantStateV2> = {
        [root.payload.creatorParticipantId]: {
            participantId: root.payload.creatorParticipantId,
            displayName: root.payload.creatorDisplayName,
            status: 'claimed',
            claimedRootPublicKey: root.actorPublicKey,
        },
    };
    const capabilities: Record<string, CapabilityStateV2> = {};
    const issues = new Map<string, SignedOperationV2>();
    const resets = new Map<string, SignedOperationV2>();
    const devices: Record<string, DeviceStateV2> = {};
    const settlements: Record<string, SettlementStateV2> = {};
    const revisions: GroupStateV2['revisions'] = {};
    const voidedPayments = new Map<string, number>();
    for (const { payload, createdAt } of ordered) {
        if (payload.type === 'SettlementVoided' && !voidedPayments.has(payload.paymentOperationId)) {
            voidedPayments.set(payload.paymentOperationId, createdAt);
        }
    }
    const paymentsByPayer = new Map<string, SettlementStateV2[]>();
    const byId = new Map(ordered.map(operation => [operation.operationId, operation]));

    for (const operation of ordered) {
        const payload = operation.payload;
        if (payload.type === 'ExpenseCreated' || payload.type === 'ExpenseCorrected' || payload.type === 'ExpenseVoided') {
            const owner = devices[operation.actorPublicKey]?.ownerRootPublicKey;
            const author = owner && Object.values(participants).find(person => person.claimedRootPublicKey === owner)?.displayName;
            (revisions[payload.expenseId] ??= []).push({ operationId: operation.operationId, createdAt: operation.createdAt, author, payload });
        } else if (payload.type === 'ParticipantSlotCreated' && !participants[payload.participantId]) {
            participants[payload.participantId] = {
                participantId: payload.participantId,
                displayName: payload.displayName,
                status: 'unclaimed',
            };
        } else if (payload.type === 'ParticipantSlotRenamed') {
            const participant = participants[payload.participantId];
            if (participant) participant.displayName = payload.displayName;
        } else if (payload.type === 'ParticipantSlotDisabled') {
            const participant = participants[payload.participantId];
            if (participant) participant.status = 'disabled';
        } else if (payload.type === 'ParticipantSlotReset' || payload.type === 'ParticipantSlotRestored') {
            const participant = participants[payload.participantId];
            if (participant) {
                participant.status = 'unclaimed';
                delete participant.claimedRootPublicKey;
            }
            resets.set(payload.participantId, operation);
        } else if (payload.type === 'ClaimCapabilityIssued' && !capabilities[payload.capabilityId]) {
            issues.set(payload.capabilityId, operation);
            capabilities[payload.capabilityId] = {
                capabilityId: payload.capabilityId,
                scope: payload.scope,
                participantId: payload.participantId,
                secretCommitment: payload.secretCommitment,
                ...(payload.proofPublicKey ? { proofPublicKey: payload.proofPublicKey } : {}),
                displayExpiresAt: payload.displayExpiresAt,
                status: 'active',
            };
        } else if (payload.type === 'ClaimCapabilityRevoked') {
            const capability = capabilities[payload.capabilityId];
            if (capability) capability.status = 'revoked';
        } else if (payload.type === 'ParticipantSlotClaimed') {
            const participant = participants[payload.participantId];
            const capability = capabilities[payload.capabilityId];
            if (participant?.status !== 'unclaimed' || capability?.status !== 'active') continue;
            const reusable = capability.scope === 'any-unclaimed-slot-reusable';
            const epoch = resets.get(payload.participantId);
            if (epoch?.payload.type === 'ParticipantSlotRestored' && claimPredatesResetV2(issues.get(payload.capabilityId)!, epoch)) continue;
            if (reusable) {
                const issue = issues.get(payload.capabilityId)!;
                const reset = resets.get(payload.participantId);
                if (payload.issueOperationId !== issue.operationId || (reset && claimPredatesResetV2(issue, reset))
                    || Object.values(participants).some((candidate) => candidate.status === 'claimed'
                        && candidate.claimedRootPublicKey === payload.claimantRootPublicKey)) continue;
            } else if (payload.claimProof !== undefined) continue;
            participant.status = 'claimed';
            participant.claimedRootPublicKey = payload.claimantRootPublicKey;
            if (!reusable) capability.status = 'consumed';
        } else if (payload.type === 'DeviceAuthorized' && !devices[payload.devicePublicKey]) {
            devices[payload.devicePublicKey] = {
                devicePublicKey: payload.devicePublicKey,
                ownerRootPublicKey: payload.ownerRootPublicKey,
                deviceName: payload.deviceName,
                status: 'active',
            };
        } else if (payload.type === 'DeviceRevoked') {
            const device = devices[payload.devicePublicKey];
            if (device) device.status = 'revoked';
        } else if (payload.type === 'SettlementCreated' && !settlements[payload.settlementId]) {
            const payment: SettlementStateV2 = {
                createdAt: operation.createdAt,
                concurrent: false,
                settlementId: payload.settlementId,
                from: payload.from,
                to: payload.to,
                amountMinorUnits: payload.amountMinorUnits,
                currency: payload.currency,
                operationId: operation.operationId,
            };
            settlements[payment.settlementId] = payment;
            const voidedAt = voidedPayments.get(operation.operationId);
            if (voidedAt !== undefined) {
                payment.voidedAt = voidedAt;
                continue;
            }
            // A later Lamport clock alone does not establish that the payer saw the other entry.
            const key = payment.from + ':' + payment.currency;
            const previous = paymentsByPayer.get(key) ?? [];
            if (previous.length) {
                const seen = new Set(ancestorsFor(operation, byId).map(parent => parent.operationId));
                for (const other of previous) {
                    if (seen.has(other.operationId)) continue;
                    payment.concurrent = true;
                    other.concurrent = true;
                }
            }
            previous.push(payment);
            paymentsByPayer.set(key, previous);
        }
    }

    const expenses = Object.fromEntries(projectExpensesV2(ordered));
    const balances: Record<string, Record<string, number>> = {};
    for (const expenseState of Object.values(expenses)) {
        if (expenseState.status !== 'effective') continue;
        const expense = expenseState.expense;
        addBalance(balances, expense.currency, expense.paidBy, expense.amountMinorUnits);
        for (const [participantId, share] of Object.entries(expense.splits)) {
            addBalance(balances, expense.currency, participantId, -share);
        }
    }
    for (const settlement of Object.values(settlements)) {
        if (settlement.voidedAt !== undefined) continue;
        addBalance(balances, settlement.currency, settlement.from, settlement.amountMinorUnits);
        addBalance(balances, settlement.currency, settlement.to, -settlement.amountMinorUnits);
    }

    const parentIds = new Set(ordered.flatMap(({ parents }) => parents));
    const frontier = ordered
        .map(({ operationId }) => operationId)
        .filter((operationId) => !parentIds.has(operationId))
        .sort();

    return {
        protocolVersion: 2,
        groupId: root.groupId,
        groupName: root.payload.groupName,
        creatorParticipantId: root.payload.creatorParticipantId,
        participants,
        capabilities,
        devices,
        expenses,
        revisions,
        settlements,
        balances,
        frontier,
        operationCount: ordered.length,
    };
}

/** Validate untrusted operations and derive their complete group state. */
export function deriveGroupStateV2(
    values: readonly unknown[],
): GroupStateV2 {
    return projectGroupStateV2(validateAuthorizationV2(values));
}
