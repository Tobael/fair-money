import { assertMembershipAuthorized, projectSlotsV2, type SlotStateV2 } from './membership-authorization.js';
import { validateOperationGraphV2 } from './graph.js';
import { verifyOperationV2 } from './operation.js';
import { projectGroupStateV2 } from './projector.js';
import { MAX_AMOUNT_MINOR_UNITS_V2, type ExpenseDataV2, type SignedOperationV2 } from './schemas.js';

export type ExpenseEditPolicyV2 = 'collaborative' | 'creator-only' | 'expense-author';

export const defaultExpenseEditPolicyV2: ExpenseEditPolicyV2 = 'collaborative';

function compareOperations(a: SignedOperationV2, b: SignedOperationV2): number {
    return a.lamportClock - b.lamportClock || (a.operationId < b.operationId ? -1 : a.operationId > b.operationId ? 1 : 0);
}

export function ancestorsFor(
    operation: SignedOperationV2,
    byId: ReadonlyMap<string, SignedOperationV2>,
): SignedOperationV2[] {
    const found = new Map<string, SignedOperationV2>();
    const pending = [...operation.parents];
    while (pending.length > 0) {
        const id = pending.pop()!;
        if (found.has(id)) continue;
        const parent = byId.get(id)!;
        found.set(id, parent);
        pending.push(...parent.parents);
    }
    return [...found.values()].sort(compareOperations);
}

export function activeDeviceOwner(actor: string, causal: readonly SignedOperationV2[]): string | undefined {
    const authorizations = causal.filter(({ payload }) =>
        payload.type === 'DeviceAuthorized' && payload.devicePublicKey === actor);
    const authorization = authorizations.find(({ payload }) => payload.type === 'DeviceAuthorized' && payload.deviceProof) ?? authorizations.at(0);
    if (!authorization || authorization.payload.type !== 'DeviceAuthorized') return undefined;
    const ownerRootPublicKey = authorization.payload.ownerRootPublicKey;
    const revoked = causal.some(({ payload }) =>
        payload.type === 'DeviceRevoked'
        && payload.ownerRootPublicKey === ownerRootPublicKey
        && payload.devicePublicKey === actor);
    return revoked ? undefined : ownerRootPublicKey;
}

function activeActorParticipant(
    operation: SignedOperationV2,
    causal: readonly SignedOperationV2[],
    participants: ReadonlyMap<string, SlotStateV2>,
): SlotStateV2 {
    const owner = activeDeviceOwner(operation.actorPublicKey, causal);
    if (!owner) throw new Error('An authorized active participant device is required');
    const participant = [...participants.values()].find((candidate) =>
        !candidate.disabled && candidate.rootPublicKey === owner);
    if (!participant) throw new Error(`${operation.payload.type} requires an authorized active participant device`);
    return participant;
}

function assertExpenseDataParticipants(
    expense: ExpenseDataV2,
    participants: ReadonlyMap<string, SlotStateV2>,
): void {
    const referenced = new Set([expense.paidBy, ...Object.keys(expense.splits)]);
    for (const participantId of referenced) {
        const participant = participants.get(participantId);
        if (!participant || participant.disabled) throw new Error('Expense references an inactive participant slot');
    }
    if (expense.importedPayment && (expense.splits[expense.paidBy] || Object.values(expense.splits).filter(Boolean).length !== 1)) {
        throw new Error('An imported payment requires one distinct recipient');
    }
    const splitTotal = Object.values(expense.splits).reduce((sum, share) => sum + BigInt(share), 0n);
    if (splitTotal !== BigInt(expense.amountMinorUnits)) throw new Error('Expense splits must sum exactly to its amount');
}

export function resolveExpenseCreationV2(expenseId: string, causal: readonly SignedOperationV2[], requireUnique = false): SignedOperationV2 | undefined {
    const matches = causal.filter(entry => entry.payload.type === 'ExpenseCreated'
        && (entry.operationId === expenseId || entry.payload.expenseId === expenseId));
    if (requireUnique && matches.length > 1) throw new Error('Expense ID is ambiguous; use its creating operation ID');
    return matches[0];
}

function expenseCreatorParticipant(
    expenseId: string,
    causal: readonly SignedOperationV2[],
    participants: ReadonlyMap<string, SlotStateV2>,
): SlotStateV2 | undefined {
    const created = resolveExpenseCreationV2(expenseId, causal);
    if (!created) return undefined;
    const createdCausal = ancestorsFor(created, new Map(causal.map(operation => [operation.operationId, operation])));
    const owner = activeDeviceOwner(created.actorPublicKey, createdCausal);
    return [...participants.values()].find(({ rootPublicKey }) => rootPublicKey === owner);
}

