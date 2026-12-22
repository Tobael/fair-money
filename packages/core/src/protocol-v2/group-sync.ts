import { exchangeEncryptedSet } from '../sync/encrypted-set.js';
import type { Transport } from '../sync/transport.js';
import type { GroupServiceV2 } from './group-service.js';
import { rotationAncestorsV2, rotationChainV2, rotationDescendantsV2 } from './rotation-policy.js';
import { assertRotatedAccessV2 } from './key-rotation.js';
import { validateAuthorizationV2 } from './authorization.js';
import { verifyOperationV2 } from './operation.js';
import type { GroupAccessV2 } from './storage.js';

export async function synchronizeGroupV2(service: GroupServiceV2, access: GroupAccessV2, transport?: Transport) {
    let waitingForHistory = false;
    await exchangeEncryptedSet({
        access, transport,
        parse(value, id) {
            const record = verifyOperationV2(value);
            if (record.groupId !== access.groupId || record.operationId !== id) throw new Error('Relay operation ID mismatch');
            return record;
        },
        known: () => service.getOperations(access.groupId),
        async local() {
            const records = await service.getOperations(access.groupId);
            if (!records.length || (access.relayCipherVersion !== 2
                && !records.some(operation => operation.payload.type === 'GroupKeyRotated'))) return records;
            const ordered = validateAuthorizationV2(records);
            const rotations = rotationChainV2(ordered);
            const epoch = access.keyEpoch ?? 0;
            // Publish only the signed transition's historical frontier under an old key.
            // A superseded concurrent rotation also stops carrying fresh operations.
            const ownRotation = access.rotationOperationId ? ordered.find(entry => entry.operationId === access.rotationOperationId) : undefined;
            const canonical = !epoch || rotations[epoch - 1]?.operationId === access.rotationOperationId;
            const transitions = ordered.filter(candidate => candidate.payload.type === 'GroupKeyRotated'
                && candidate.payload.epoch === epoch + 1 && candidate.payload.previousRotationId === access.rotationOperationId);
            const cutoff = canonical ? rotations[epoch] ?? transitions[0] : ownRotation;
            if (access.relayCipherVersion === 2) {
                if (!ownRotation) return [];
                assertRotatedAccessV2(access, ordered);
            }
            if (!cutoff) return canonical ? records : [];
            const allowed = rotationAncestorsV2(cutoff, ordered);
            allowed.add(cutoff.operationId);
            // Never disclose operations that causally descend from a transition
            // under its predecessor key, even if a stale coordinator is replaced.
            const transitionIds = new Set(transitions.map(candidate => candidate.operationId));
            const unsafe = rotationDescendantsV2(ordered, transitionIds);
            for (const candidate of transitions) {
                allowed.add(candidate.operationId);
                for (const id of rotationAncestorsV2(candidate, ordered)) allowed.add(id);
            }
            return records.filter(record => allowed.has(record.operationId) && !unsafe.has(record.operationId));
        },
        id: (record) => record.operationId,
        async accept(records) {
            if (records.length === 0) {
                waitingForHistory = !(await service.getGroupState(access.groupId));
                return;
            }
            try {
                await service.acceptOperations(access.groupId, records);
                waitingForHistory = false;
            } catch {
                const local = await service.getOperations(access.groupId);
                const accepted = new Set(local.map(record => record.operationId));
                const ordered = records.filter(record => !accepted.has(record.operationId))
                    .sort((a, b) => a.lamportClock - b.lamportClock || (a.operationId < b.operationId ? -1 : a.operationId > b.operationId ? 1 : 0));
                const candidates = new Set(ordered.map(record => record.operationId));
                let missingHistory = false;
                for (const record of ordered) {
                    if (record.parents.some(parent => !accepted.has(parent))) {
                        if (record.parents.some(parent => !accepted.has(parent) && !candidates.has(parent))) missingHistory = true;
                        continue;
                    }
                    try {
                        await service.acceptOperations(access.groupId, [record]);
                        accepted.add(record.operationId);
                    } catch {
                        // Reject unauthorized operations and their descendants.
                    }
                }
                waitingForHistory = missingHistory || !(await service.getGroupState(access.groupId));
            }
        },
    });
    if (access.relayCipherVersion === 2) {
        const history = await service.getOperations(access.groupId);
        if (!history.some(operation => operation.operationId === access.rotationOperationId)) waitingForHistory = true;
        else assertRotatedAccessV2(access, history);
    }
    return { state: await service.getGroupState(access.groupId), waitingForHistory };
}
