import {
    ancestorsFor,
    activeDeviceOwner,
    resolveExpenseCreationV2,
    validateAuthorizationV2,
} from './authorization.js';
import { rotationChainV2, rotationCoordinatorV2, rotationAncestorsV2, rotationRecipientsV2, issueInvalidatedByRotationV2 } from './rotation-policy.js';
import { claimPredatesResetV2, projectSlotsV2, effectiveClaimPayloadV2, claimIssueV2 } from './membership-authorization.js';
import { MAX_AMOUNT_MINOR_UNITS_V2, type ClaimCapabilityScopeV2, type ExpenseDataV2, type OperationPayloadV2, type SignedOperationV2 } from './schemas.js';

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
    proofVerified?: boolean;
    keyAgreementPublicKey?: string;
}

export interface SettlementStateV2 {
    createdAt: number;
    concurrent: boolean;
    voidedAt?: number;
    disputedAt?: number;
    exceedsBalance?: boolean;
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
    pendingClaims?: Array<{ claimOperationId: string; participantId: string; claimantRootPublicKey: string; capabilityId: string }>;
    devices: Record<string, DeviceStateV2>;
    expenses: Record<string, ExpenseProjectionV2>;
    revisions: Record<string, ExpenseRevision[]>;
    settlements: Record<string, SettlementStateV2>;
    balances: Record<string, Record<string, number>>;
    frontier: string[];
    operationCount: number;
    keyRotation?: { epoch: number; pending: boolean; ready: boolean; coordinatorDevicePublicKey?: string };

}

function compareTuple(a: ProjectionOperationV2, b: ProjectionOperationV2): number {
    return a.lamportClock - b.lamportClock || (a.operationId < b.operationId ? -1 : a.operationId > b.operationId ? 1 : 0);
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
        if (!entries.some(entry => entry.payload.type === 'ExpenseCreated')) continue;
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
    balances: Record<string, Record<string, bigint>>,
    currency: string,
    participantId: string,
    amount: number,
): void {
    const currencyBalances = balances[currency] ?? {};
    currencyBalances[participantId] = (currencyBalances[participantId] ?? 0n) + BigInt(amount);
    balances[currency] = currencyBalances;
}

/**
 * A removal or revocation signs a causal frontier. Operations from the
 * removed authority that are absent from this frontier have no financial effect.
 */
