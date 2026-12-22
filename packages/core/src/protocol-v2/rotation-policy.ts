import { hash } from '../crypto.js';
import type { SignedOperationV2, OperationPayloadV2 } from './schemas.js';

export type RotationDescriptorV2 = Omit<Extract<OperationPayloadV2, {type: 'GroupKeyRotated'}>, 'type'>;
export type RotationWrapV2 = Extract<OperationPayloadV2, {type: 'GroupKeyDistribution'}>['wraps'][number];

function compareOperations(left: SignedOperationV2, right: SignedOperationV2): number {
    return left.lamportClock - right.lamportClock
        || (left.operationId < right.operationId ? -1 : left.operationId > right.operationId ? 1 : 0);
}

/** Earliest eligible creator device remains the coordinator until its owner revokes it. */
export function rotationCoordinatorV2(history: readonly SignedOperationV2[], creatorRoot: string): string | undefined {
    const registrations = history.filter(entry => entry.payload.type === 'DeviceAuthorized'
        && entry.payload.ownerRootPublicKey === creatorRoot && entry.payload.deviceProof).sort(compareOperations);
    const group = history.find(entry => entry.payload.type === 'GroupCreated');
    const activation = history.filter(entry => entry.payload.type === 'SecurityPolicyActivated').sort(compareOperations)[0];
    const designated = group?.payload.type === 'GroupCreated' ? group.payload.rotationCoordinatorDevicePublicKey : undefined;
    const anchored = activation?.payload.type === 'SecurityPolicyActivated' ? activation.payload.rotationCoordinatorDevicePublicKey : undefined;
    const first = registrations[0]?.payload;
    let current = designated ?? anchored ?? (first?.type === 'DeviceAuthorized' ? first.devicePublicKey : undefined);
    const processed = new Set<string>();
    while (current && !processed.has(current)) {
        processed.add(current);
        const revoked = history.filter(entry => entry.payload.type === 'DeviceRevoked'
            && entry.payload.ownerRootPublicKey === creatorRoot && entry.payload.devicePublicKey === current).sort(compareOperations)[0];
        if (!revoked) {
            return registrations.some(entry => entry.payload.type === 'DeviceAuthorized'
                && entry.payload.devicePublicKey === current) ? current : undefined;
        }
        const known = rotationAncestorsV2(revoked, history);
        const eligible = registrations.filter(entry => entry.payload.type === 'DeviceAuthorized'
            && !processed.has(entry.payload.devicePublicKey));
        const successor = eligible.find(entry => known.has(entry.operationId)) ?? eligible.find(entry => rotationAncestorsV2(entry, history).has(revoked.operationId));
        current = successor?.payload.type === 'DeviceAuthorized' ? successor.payload.devicePublicKey : undefined;
    }
    return undefined;
}

export function rotationRecipientsV2(history: readonly SignedOperationV2[], activeRoots: ReadonlySet<string>) {
    const devices = new Map<string, { root: string; keyAgreementPublicKey: string }>();
    for (const { payload } of history.filter(entry => entry.payload.type === 'DeviceAuthorized').sort(compareOperations)) {
        if (payload.type === 'DeviceAuthorized' && payload.deviceProof && payload.keyAgreementPublicKey
            && activeRoots.has(payload.ownerRootPublicKey)
            && !history.some(candidate => candidate.payload.type === 'DeviceRevoked' && candidate.payload.ownerRootPublicKey === payload.ownerRootPublicKey
                && candidate.payload.devicePublicKey === payload.devicePublicKey)) {
            const id = hash(new TextEncoder().encode(payload.devicePublicKey));
            if (devices.has(id)) continue;
            devices.set(id, {
                root: payload.ownerRootPublicKey, keyAgreementPublicKey: payload.keyAgreementPublicKey,
            });
        }
    }
    return { devices, ready: [...activeRoots].every(root => [...devices.values()].some(device => device.root === root)) };
}

export function sameRotation(left: RotationDescriptorV2, right: RotationDescriptorV2): boolean {
    return left.rotationId === right.rotationId && left.epoch === right.epoch && left.relayNamespaceId === right.relayNamespaceId
        && left.materialCommitment === right.materialCommitment && left.previousRotationId === right.previousRotationId;
}

export function rotationAncestorsV2(operation: SignedOperationV2, history: readonly SignedOperationV2[]): Set<string> {
    const byId = new Map(history.map(entry => [entry.operationId, entry]));
    const known = new Set<string>();
    const pending = [...operation.parents];
    while (pending.length) {
        const id = pending.pop()!;
        if (known.has(id)) continue;
        known.add(id);
        pending.push(...(byId.get(id)?.parents ?? []));
    }
    return known;
}

export function issueInvalidatedByRotationV2(issue: SignedOperationV2, history: readonly SignedOperationV2[]): boolean {
    const rotation = rotationChainV2(history).at(-1);
    return Boolean(rotation && !rotationAncestorsV2(issue, history).has(rotation.operationId));
}

/** Exclude a set of operations and every descendant, without relying on presentation time. */
export function rotationDescendantsV2(ordered: readonly SignedOperationV2[], roots: ReadonlySet<string>): Set<string> {
    const descendants = new Set<string>();
    for (const operation of ordered) {
        if (operation.parents.some(parent => roots.has(parent) || descendants.has(parent))) descendants.add(operation.operationId);
    }
    return descendants;
}

/** Select one valid successor per epoch from deterministic replay. */
export function rotationChainV2(ordered: readonly SignedOperationV2[]): SignedOperationV2[] {
    const candidates = ordered.filter(entry => entry.payload.type === 'GroupKeyRotated').sort(compareOperations);
    if (!candidates.length) return [];
    const result: SignedOperationV2[] = [];
    const creator = ordered.find(entry => entry.payload.type === 'GroupCreated')?.actorPublicKey;
    const revoked = ordered.filter(entry => entry.payload.type === 'DeviceRevoked' && entry.payload.ownerRootPublicKey === creator)
        .map(entry => ({ entry, known: rotationAncestorsV2(entry, ordered) }));
    for (const entry of candidates) {
        const payload = entry.payload;
        if (payload.type !== 'GroupKeyRotated') continue;
        if (revoked.some(({ entry: revocation, known }) => revocation.payload.type === 'DeviceRevoked'
            && revocation.payload.devicePublicKey === entry.actorPublicKey && !known.has(entry.operationId))) continue;
        if (payload.epoch === result.length + 1 && payload.previousRotationId === result.at(-1)?.operationId) result.push(entry);
    }
    return result;
}
