import { decode, encode } from 'cborg';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils';
import { z } from 'zod';
import { encodeBase64Url, decodeBase64Url } from '../encoding.js';
import type { InvitePayloadV2 } from './invite.js';

const bytes = (length: number) => z.instanceof(Uint8Array).refine((value) => value.length === length);

// Invitation formats 1 and 2 use the same positions. Scope code 2 is exclusive to format 2.
const commonFields = [
    z.literal(2), z.union([z.literal(0), z.literal(1), z.literal(2)]), bytes(16), z.string(),
    bytes(32), bytes(32), bytes(16), bytes(32), bytes(32), bytes(16).nullable(),
    z.number().int().positive().safe().nullable(),
] as const;
const tupleSchema = z.tuple([...commonFields, z.literal(1).nullable()]);
const rotatedTupleSchema = z.tuple([...commonFields, z.literal(2), bytes(16), z.number().int().positive().safe(), bytes(32)]);

const scopes = ['targeted', 'any-unclaimed-slot', 'any-unclaimed-slot-reusable'] as const;

function uuidBytes(uuid: string): Uint8Array {
    return hexToBytes(uuid.replace(/-/g, ''));
}

function uuidString(value: Uint8Array): string {
    const hex = bytesToHex(value);
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function encodeInvitePayload(payload: InvitePayloadV2): Uint8Array {
    const fields = [
        payload.protocolVersion, scopes.indexOf(payload.scope), uuidBytes(payload.groupId), payload.relayUrl,
        decodeBase64Url(payload.relayGroupCapability), decodeBase64Url(payload.groupSecret),
        uuidBytes(payload.capabilityId), decodeBase64Url(payload.claimSecret), hexToBytes(payload.issueOperationId),
        payload.participantId ? uuidBytes(payload.participantId) : null, payload.displayExpiresAt ?? null,
        payload.relayCipherVersion ?? null,
    ];
    return payload.relayCipherVersion === 2 ? encode(rotatedTupleSchema.parse([
        ...fields, uuidBytes(payload.relayNamespaceId!), payload.keyEpoch, hexToBytes(payload.rotationOperationId!),
    ])) : encode(tupleSchema.parse(fields));
}

export function decodeInvitePayload(plaintext: Uint8Array, confirmed = false, rotated = false): unknown {
    const decoded = decode(plaintext, {
        strict: true, rejectInvalidUtf8: true, allowIndefinite: false,
        allowUndefined: false, allowBigInt: false, allowInfinity: false, allowNaN: false,
    });
    const tuple = rotated ? rotatedTupleSchema.parse(decoded) : tupleSchema.parse(decoded);
    const canonical = encode(tuple);
    if (canonical.length !== plaintext.length || !canonical.every((byte, index) => byte === plaintext[index])) {
        throw new Error('Non-canonical compact invite');
    }
    const [protocolVersion, scope, groupId, relayUrl, relayCapability, groupSecret, capabilityId,
        claimSecret, issueOperationId, participantId, expiresAt, relayCipherVersion] = tuple;
    return {
        protocolVersion, scope: scopes[scope],
        ...(confirmed ? { confirmationRequired: true } : {}),
        groupId: uuidString(groupId), relayUrl, relayGroupCapability: encodeBase64Url(relayCapability),
        groupSecret: encodeBase64Url(groupSecret), capabilityId: uuidString(capabilityId),
        claimSecret: encodeBase64Url(claimSecret), issueOperationId: bytesToHex(issueOperationId),
        ...(participantId === null ? {} : { participantId: uuidString(participantId) }),
        ...(expiresAt === null ? {} : { displayExpiresAt: expiresAt }),
        ...(relayCipherVersion === null ? {} : { relayCipherVersion }),
        ...(tuple.length === 15 ? {
            relayNamespaceId: uuidString(tuple[12]), keyEpoch: tuple[13], rotationOperationId: bytesToHex(tuple[14]),
        } : {}),
    };
}