function effectiveFinancialHistory(ordered: readonly SignedOperationV2[]): SignedOperationV2[] {
    const byId = new Map(ordered.map(op => [op.operationId, op]));
    const cutoffs = ordered.flatMap(operation => {
        const payload = operation.payload;
        if (payload.type !== 'DeviceRevoked' && payload.type !== 'ParticipantSlotDisabled'
            && payload.type !== 'ParticipantSlotReset' && payload.type !== 'ParticipantSlotRestored') return [];
        const causal = ancestorsFor(operation, byId);
        return [{ operation, ancestors: new Set(causal.map(op => op.operationId)), slots: projectSlotsV2(causal) }];
    });
    const checkpoint = ordered.find(operation => operation.payload.type === 'SecurityPolicyActivated');
    const anchored = new Set(checkpoint ? ancestorsFor(checkpoint, byId).map(op => op.operationId) : []);
    const claimedSlots = new Set<string>();
    const conflictingClaims = ordered.some(operation => {
        if (operation.payload.type !== 'ParticipantSlotClaimed') return false;
        if (claimedSlots.has(operation.payload.participantId)) return true;
        claimedSlots.add(operation.payload.participantId);
        return false;
    });
    if (!cutoffs.length && !checkpoint && !conflictingClaims) return [...ordered];
    const effectiveSlots = projectSlotsV2(ordered);
    return ordered.filter(operation => {
        const type = operation.payload.type;
        if (type !== 'ExpenseCreated' && type !== 'ExpenseCorrected' && type !== 'ExpenseVoided'
            && type !== 'SettlementCreated' && type !== 'SettlementVoided' && type !== 'SettlementDisputed') {
            return !cutoffs.some(cutoff => cutoff.operation.payload.type === 'DeviceRevoked'
                && cutoff.operation.payload.devicePublicKey === operation.actorPublicKey
                && !cutoff.ancestors.has(operation.operationId));
        }
        const causal = ancestorsFor(operation, byId);
        const ancestors = new Set(causal.map(op => op.operationId));
        const owner = activeDeviceOwner(operation.actorPublicKey, causal);
        if (checkpoint && !anchored.has(operation.operationId)) {
            const authorization = causal.find(entry => entry.payload.type === 'DeviceAuthorized'
                && entry.payload.devicePublicKey === operation.actorPublicKey && entry.payload.ownerRootPublicKey === owner
                && (entry.payload.deviceProof || anchored.has(entry.operationId)));
            if (!authorization) return false;
            const claim = causal.find(entry => entry.payload.type === 'ParticipantSlotClaimed' && entry.actorPublicKey === owner);
            if (claim && !anchored.has(claim.operationId) && !effectiveClaimPayloadV2(claim, ordered)
                && !ordered.some(entry => entry.payload.type === 'ParticipantSlotClaimConfirmed' && entry.payload.claimOperationId === claim.operationId)) return false;
        }
        const slot = [...projectSlotsV2(causal).values()].find(candidate => candidate.rootPublicKey === owner);
        if (!slot) return false;
        if (effectiveSlots.get(slot.participantId)?.rootPublicKey !== owner
            && !cutoffs.some(cutoff => cutoff.ancestors.has(operation.operationId)
                && cutoff.slots.get(slot.participantId)?.rootPublicKey === owner)) return false;
        return !cutoffs.some(cutoff => {
            if (cutoff.ancestors.has(operation.operationId)) return false;
            const payload = cutoff.operation.payload;
            if (payload.type === 'DeviceRevoked') {
                return payload.ownerRootPublicKey === owner && payload.devicePublicKey === operation.actorPublicKey;
            }
            if (payload.type !== 'ParticipantSlotDisabled' && payload.type !== 'ParticipantSlotReset'
                && payload.type !== 'ParticipantSlotRestored') return false;
            if (slot?.participantId !== payload.participantId || cutoff.slots.get(payload.participantId)?.rootPublicKey !== owner) return false;
            // A new claim in the new slot epoch restores authority.
            return !ancestors.has(cutoff.operation.operationId);
        });
    });
}

