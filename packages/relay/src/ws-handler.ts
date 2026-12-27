import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { WebSocket } from 'ws';
import { z } from 'zod';
import type { RelayConfig } from './config.js';
import type { RelayDatabase } from './db.js';
import { SourceRateLimiter } from './rate-limiter.js';

const groupPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const operationPattern = /^[0-9a-f]{64}$/;
const capabilityPattern = /^[A-Za-z0-9_-]{43}$/;
const authSchema = z.object({
    groupId: z.string().regex(groupPattern),
    capability: z.string().regex(capabilityPattern),
    admissionProof: z.string().regex(/^[0-9a-f]{1,16}$/).optional(),
});
const publishSchema = authSchema.extend({
    operationId: z.string().regex(operationPattern),
    encryptedOperation: z.string().min(1).regex(/^[A-Za-z0-9+/]+={0,2}$/),
});
const clientMessageSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('PING') }).strict(),
    authSchema.extend({ type: z.literal('SUBSCRIBE') }).strict(),
    authSchema.extend({ type: z.literal('GET_OPERATIONS'), inventory: z.boolean().optional(), ids: z.array(z.string().regex(operationPattern)).max(32).optional(), cursor: z.number().int().nonnegative().safe(), limit: z.number().int().positive().safe().optional() }).strict(),
    publishSchema.extend({ type: z.literal('PUBLISH_OPERATION') }).strict(),
    publishSchema.extend({ type: z.literal('PUBLISH_DISPOSABLE') }).strict(),
    authSchema.extend({ type: z.literal('CONSUME_OPERATIONS') }).strict(),
]);
type AuthFields = z.infer<typeof authSchema>;
type ServerMessage =
    | { type: 'OPERATION'; groupId: string; operationId: string; encryptedOperation: string; cursor?: number }
    | { type: 'DISPOSABLE_STORED'; groupId: string; operationId: string }
    | { type: 'OPERATIONS_RESPONSE'; groupId: string; operations: Array<{ cursor: number; operationId: string; encryptedOperation: string }>; nextCursor: number; hasMore: boolean }
    | { type: 'OPERATIONS_CONSUMED'; groupId: string; operations: Array<{ operationId: string; encryptedOperation: string }> }
    | { type: 'PONG' }
    | { type: 'ERROR'; code: string; message: string; groupId?: string; operationId?: string; retryAfterMs?: number; admissionDifficulty?: number };

export class RoomManager {
    private rooms = new Map<string, Set<WebSocket>>();
    subscribe(groupId: string, ws: WebSocket): void {
        const room = this.rooms.get(groupId) ?? new Set<WebSocket>();
        room.add(ws); this.rooms.set(groupId, room);
    }
    unsubscribeAll(ws: WebSocket): void {
        for (const [id, room] of this.rooms) { room.delete(ws); if (!room.size) this.rooms.delete(id); }
    }
    broadcast(groupId: string, message: ServerMessage, exclude?: WebSocket): void {
        const data = JSON.stringify(message);
        for (const socket of this.rooms.get(groupId) ?? []) {
            if (socket !== exclude && socket.readyState === WebSocket.OPEN) sendData(socket, data);
        }
    }
}

