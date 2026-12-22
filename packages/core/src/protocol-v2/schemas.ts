import { z } from 'zod';
import { keyAgreementPublicKeySchema } from '../identity.js';
import { signingPublicKeySchema, signingSignatureSchema, signingSuiteForKey } from '../crypto.js';

export const MAX_AMOUNT_MINOR_UNITS_V2 = 1_000_000_000;

const safeInteger = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const positiveSafeInteger = safeInteger.min(1);
const lowercaseUuid = z.string().uuid().regex(/^[0-9a-f-]+$/);
const hash = z.string().regex(/^[0-9a-f]{64}$/);
const publicKey = signingPublicKeySchema;
const name = z.string().min(1).max(100);

export const expenseDataV2Schema = z.object({
    description: z.string().min(1).max(500),
    amountMinorUnits: positiveSafeInteger,
    currency: z.string().regex(/^[A-Z]{3}$/),
    paidBy: lowercaseUuid,
    splits: z.record(lowercaseUuid, safeInteger),
    expenseDate: z.iso.date().optional(),
    importedPayment: z.literal(true).optional(),
    category: z.string().max(100).optional(),
}).strict();

export const claimCapabilityScopeV2Schema = z.enum(['targeted', 'any-unclaimed-slot', 'any-unclaimed-slot-reusable']);
export type ClaimCapabilityScopeV2 = z.infer<typeof claimCapabilityScopeV2Schema>;
const reusableProofPublicKey = signingPublicKeySchema.refine((value) => signingSuiteForKey(value) === 'ml-dsa-65');
const reusableProofSignature = signingSignatureSchema.refine((value) => signingSuiteForKey(value) === 'ml-dsa-65');

const keyRotationDescriptor = {
    rotationId: lowercaseUuid,
    epoch: positiveSafeInteger,
    relayNamespaceId: lowercaseUuid,
    materialCommitment: hash,
    previousRotationId: hash.optional(),
};
const keyRotationWrap = z.object({
    recipientId: hash,
    kemCiphertext: z.string().regex(/^[A-Za-z0-9_-]{1450}[AEIMQUYcgkosw048]$/),
    encryptedMaterial: z.string().regex(/^[A-Za-z0-9_-]{122}[AEIMQUYcgkosw048]$/),
}).strict();