/** Project operations that have already passed full v2 authorization. */
export function projectGroupStateV2(operations: readonly SignedOperationV2[]): GroupStateV2 {
    const fullHistory = [...operations].sort(compareTuple);
    const byId = new Map(fullHistory.map(operation => [operation.operationId, operation]));
    const checkpoint = fullHistory.find(operation => operation.payload.type === 'SecurityPolicyActivated');
    const checkpointAncestors = new Set(checkpoint ? ancestorsFor(checkpoint, byId).map(operation => operation.operationId) : []);
    const effectiveHistory = effectiveFinancialHistory(fullHistory);
    const expenseCreates = effectiveHistory.filter(operation => operation.payload.type === 'ExpenseCreated');
    const expenseIds = new Map<string, number>();
    for (const operation of expenseCreates) {
        if (operation.payload.type !== 'ExpenseCreated') continue;
        const id = operation.payload.expenseId;
        expenseIds.set(id, (expenseIds.get(id) ?? 0) + 1);
    }
    const projectionId = (creation: SignedOperationV2) => {
        if (creation.payload.type !== 'ExpenseCreated') throw new Error('Expected expense creation');
        // Keep existing unique UUID routes readable. Concurrent duplicate UUIDs
        // get distinct, authenticated operation IDs.
        return (expenseIds.get(creation.payload.expenseId) ?? 0) > 1
            ? creation.operationId : creation.payload.expenseId;
    };
    const ordered = effectiveHistory.flatMap(operation => {
        const payload = operation.payload;
        if (payload.type === 'ExpenseCreated') return [{ ...operation, payload: { ...payload, expenseId: projectionId(operation) } }];
        if (payload.type !== 'ExpenseCorrected' && payload.type !== 'ExpenseVoided') return [operation];
        const creation = resolveExpenseCreationV2(payload.expenseId, ancestorsFor(operation, byId));
        if (!creation || !expenseCreates.some(candidate => candidate.operationId === creation.operationId)) return [];
        return [{ ...operation, payload: { ...payload, expenseId: projectionId(creation) } }];
    });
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
    const pendingClaims: NonNullable<GroupStateV2['pendingClaims']> = [];
    const issues = new Map<string, SignedOperationV2>();
    const resets = new Map<string, SignedOperationV2>();
    const devices: Record<string, DeviceStateV2> = {};
    const settlements: Record<string, SettlementStateV2> = {};
    const revisions: GroupStateV2['revisions'] = {};
    const voidedPayments = new Map<string, number>();
    const disputedPayments = new Map<string, number>();
    for (const { payload, createdAt } of ordered) {
        if (payload.type === 'SettlementDisputed' && !disputedPayments.has(payload.paymentOperationId)) {
            disputedPayments.set(payload.paymentOperationId, createdAt);
        }
        if (payload.type === 'SettlementVoided' && !voidedPayments.has(payload.paymentOperationId)) {
            voidedPayments.set(payload.paymentOperationId, createdAt);
        }
    }
    const paymentsByPayer = new Map<string, SettlementStateV2[]>();
    for (const operation of ordered) {
        const effectiveClaim = effectiveClaimPayloadV2(operation, fullHistory);
        if (operation.payload.type === 'ParticipantSlotClaimed' && !effectiveClaim) {
            const { participantId, claimantRootPublicKey, capabilityId } = operation.payload;
            pendingClaims.push({ claimOperationId: operation.operationId, participantId, claimantRootPublicKey, capabilityId });
            continue;
        }
        const payload = effectiveClaim ?? operation.payload;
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
            const claimIssue = issues.get(payload.capabilityId);
            if (epoch && claimIssue && (epoch.payload.type === 'ParticipantSlotRestored'
                || (claimIssue.payload.type === 'ClaimCapabilityIssued' && claimIssue.payload.confirmationRequired))
                && claimPredatesResetV2(claimIssue, epoch, fullHistory)) continue;
            if (reusable) {
                const issue = issues.get(payload.capabilityId)!;
                const reset = resets.get(payload.participantId);
                if (payload.issueOperationId !== issue.operationId || (reset && claimPredatesResetV2(issue, reset, fullHistory))
                    || Object.values(participants).some((candidate) => candidate.status === 'claimed'
                        && candidate.claimedRootPublicKey === payload.claimantRootPublicKey)) continue;
            } else if (payload.claimProof !== undefined && !capability.proofPublicKey) continue;
            participant.status = 'claimed';
            participant.claimedRootPublicKey = payload.claimantRootPublicKey;
            if (!reusable) capability.status = 'consumed';
        } else if (payload.type === 'DeviceAuthorized' && (!checkpoint || payload.deviceProof || checkpointAncestors.has(operation.operationId)) && (!devices[payload.devicePublicKey]
            || (payload.deviceProof && (!devices[payload.devicePublicKey]?.proofVerified
                || (payload.keyAgreementPublicKey && !devices[payload.devicePublicKey]?.keyAgreementPublicKey
                    && devices[payload.devicePublicKey]?.ownerRootPublicKey === payload.ownerRootPublicKey))))) {
            devices[payload.devicePublicKey] = {
                devicePublicKey: payload.devicePublicKey,
                ownerRootPublicKey: payload.ownerRootPublicKey,
                deviceName: payload.deviceName,
                status: 'active',
                ...(payload.deviceProof ? { proofVerified: true } : {}),
                ...(payload.keyAgreementPublicKey ? { keyAgreementPublicKey: payload.keyAgreementPublicKey } : {}),
            };
        } else if (payload.type === 'DeviceRevoked') {
            const device = devices[payload.devicePublicKey];
            if (device?.ownerRootPublicKey === payload.ownerRootPublicKey) device.status = 'revoked';
        } else if (payload.type === 'SettlementCreated') {
            const payment: SettlementStateV2 = {
                createdAt: operation.createdAt,
                concurrent: false,
                settlementId: operation.operationId,
                from: payload.from,
                to: payload.to,
                amountMinorUnits: payload.amountMinorUnits,
                currency: payload.currency,
                operationId: operation.operationId,
            };
            settlements[payment.settlementId] = payment;
            const disputedAt = disputedPayments.get(operation.operationId);
            if (disputedAt !== undefined) payment.disputedAt = disputedAt;
            const voidedAt = voidedPayments.get(operation.operationId);
            if (voidedAt !== undefined) {
                payment.voidedAt = voidedAt;
                continue;
            }
            if (disputedAt !== undefined) continue;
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

    // A concurrent credential upgrade must never resurrect a revoked device.
    for (const { payload } of ordered) {
        if (payload.type !== 'DeviceRevoked') continue;
        const device = devices[payload.devicePublicKey];
        if (device?.ownerRootPublicKey === payload.ownerRootPublicKey) device.status = 'revoked';
    }

    const expenses = Object.fromEntries(projectExpensesV2(ordered));
    const exactBalances: Record<string, Record<string, bigint>> = {};
    const activeExpenses = new Map<string, ExpenseDataV2>();
    const voidedExpenses = new Set<string>();
    const countedPayments: SettlementStateV2[] = [];
    const activePayments = new Map<string, SettlementStateV2>();
    const cancellations = new Map<string, string[]>();
    for (const operation of ordered) {
        if (operation.payload.type !== 'SettlementVoided' && operation.payload.type !== 'SettlementDisputed') continue;
        const id = operation.payload.paymentOperationId;
        const entries = cancellations.get(id) ?? [];
        entries.push(operation.operationId);
        cancellations.set(id, entries);
    }
    const fits = (balances: typeof exactBalances, payment: SettlementStateV2) => {
        const currency = balances[payment.currency];
        const amount = BigInt(payment.amountMinorUnits);
        return payment.amountMinorUnits <= MAX_AMOUNT_MINOR_UNITS_V2
            && amount <= -(currency?.[payment.from] ?? 0n) && amount <= (currency?.[payment.to] ?? 0n);
    };
    const applyExpense = (balances: typeof exactBalances, expense: ExpenseDataV2, direction: 1 | -1) => {
        addBalance(balances, expense.currency, expense.paidBy, direction * expense.amountMinorUnits);
        for (const [participantId, share] of Object.entries(expense.splits)) {
            addBalance(balances, expense.currency, participantId, -direction * share);
        }
    };
    const applyPayment = (balances: typeof exactBalances, payment: SettlementStateV2, direction: 1 | -1 = 1) => {
        addBalance(balances, payment.currency, payment.from, direction * payment.amountMinorUnits);
        addBalance(balances, payment.currency, payment.to, -direction * payment.amountMinorUnits);
    };
    // Replay in authenticated Lamport order. An expense revision changes the
    // balance from that point onward; timestamps cannot move a payment before it.
    // Concurrent claims compete for the same outstanding balance deterministically.
    for (const operation of ordered) {
        const payload = operation.payload;
        if (payload.type === 'ExpenseCreated' || payload.type === 'ExpenseCorrected' || payload.type === 'ExpenseVoided') {
            const id = payload.expenseId;
            if (voidedExpenses.has(id)) continue;
            const previous = activeExpenses.get(id);
            if (previous) applyExpense(exactBalances, previous, -1);
            if (payload.type === 'ExpenseVoided') {
                voidedExpenses.add(id);
                activeExpenses.delete(id);
            } else {
                activeExpenses.set(id, payload.expense);
                applyExpense(exactBalances, payload.expense, 1);
            }
        } else if (payload.type === 'SettlementCreated') {
            const payment = settlements[operation.operationId]!;
            // Legacy histories can contain signed claims that exceed their own
            // causal balance. Keep the records readable, but deny financial effect.
            const seen = new Set(ancestorsFor(operation, byId).map(parent => parent.operationId));
            const causalBalances: typeof exactBalances = {};
            for (const entry of projectExpensesV2(ordered.filter(candidate => seen.has(candidate.operationId))).values()) {
                if (entry.status === 'effective') applyExpense(causalBalances, entry.expense, 1);
            }
            for (const prior of countedPayments) {
                if (seen.has(prior.operationId) && !cancellations.get(prior.operationId)?.some(id => seen.has(id))) applyPayment(causalBalances, prior);
            }
            if (!fits(exactBalances, payment) || !fits(causalBalances, payment)) {
                payment.exceedsBalance = true;
                continue;
            }
            applyPayment(exactBalances, payment);
            countedPayments.push(payment);
            activePayments.set(payment.operationId, payment);
        } else if (payload.type === 'SettlementVoided' || payload.type === 'SettlementDisputed') {
            const payment = activePayments.get(payload.paymentOperationId);
            if (payment) {
                applyPayment(exactBalances, payment, -1);
                activePayments.delete(payload.paymentOperationId);
            }
        }
    }

    const finalBalances: typeof exactBalances = {};
    for (const entry of Object.values(expenses)) {
        if (entry.status === 'effective') applyExpense(finalBalances, entry.expense, 1);
    }
    for (const payment of activePayments.values()) applyPayment(finalBalances, payment);
    const balances: Record<string, Record<string, number>> = Object.fromEntries(
        Object.entries(finalBalances).map(([currency, entries]) => [currency, Object.fromEntries(
            Object.entries(entries).map(([participantId, amount]) => {
                const value = Number(amount);
                if (!Number.isSafeInteger(value)) throw new Error('Balance exceeds safe integer range');
                return [participantId, value];
            }),
        )]),
    );

    const rotations = rotationChainV2(fullHistory);
    const latestRotation = rotations.at(-1);
    if (latestRotation) {
        for (const [capabilityId, issue] of issues) {
            if (capabilities[capabilityId]?.status === 'active' && issueInvalidatedByRotationV2(issue, fullHistory)) {
                capabilities[capabilityId]!.status = 'revoked';
            }
        }
    }
    const rotationCutoff = latestRotation ? rotationAncestorsV2(latestRotation, fullHistory) : new Set<string>();
    const rotationPending = ordered.some(operation => {
        const payload = operation.payload;
        if (payload.type !== 'ParticipantSlotDisabled' && payload.type !== 'ParticipantSlotReset') return false;
        if (rotationCutoff.has(operation.operationId)) return false;
        const causalSlot = projectSlotsV2(ancestorsFor(operation, byId)).get(payload.participantId);
        return Boolean(causalSlot?.rootPublicKey);
    });
    const rotationRoots = new Set(Object.values(participants).filter(person => person.status === 'claimed' && person.claimedRootPublicKey)
        .map(person => person.claimedRootPublicKey!));
    const keyRotation = {
        epoch: rotations.length, pending: rotationPending,
        ready: rotationRecipientsV2(fullHistory, rotationRoots).ready,
        coordinatorDevicePublicKey: rotationCoordinatorV2(fullHistory, root.actorPublicKey),
    };

    const parentIds = new Set(fullHistory.flatMap(({ parents }) => parents));
    const frontier = fullHistory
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
        pendingClaims: pendingClaims.filter(claim => {
            const issue = claimIssueV2(fullHistory, claim.capabilityId);
            const reset = resets.get(claim.participantId);
            return participants[claim.participantId]?.status === 'unclaimed'
                && capabilities[claim.capabilityId]?.status === 'active'
                && !(issue && reset && claimPredatesResetV2(issue, reset, fullHistory))
                && !Object.values(participants).some(participant => participant.status === 'claimed'
                    && participant.claimedRootPublicKey === claim.claimantRootPublicKey);
        }),
        devices,
        expenses,
        revisions,
        settlements,
        balances,
        frontier,
        operationCount: fullHistory.length,
        keyRotation,
    };
}

/** Validate untrusted operations and derive their complete group state. */
export function deriveGroupStateV2(
    values: readonly unknown[],
): GroupStateV2 {
    return projectGroupStateV2(validateAuthorizationV2(values));
}