function assertExpenseAuthorized(
    operation: SignedOperationV2,
    causal: readonly SignedOperationV2[],
    creatorParticipantId: string,
    expenseEditPolicy: ExpenseEditPolicyV2,
    hardened: boolean,
): void {
    const payload = operation.payload;
    if (!['ExpenseCreated', 'ExpenseCorrected', 'ExpenseVoided', 'SettlementCreated', 'SettlementVoided', 'SettlementDisputed'].includes(payload.type)) return;
    const participants = projectSlotsV2(causal);
    const actor = activeActorParticipant(operation, causal, participants);

    if (payload.type === 'SettlementDisputed') {
        const original = causal.find(entry => entry.operationId === payload.paymentOperationId);
        if (!original || original.payload.type !== 'SettlementCreated' || original.payload.to !== actor.participantId) {
            throw new Error('Only the recipient can dispute a payment');
        }
        if (causal.some(entry => entry.payload.type === 'SettlementDisputed'
            && entry.payload.paymentOperationId === payload.paymentOperationId)) throw new Error('Payment already disputed');
        return;
    }
    if (payload.type === 'SettlementVoided') {
        const original = causal.find(entry => entry.operationId === payload.paymentOperationId);
        if (!original || original.payload.type !== 'SettlementCreated'
            || original.payload.from !== actor.participantId
            || activeDeviceOwner(original.actorPublicKey, ancestorsFor(original, new Map(causal.map(op => [op.operationId, op])))) !== actor.rootPublicKey) {
            throw new Error('Only the original payer can void a payment');
        }
        if (causal.some(entry => entry.payload.type === 'SettlementVoided'
            && entry.payload.paymentOperationId === payload.paymentOperationId)) throw new Error('Payment already voided');
        return;
    }
    if (payload.type === 'SettlementCreated') {
        if (actor.participantId !== payload.from) throw new Error('Settlement must be signed by the paying participant device');
        const recipient = participants.get(payload.to);
        if (!recipient || recipient.disabled) throw new Error('Settlement recipient must be active');
        if (payload.from === payload.to) throw new Error('Settlement participants must differ');
        if (hardened) {
            const projected = projectGroupStateV2(causal);
            const balances = projected.balances[payload.currency];
            const amount = BigInt(payload.amountMinorUnits);
            const from = BigInt(balances?.[payload.from] ?? 0);
            const to = BigInt(balances?.[payload.to] ?? 0);
            // Previously valid signed histories can include overpayments. Keep
            // their historical authorization readable while projection applies
            // the new cap to every payment, including legacy records.
            let historicalFrom = from;
            let historicalTo = to;
            for (const payment of Object.values(projected.settlements)) {
                if (!payment.exceedsBalance || payment.voidedAt !== undefined || payment.disputedAt !== undefined
                    || payment.currency !== payload.currency) continue;
                const delta = BigInt(payment.amountMinorUnits);
                if (payment.from === payload.from) historicalFrom += delta;
                if (payment.to === payload.from) historicalFrom -= delta;
                if (payment.from === payload.to) historicalTo += delta;
                if (payment.to === payload.to) historicalTo -= delta;
            }
            if (payload.amountMinorUnits > MAX_AMOUNT_MINOR_UNITS_V2
                || !((amount <= -from && amount <= to) || (amount <= -historicalFrom && amount <= historicalTo))) {
                throw new Error('Payment exceeds the open balance');
            }
        }
        return;
    }

    if (payload.type === 'ExpenseCreated') {
        const createdExpenseId = payload.expenseId;
        if (hardened && payload.expense.amountMinorUnits > MAX_AMOUNT_MINOR_UNITS_V2) throw new Error('Expense exceeds amount limit');
        assertExpenseDataParticipants(payload.expense, participants);
        if (causal.some((entry) => entry.payload.type === 'ExpenseCreated'
            && entry.payload.expenseId === createdExpenseId)) {
            throw new Error('Expense ID already exists in causal state');
        }
        return;
    }

    if (payload.type !== 'ExpenseCorrected' && payload.type !== 'ExpenseVoided') return;
    const referencedExpenseId = payload.expenseId;

    const created = resolveExpenseCreationV2(referencedExpenseId, causal);
    if (!created) throw new Error('Expense correction or void requires an existing expense');
    const byId = new Map(causal.map(entry => [entry.operationId, entry]));
    const voided = causal.some(entry => entry.payload.type === 'ExpenseVoided'
        && resolveExpenseCreationV2(entry.payload.expenseId, ancestorsFor(entry, byId))?.operationId === created.operationId);
    if (payload.type === 'ExpenseCorrected' && created.payload.type === 'ExpenseCreated'
        && (created.payload.expense.importedPayment || payload.expense.importedPayment)) {
        throw new Error('Void the imported payment and review it again');
    }
    if (voided) throw new Error('A causally voided expense cannot be changed');

    if (expenseEditPolicy === 'creator-only' && actor.participantId !== creatorParticipantId) {
        throw new Error('Expense edit requires the group creator');
    }
    if (expenseEditPolicy === 'expense-author') {
        const author = expenseCreatorParticipant(referencedExpenseId, causal, participants);
        if (author?.participantId !== actor.participantId) throw new Error('Expense edit requires its author');
    }
    if (payload.type === 'ExpenseCorrected') {
        if (hardened && payload.expense.amountMinorUnits > MAX_AMOUNT_MINOR_UNITS_V2) throw new Error('Expense exceeds amount limit');
        assertExpenseDataParticipants(payload.expense, participants);
    }
}

