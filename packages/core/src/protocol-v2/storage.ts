import { signedOperationV2Schema, type SignedOperationV2 } from './schemas.js';
import { z } from 'zod';

const base64Secret = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

const accessFields = z.object({
    groupId: z.string().uuid().regex(/^[0-9a-f-]+$/),
    relayUrl: z.string().url().refine((value) => {
        const url = new URL(value);
        if (url.username || url.password || url.hash) return false;
        return ['https:', 'wss:'].includes(url.protocol)
            || (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && url.protocol === 'ws:');
    }, { message: 'Relay URL must use HTTPS or WSS' }),
    relayGroupCapability: base64Secret,
    groupSecret: base64Secret,
    relayCipherVersion: z.union([z.literal(1), z.literal(2)]).optional(),
    keyEpoch: z.number().int().positive().safe().optional(),
    relayNamespaceId: z.string().uuid().regex(/^[0-9a-f-]+$/).optional(),
    rotationOperationId: z.string().regex(/^[0-9a-f]{64}$/).optional(),
}).strict();

function checkAccess(access: z.infer<typeof accessFields>, context: z.RefinementCtx): void {
    const rotated = access.relayCipherVersion === 2;
    if (rotated !== Boolean(access.keyEpoch && access.relayNamespaceId && access.rotationOperationId)
        || (!rotated && (access.keyEpoch || access.relayNamespaceId || access.rotationOperationId))) {
        context.addIssue({ code: 'custom', message: 'Invalid relay key epoch' });
    }
    if (access.relayCipherVersion === undefined) return;
    for (const field of ['relayGroupCapability', 'groupSecret'] as const) {
        if (!/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(access[field])) {
            context.addIssue({ code: 'custom', path: [field], message: 'Non-canonical access secret' });
        }
    }
}

export const groupAccessV2Schema = accessFields.extend({
    previousEpochs: z.array(accessFields.superRefine(checkAccess)).optional(),
}).strict().superRefine((access, context) => {
    checkAccess(access, context);
    const namespaces = new Set([access.relayNamespaceId ?? access.groupId]);
    for (const prior of access.previousEpochs ?? []) {
        const namespace = prior.relayNamespaceId ?? prior.groupId;
        if (prior.groupId !== access.groupId || prior.relayUrl !== access.relayUrl || namespaces.has(namespace)) {
            context.addIssue({ code: 'custom', path: ['previousEpochs'], message: 'Conflicting archived group access' });
        }
        namespaces.add(namespace);
    }
});

export type GroupAccessV2 = z.infer<typeof groupAccessV2Schema>;

export function groupAccessMatches(left: GroupAccessV2, right: GroupAccessV2): boolean {
    return left.groupId === right.groupId && left.relayUrl === right.relayUrl
        && left.relayGroupCapability === right.relayGroupCapability
        && left.groupSecret === right.groupSecret && left.relayCipherVersion === right.relayCipherVersion
        && left.keyEpoch === right.keyEpoch && left.relayNamespaceId === right.relayNamespaceId
        && left.rotationOperationId === right.rotationOperationId;
}

export function relayNamespaceId(access: GroupAccessV2): string {
    return access.relayNamespaceId ?? access.groupId;
}

export function archiveGroupAccess(previous: GroupAccessV2, next: GroupAccessV2): GroupAccessV2 {
    const { previousEpochs, ...current } = previous;
    const archives = [...(previousEpochs ?? []), current, ...(next.previousEpochs ?? [])];
    const byNamespace = new Map<string, GroupAccessV2>();
    for (const archive of archives) {
        const id = relayNamespaceId(archive);
        const existing = byNamespace.get(id);
        if (existing && !groupAccessMatches(existing, archive)) throw new Error('Conflicting archived group access');
        byNamespace.set(id, archive);
    }
    byNamespace.delete(relayNamespaceId(next));
    return groupAccessV2Schema.parse({ ...next, previousEpochs: [...byNamespace.values()] });
}

/** Durable protocol-v2 operation-set storage. Projection state is always derived, never authoritative. */
export interface OperationStorageV2 {
    putOperation(operation: SignedOperationV2): Promise<void>;
    putOperations(operations: readonly SignedOperationV2[]): Promise<void>;
    getOperation(operationId: string): Promise<SignedOperationV2 | null>;
    getOperations(groupId: string): Promise<SignedOperationV2[]>;
    getGroupIds(): Promise<string[]>;
    deleteGroup(groupId: string): Promise<void>;
    close(): Promise<void>;
}

/** Platform storage for local group encryption material and relay access. */
export interface GroupAccessStorageV2 {
    storeGroupAccess(access: GroupAccessV2): Promise<void>;
    getGroupAccess(groupId: string): Promise<GroupAccessV2 | null>;
    deleteGroupAccess(groupId: string): Promise<void>;
    close(): Promise<void>;
}

function validated(operation: unknown): SignedOperationV2 {
    return signedOperationV2Schema.parse(operation);
}

/** Test and non-persistent host implementation of the v2 storage contract. */
export class InMemoryOperationStorageV2 implements OperationStorageV2 {
    private readonly operations = new Map<string, SignedOperationV2>();

    async putOperation(operation: SignedOperationV2): Promise<void> {
        await this.putOperations([operation]);
    }

    async putOperations(operations: readonly SignedOperationV2[]): Promise<void> {
        const parsed = operations.map(validated);
        for (const operation of parsed) {
            const existing = this.operations.get(operation.operationId);
            if (existing && existing.groupId !== operation.groupId) throw new Error('Operation ID already belongs to another group');
        }
        for (const operation of parsed) this.operations.set(operation.operationId, operation);
    }

    async getOperation(operationId: string): Promise<SignedOperationV2 | null> {
        const operation = this.operations.get(operationId);
        return operation ? validated(operation) : null;
    }

    async getOperations(groupId: string): Promise<SignedOperationV2[]> {
        return [...this.operations.values()]
            .filter((operation) => operation.groupId === groupId)
            .map(validated);
    }

    async getGroupIds(): Promise<string[]> {
        return [...new Set([...this.operations.values()].map(({ groupId }) => groupId))].sort();
    }

    async deleteGroup(groupId: string): Promise<void> {
        for (const [operationId, operation] of this.operations) {
            if (operation.groupId === groupId) this.operations.delete(operationId);
        }
    }

    async close(): Promise<void> {}
}

export class InMemoryGroupAccessStorageV2 implements GroupAccessStorageV2 {
    private readonly groups = new Map<string, GroupAccessV2>();

    async storeGroupAccess(access: GroupAccessV2): Promise<void> {
        const parsed = groupAccessV2Schema.parse(access);
        const existing = this.groups.get(parsed.groupId);
        if (existing && !groupAccessMatches(existing, parsed)) throw new Error('Group access conflicts with retained access');
        this.groups.set(parsed.groupId, existing && (existing.previousEpochs || parsed.previousEpochs) ? archiveGroupAccess(existing, parsed) : parsed);
    }

    async getGroupAccess(groupId: string): Promise<GroupAccessV2 | null> {
        const access = this.groups.get(groupId);
        return access ? groupAccessV2Schema.parse(access) : null;
    }

    async deleteGroupAccess(groupId: string): Promise<void> {
        this.groups.delete(groupId);
    }

    async close(): Promise<void> {}
}