function capabilityHash(value: string): string { return createHash('sha256').update(value).digest('hex'); }
function validAdmissionProof(msg: AuthFields, difficulty: number): boolean {
    if (!msg.admissionProof || !/^[0-9a-f]{1,16}$/.test(msg.admissionProof)) return false;
    const digest = createHash('sha256')
        .update(`fair-money-relay-admission-v1:${msg.groupId}:${msg.capability}:${msg.admissionProof}`)
        .digest();
    let zeroBits = 0;
    for (const byte of digest) {
        if (byte === 0) { zeroBits += 8; continue; }
        zeroBits += Math.clz32(byte) - 24;
        break;
    }
    return zeroBits >= difficulty;
}
function authorized(msg: AuthFields, db: RelayDatabase, mode: 'existing' | 'group' | 'disposable'): boolean {
    if (!groupPattern.test(msg.groupId) || !capabilityPattern.test(msg.capability)) return false;
    const digest = capabilityHash(msg.capability);
    const expected = Buffer.from(digest, 'hex');
    const accepted = mode === 'group' ? db.registerGroup(msg.groupId, digest)
        : mode === 'disposable' ? db.registerGroup(msg.groupId, digest, true)
            : db.authorizeGroup(msg.groupId, digest);
    const actual = Buffer.from(accepted ? digest : '', 'hex');
    return expected.length === actual.length && timingSafeEqual(expected, actual);
}
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
function sendData(ws: WebSocket, data: string): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount + Buffer.byteLength(data) > MAX_RESPONSE_BYTES) {
        ws.terminate();
        return;
    }
    ws.send(data);
}
function send(ws: WebSocket, message: ServerMessage): void { sendData(ws, JSON.stringify(message)); }
function error(ws: WebSocket, code: string, message: string): void { send(ws, { type: 'ERROR', code, message }); }