/** Validate the complete currently specified v2 authorization policy. */
export function validateAuthorizationV2(
    values: readonly unknown[],
): SignedOperationV2[] {
    const ordered = validateOperationGraphV2(values);
    const root = ordered[0]!;
    if (root.payload.type !== 'GroupCreated') throw new Error('Invalid protocol v2 root');
    const byId = new Map(ordered.map((operation) => [operation.operationId, operation]));
    for (const operation of ordered) {
        if (operation !== root) assertCausalAuthorization(operation, root, byId);
    }
    return ordered;
}

function assertCausalAuthorization(operation: SignedOperationV2, root: SignedOperationV2, byId: ReadonlyMap<string, SignedOperationV2>): void {
    if (root.payload.type !== 'GroupCreated') throw new Error('Invalid protocol v2 root');
    const causal = ancestorsFor(operation, byId);
    const hardened = root.payload.securityVersion === 1 || causal.some(candidate => candidate.payload.type === 'SecurityPolicyActivated');
    assertMembershipAuthorized(operation, causal, root.actorPublicKey, root.payload.creatorParticipantId, hardened);
    assertExpenseAuthorized(operation, causal, root.payload.creatorParticipantId,
        root.payload.expenseEditPolicy ?? defaultExpenseEditPolicyV2, hardened);
}

/** Validate a received operation set in one causal pass. Invalid records and
 * their descendants are excluded without revalidating the accepted prefix. */
export function selectValidOperationsV2(groupId: string, local: readonly SignedOperationV2[], incoming: readonly SignedOperationV2[]) {
    const localIds = new Set(local.map(operation => operation.operationId));
    const candidates = new Map(local.map(operation => [operation.operationId, operation]));
    for (const operation of incoming) if (!candidates.has(operation.operationId)) candidates.set(operation.operationId, operation);
    const ordered = [...candidates.values()].sort(compareOperations);
    const localRoot = local.find(operation => operation.payload.type === 'GroupCreated');
    const accepted = new Map<string, SignedOperationV2>();
    let root: SignedOperationV2 | undefined;
    let missingHistory = false;
    for (const candidate of ordered) {
        try {
            const operation = verifyOperationV2(candidate);
            if (operation.groupId !== groupId) throw new Error('Remote operation belongs to another group');
            if (operation.payload.type === 'GroupCreated') {
                if (root || (localRoot && localRoot.operationId !== operation.operationId)) throw new Error('Conflicting group root');
                root = operation;
            } else {
                if (operation.parents.some(parent => !candidates.has(parent))) missingHistory = true;
                if (!root || operation.parents.some(parent => !accepted.has(parent))) throw new Error('Missing or rejected parent');
                if (operation.lamportClock !== Math.max(...operation.parents.map(parent => accepted.get(parent)!.lamportClock)) + 1) {
                    throw new Error('Invalid Lamport clock');
                }
                assertCausalAuthorization(operation, root, accepted);
            }
            accepted.set(operation.operationId, operation);
        } catch (error) {
            // A damaged local history must remain visible as an error.
            if (localIds.has(candidate.operationId)) throw error;
        }
    }
    return { operations: [...accepted.values()], missingHistory };
}