export const operationPayloadV2Schema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('GroupCreated'), groupName: name, creatorParticipantId: lowercaseUuid, creatorDisplayName: name, rotationCoordinatorDevicePublicKey: publicKey.optional(), securityVersion: z.literal(1).optional(), expenseEditPolicy: z.enum(['collaborative', 'creator-only', 'expense-author']).optional() }).strict(),
    z.object({ type: z.literal('HistoryMerged') }).strict(),
    z.object({ type: z.literal('GroupKeyDistribution'), ...keyRotationDescriptor, wraps: z.array(keyRotationWrap).min(1).max(16) }).strict(),
    z.object({ type: z.literal('GroupKeyRotated'), ...keyRotationDescriptor }).strict(),
    z.object({ type: z.literal('SecurityPolicyActivated'), version: z.literal(1), rotationCoordinatorDevicePublicKey: publicKey.optional() }).strict(),
    z.object({ type: z.literal('ParticipantSlotCreated'), participantId: lowercaseUuid, displayName: name }).strict(),
    z.object({ type: z.literal('ParticipantSlotRenamed'), participantId: lowercaseUuid, displayName: name }).strict(),
    z.object({ type: z.literal('ParticipantSlotDisabled'), participantId: lowercaseUuid, reason: z.string().max(500).optional() }).strict(),
    z.object({ type: z.literal('ParticipantSlotRestored'), participantId: lowercaseUuid }).strict(),
    z.object({ type: z.literal('ParticipantSlotReset'), participantId: lowercaseUuid, reason: z.string().max(500).optional() }).strict(),
    z.object({ type: z.literal('ClaimCapabilityIssued'), capabilityId: lowercaseUuid, scope: claimCapabilityScopeV2Schema, participantId: lowercaseUuid.optional(), secretCommitment: hash, proofPublicKey: reusableProofPublicKey.optional(), confirmationRequired: z.literal(true).optional(), displayExpiresAt: positiveSafeInteger.optional() }).strict()
        .refine(payload => (payload.scope === 'any-unclaimed-slot-reusable' || payload.confirmationRequired === true) === (payload.proofPublicKey !== undefined), 'Proof-backed capabilities require an ML-DSA-65 proof key'),
    z.object({ type: z.literal('ClaimCapabilityRevoked'), capabilityId: lowercaseUuid }).strict(),
    z.object({ type: z.literal('ParticipantSlotClaimed'), capabilityId: lowercaseUuid, participantId: lowercaseUuid, claimantRootPublicKey: publicKey, claimSecret: z.string().regex(/^[A-Za-z0-9_-]{43}$/).optional(), issueOperationId: hash.optional(), claimProof: reusableProofSignature.optional() }).strict()
        .refine((payload) => payload.claimSecret !== undefined
            ? payload.claimProof === undefined && payload.issueOperationId === undefined
            : payload.claimProof !== undefined && payload.issueOperationId !== undefined,
        'A claim requires exactly one supported proof format'),
    z.object({ type: z.literal('ParticipantSlotClaimConfirmed'), claimOperationId: hash }).strict(),
    z.object({ type: z.literal('ExpenseCreated'), expenseId: lowercaseUuid, expense: expenseDataV2Schema }).strict(),
    z.object({ type: z.literal('ExpenseCorrected'), expenseId: z.union([lowercaseUuid, hash]), expense: expenseDataV2Schema, reason: z.string().min(1).max(500) }).strict(),
    z.object({ type: z.literal('ExpenseVoided'), expenseId: z.union([lowercaseUuid, hash]), reason: z.string().max(500).optional() }).strict(),
    z.object({ type: z.literal('SettlementVoided'), paymentOperationId: hash }).strict(),
    z.object({ type: z.literal('SettlementDisputed'), paymentOperationId: hash }).strict(),
    z.object({ type: z.literal('SettlementCreated'), settlementId: lowercaseUuid, from: lowercaseUuid, to: lowercaseUuid, amountMinorUnits: positiveSafeInteger, currency: z.string().regex(/^[A-Z]{3}$/) }).strict(),
    z.object({ type: z.literal('DeviceAuthorized'), ownerRootPublicKey: publicKey, devicePublicKey: publicKey, deviceName: name, deviceProof: signingSignatureSchema.optional(), keyAgreementPublicKey: keyAgreementPublicKeySchema.optional() }).strict(),
    z.object({ type: z.literal('DeviceRevoked'), ownerRootPublicKey: publicKey, devicePublicKey: publicKey, reason: z.string().max(500).optional() }).strict(),
]);

const operationBodySchema = z.object({
    protocolVersion: z.literal(2),
    signatureSuite: z.literal('ml-dsa-65').optional(),
    groupId: lowercaseUuid,
    parents: z.array(hash).max(32),
    lamportClock: safeInteger,
    createdAt: positiveSafeInteger,
    actorPublicKey: publicKey,
    payload: operationPayloadV2Schema,
}).strict();

export const unsignedOperationV2Schema = operationBodySchema.superRefine((operation, context) => {
    if (signingSuiteForKey(operation.actorPublicKey) !== (operation.signatureSuite ?? 'ed25519')) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ['signatureSuite'], message: 'Signing suite does not match the actor key' });
    }
    const sortedParents = [...operation.parents].sort();
    if (new Set(operation.parents).size !== operation.parents.length) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ['parents'], message: 'Parent IDs must be unique' });
    }
    if (operation.parents.some((parent, index) => parent !== sortedParents[index])) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ['parents'], message: 'Parent IDs must be lexicographically sorted' });
    }
    if (operation.payload.type === 'HistoryMerged' && operation.parents.length < 2) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ['parents'], message: 'A history merge requires at least two parents' });
    }
    const isRoot = operation.payload.type === 'GroupCreated';
    if (isRoot !== (operation.parents.length === 0 && operation.lamportClock === 0)) {
        context.addIssue({ code: z.ZodIssueCode.custom, message: 'Only GroupCreated may have an empty frontier and clock zero' });
    }
});

export const signedOperationV2Schema = operationBodySchema.extend({
    operationId: hash,
    signature: signingSignatureSchema,
}).strict().superRefine((operation, context) => {
    const suite = operation.signatureSuite ?? 'ed25519';
    if (signingSuiteForKey(operation.actorPublicKey) !== suite || signingSuiteForKey(operation.signature) !== suite) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ['signatureSuite'], message: 'Signing suite does not match the key and signature' });
    }
});

export type OperationPayloadV2 = z.infer<typeof operationPayloadV2Schema>;
export type ExpenseDataV2 = z.infer<typeof expenseDataV2Schema>;
export type UnsignedOperationV2 = z.infer<typeof unsignedOperationV2Schema>;
export type SignedOperationV2 = z.infer<typeof signedOperationV2Schema>;