export function createWsHandler(db: RelayDatabase, config: RelayConfig, rooms: RoomManager) {
    const minute = 60_000;
    const namespaceLimiter = new SourceRateLimiter(config.maxNamespaceCreationsPerIpPerMinute, minute, config.maxRateLimitSources);
    const publishLimiter = new SourceRateLimiter(config.maxPublishesPerIpPerMinute, minute, config.maxRateLimitSources);
    const uploadLimiter = new SourceRateLimiter(config.maxUploadBytesPerIpPerMinute, minute, config.maxRateLimitSources);
    const dailyUploadLimiter = new SourceRateLimiter(config.maxUploadBytesPerIpPerDay, 24 * 60 * minute, config.maxRateLimitSources);
    const dailyNamespaceLimiter = new SourceRateLimiter(config.maxNamespaceCreationsPerIpPerDay, 24 * 60 * minute, config.maxRateLimitSources);
    const readLimiter = new SourceRateLimiter(config.maxReadsPerIpPerMinute, minute, config.maxRateLimitSources);
    const messageLimiter = new SourceRateLimiter(config.maxPublishesPerIpPerMinute + config.maxReadsPerIpPerMinute + 100, minute, config.maxRateLimitSources);
    return function handleConnection(ws: WebSocket, _req: IncomingMessage, sourceIp = 'unknown'): void {
        let idle = setTimeout(() => ws.terminate(), Math.min(config.wsIdleTimeoutMs, 10_000));
        const reset = () => { clearTimeout(idle); idle = setTimeout(() => ws.terminate(), config.wsIdleTimeoutMs); };
        ws.on('message', (raw, binary) => {
            if (!messageLimiter.consume(sourceIp)) { ws.close(1008, 'Message rate exceeded'); return; }
            if (binary) { ws.close(1003, 'Text messages required'); return; }
            try {
                const parsed = clientMessageSchema.safeParse(JSON.parse(raw.toString()));
                if (!parsed.success) { error(ws, 'INVALID_PARAMS', 'Invalid message'); return; }
                const msg = parsed.data;
                if ('encryptedOperation' in msg && Buffer.from(msg.encryptedOperation, 'base64').toString('base64') !== msg.encryptedOperation) {
                    error(ws, 'INVALID_PARAMS', 'Invalid base64 encoding');
                    return;
                }
                if (msg.type === 'PING') { send(ws, { type: 'PONG' }); return; }
                if ((msg.type === 'GET_OPERATIONS' || msg.type === 'CONSUME_OPERATIONS') && !readLimiter.consume(sourceIp)) {
                    send(ws, { type: 'ERROR', code: 'RATE_LIMITED', message: 'Read rate exceeded', groupId: msg.groupId,
                        retryAfterMs: readLimiter.retryAfterMs(sourceIp) });
                    return;
                }
                // The first holder of an unguessable group capability establishes the
                // opaque relay namespace. Requiring a publish first deadlocks new groups:
                // clients fetch before advertising their local operation set.
                if (!('groupId' in msg)) { error(ws, 'UNAUTHORIZED', 'Invalid group capability'); return; }
                if (groupPattern.test(msg.groupId) && db.isNamespaceBlocked(msg.groupId)) {
                    error(ws, 'NAMESPACE_BLOCKED', 'Namespace was removed by the relay operator'); return;
                }
                const reject = (code: string, message: string) => send(ws, { type: 'ERROR', groupId: msg.groupId, code, message });
                db.expireDisposable(msg.groupId);
                const isNewNamespace = groupPattern.test(msg.groupId) && capabilityPattern.test(msg.capability)
                    && !db.hasGroup(msg.groupId);
                if (isNewNamespace && msg.type === 'CONSUME_OPERATIONS') {
                    reject('UNAUTHORIZED', 'Invalid group capability');
                    return;
                }
                if (isNewNamespace) {
                    if (config.admissionDifficultyBits > 0 && !validAdmissionProof(msg, config.admissionDifficultyBits)) {
                        send(ws, {
                            type: 'ERROR', code: 'ADMISSION_REQUIRED', message: 'Namespace admission proof required',
                            groupId: msg.groupId, admissionDifficulty: config.admissionDifficultyBits,
                        });
                        return;
                    }
                    if (!namespaceLimiter.consume(sourceIp) || !dailyNamespaceLimiter.consume(sourceIp)) {
                        reject('RATE_LIMITED', 'Namespace creation rate exceeded'); return;
                    }
                    if (db.getNamespaceCount() >= config.maxNamespaces) {
                        reject('RELAY_FULL', 'Relay namespace limit reached'); return;
                    }
                }
                const mode = msg.type === 'PUBLISH_DISPOSABLE' ? 'disposable' : msg.type === 'CONSUME_OPERATIONS' ? 'existing' : 'group';
                if (!authorized(msg, db, mode)) {
                    reject('UNAUTHORIZED', 'Invalid group capability');
                    return;
                }
                const disposable = db.authorizeDisposableGroup(msg.groupId, capabilityHash(msg.capability));
                if (disposable !== (mode !== 'group')) {
                    reject('UNAUTHORIZED', 'Invalid namespace type');
                    return;
                }
                reset();
                if (msg.type === 'CONSUME_OPERATIONS') {
                    if (db.getGroupStoredBytes(msg.groupId) > config.maxOperationSizeBytes || db.getOperationCount(msg.groupId) > 1) {
                        reject('OPERATION_SIZE', 'Disposable namespace exceeds limit'); return;
                    }
                    const operations = db.consumeGroup(msg.groupId);
                    send(ws, { type: 'OPERATIONS_CONSUMED', groupId: msg.groupId, operations: operations.map((operation) => ({ operationId: operation.operationId, encryptedOperation: operation.encryptedData.toString('base64') })) });
                    return;
                }
                if (msg.type === 'SUBSCRIBE') { rooms.subscribe(msg.groupId, ws); return; }
                if (msg.type === 'PUBLISH_OPERATION' || msg.type === 'PUBLISH_DISPOSABLE') {
                    const bytes = Buffer.from(msg.encryptedOperation, 'base64');
                    const existing = db.hasOperation(msg.groupId, msg.operationId);
                    if (disposable && db.getOperationCount(msg.groupId) > 0 && !existing) {
                        reject('GROUP_FULL', 'Disposable namespace contains a record'); return;
                    }
                    if (!bytes.length || bytes.length > config.maxOperationSizeBytes) { reject('OPERATION_SIZE', 'Invalid operation size'); return; }
                    const publishAllowed = publishLimiter.consume(sourceIp);
                    const uploadAllowed = publishAllowed && uploadLimiter.consume(sourceIp, bytes.length);
                    if (!publishAllowed || !uploadAllowed) {
                        send(ws, { type: 'ERROR', code: 'RATE_LIMITED', message: 'Publish rate exceeded', groupId: msg.groupId,
                            operationId: msg.operationId, retryAfterMs: (publishAllowed ? uploadLimiter : publishLimiter).retryAfterMs(sourceIp) });
                        return;
                    }
                    if (!existing && !dailyUploadLimiter.consume(sourceIp, bytes.length)) {
                        reject('DAILY_UPLOAD_LIMIT', 'Daily upload limit exceeded'); return;
                    }
                    if (db.getOperationCount(msg.groupId) >= config.maxOperationsPerGroup
                        && !existing) {
                        reject('GROUP_FULL', 'Group is full'); return;
                    }
                    if (!existing
                        && db.getGroupStoredBytes(msg.groupId) + bytes.length > config.maxGroupStorageBytes) {
                        reject('GROUP_STORAGE_FULL', 'Group storage limit reached'); return;
                    }
                    if (!existing
                        && db.getTotalStoredBytes() + bytes.length > config.maxTotalStorageBytes) {
                        reject('RELAY_STORAGE_FULL', 'Relay storage limit reached'); return;
                    }
                    if (msg.type === 'PUBLISH_DISPOSABLE') {
                        db.storeOperation(msg.groupId, msg.operationId, bytes);
                        send(ws, { type: 'DISPOSABLE_STORED', groupId: msg.groupId, operationId: msg.operationId });
                        return;
                    }
                    if (db.storeOperation(msg.groupId, msg.operationId, bytes)) {
                        rooms.subscribe(msg.groupId, ws);
                        rooms.broadcast(msg.groupId, { type: 'OPERATION', groupId: msg.groupId, operationId: msg.operationId, encryptedOperation: msg.encryptedOperation }, ws);
                    }
                    return;
                }
                if (msg.type === 'GET_OPERATIONS') {
                    const cursor = msg.cursor;
                    const limit = Math.min(msg.limit ?? config.pageSize, config.pageSize,
                        Math.max(1, Math.floor(MAX_RESPONSE_BYTES / (Math.ceil(config.maxOperationSizeBytes / 3) * 4 + 256)) - 1));
                    if (msg.inventory) {
                        const inventoryLimit = Math.min(msg.limit ?? config.pageSize, 500);
                        const rows = msg.ids
                            ? db.getOperationsByIds(msg.groupId, msg.ids, cursor, inventoryLimit + 1).map(({ cursor, operationId }) => ({ cursor, operationId }))
                            : db.getOperationIdsAfter(msg.groupId, cursor, inventoryLimit + 1);
                        const page = rows.slice(0, inventoryLimit);
                        send(ws, { type: 'OPERATIONS_RESPONSE', groupId: msg.groupId,
                            operations: page.map(row => ({ ...row, encryptedOperation: '' })),
                            nextCursor: page.at(-1)?.cursor ?? cursor, hasMore: rows.length > inventoryLimit });
                        return;
                    }
                    const rows = msg.ids
                        ? db.getOperationsByIds(msg.groupId, msg.ids, cursor, limit + 1)
                        : db.getOperationsAfter(msg.groupId, cursor, limit + 1);
                    const page = rows.slice(0, limit);
                    send(ws, { type: 'OPERATIONS_RESPONSE', groupId: msg.groupId, operations: page.map((row) => ({ cursor: row.cursor, operationId: row.operationId, encryptedOperation: row.encryptedData.toString('base64') })), nextCursor: page.at(-1)?.cursor ?? cursor, hasMore: rows.length > limit });
                    rooms.subscribe(msg.groupId, ws); return;
                }
            } catch {
                error(ws, 'INVALID_REQUEST', 'Unable to process message');
            }
        });
        const cleanup = () => { clearTimeout(idle); rooms.unsubscribeAll(ws); };
        ws.on('close', cleanup); ws.on('error', cleanup);
    };
}
