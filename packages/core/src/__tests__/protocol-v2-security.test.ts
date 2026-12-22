import { describe, expect, it } from 'vitest';
import { generateKeyPair } from '../crypto.js';
import {
    appendCommandV2, createExpenseCommandV2, createSettlementCommandV2, deriveGroupStateV2, GroupServiceV2,
    InMemoryOperationStorageV2, parseInviteV2, signOperationV2,
} from '../protocol-v2/index.js';

async function group() {
    const service = new GroupServiceV2(new InMemoryOperationStorageV2());
    const creator = generateKeyPair('ed25519');
    const creatorDevice = generateKeyPair('ed25519');
    const guest = generateKeyPair('ed25519');
    const guestDevice = generateKeyPair('ed25519');
    const state = await service.createGroup({ creator, creatorDisplayName: 'Alice', groupName: 'Trip' });
    const { groupId, creatorParticipantId } = state;
    const participantId = crypto.randomUUID();
    await service.authorizeDevice(groupId, creator, creatorDevice, 'Phone');
    await service.createParticipantSlot(groupId, creator, 'Bob', participantId);
    const issued = await service.issueInviteForGroup(groupId, {
        actor: creator, participantId, joinBaseUrl: 'https://join.example', relayUrl: 'wss://relay.example/ws',
        relayGroupCapability: 'A'.repeat(43), groupSecret: 'A'.repeat(43),
    });
    const history = () => service.getOperations(groupId);
    const approve = async () => {
        const claim = await service.claimInvite(guest, issued.invite.url);
        const confirm = appendCommandV2({ history: await history(), actor: creator,
            payload: { type: 'ParticipantSlotClaimConfirmed', claimOperationId: claim.operationId } });
        await service.acceptOperations(groupId, [confirm]);
        await service.authorizeDevice(groupId, guest, guestDevice, 'Phone');
        return claim;
    };
    return { service, creator, creatorDevice, guest, guestDevice, groupId, creatorParticipantId, participantId, issued, history, approve };
}

describe('security hardening', () => {
    it('requires creator approval and does not expose a targeted invitation seed', async () => {
        const { service, creator, guest, guestDevice, groupId, participantId, issued, history } = await group();
        const attacker = generateKeyPair('ed25519');
        const before = await history();
        const claim = await service.claimInvite(guest, issued.invite.url);
        expect(parseInviteV2(issued.invite.url).confirmationRequired).toBe(true);
        expect(issued.invite.token.startsWith('3.')).toBe(true);
        expect(claim.payload).not.toHaveProperty('claimSecret');
        expect(JSON.stringify(await history())).not.toContain(issued.claimSecret);
        expect((await service.getGroupState(groupId))?.participants[participantId].status).toBe('unclaimed');
        await expect(service.authorizeDevice(groupId, guest, guestDevice, 'Phone')).rejects.toThrow('active participant slot');
        const fork = new GroupServiceV2(new InMemoryOperationStorageV2());
        await fork.acceptOperations(groupId, before);
        const competing = await fork.claimInvite(attacker, issued.invite.url);
        const approval = appendCommandV2({ history: await history(), actor: creator,
            payload: { type: 'ParticipantSlotClaimConfirmed', claimOperationId: claim.operationId } });
        await service.acceptOperations(groupId, [approval, competing]);
        expect((await service.getGroupState(groupId))?.participants[participantId].claimedRootPublicKey).toBe(guest.publicKey);
        expect((await service.getGroupState(groupId))?.pendingClaims).toEqual([]);
    });

    it('requires device possession and suppresses operations outside a signed removal frontier', async () => {
        const { service, creator, guest, guestDevice, groupId, creatorParticipantId, participantId, history, approve } = await group();
        await approve();
        const before = await history();
        expect(() => appendCommandV2({ history: before, actor: guest, payload: { type: 'DeviceAuthorized',
            ownerRootPublicKey: guest.publicKey, devicePublicKey: generateKeyPair('ed25519').publicKey, deviceName: 'stolen' } })).toThrow('proof');
        const expense = { amountMinorUnits: 1000, currency: 'EUR', description: 'Late entry',
            paidBy: participantId, splits: { [creatorParticipantId]: 1000 } };
        const stale = createExpenseCommandV2({ history: before, actor: guestDevice, createdAt: 1 }, expense);
        await service.disableParticipantSlot(groupId, creator, participantId);
        await service.acceptOperations(groupId, [stale]);
        expect(Object.values((await service.getGroupState(groupId))!.expenses)).toHaveLength(0);
        expect((await history()).some(operation => operation.operationId === stale.operationId)).toBe(true);
    });

    it('merges more than 32 concurrent heads and preserves duplicate expense IDs independently', async () => {
        const { service, creator, creatorDevice, groupId, creatorParticipantId, history } = await group();
        const before = await history();
        const expense = { amountMinorUnits: 100, currency: 'EUR', description: 'Expense',
            paidBy: creatorParticipantId, splits: { [creatorParticipantId]: 100 } };
        const duplicateId = crypto.randomUUID();
        const branches = Array.from({ length: 33 }, (_, index) => createExpenseCommandV2(
            { history: before, actor: creatorDevice }, { ...expense, description: String(index) }, duplicateId));
        await service.acceptOperations(groupId, branches);
        expect(Object.keys((await service.getGroupState(groupId))!.expenses)).toHaveLength(33);
        const corrected = await service.correctExpense(groupId, creatorDevice, branches[0]!.operationId,
            { ...expense, description: 'Corrected' }, 'Exact operation');
        expect(corrected.parents.length).toBeLessThanOrEqual(32);
        expect((await history()).some(operation => operation.payload.type === 'HistoryMerged')).toBe(true);
        expect(Object.values((await service.getGroupState(groupId))!.expenses).filter(entry => entry.status === 'effective' && entry.expense.description === 'Corrected')).toHaveLength(1);
        await service.renameParticipantSlot(groupId, creator, creatorParticipantId, 'Alice');
    });

    it('rejects fabricated overpayments and allows the recipient to dispute a recorded payment', async () => {
        const { service, creatorDevice, guestDevice, groupId, creatorParticipantId, participantId, history, approve } = await group();
        await approve();
        await service.createExpense(groupId, creatorDevice, {
            amountMinorUnits: 1000, currency: 'EUR', description: 'Lunch',
            paidBy: creatorParticipantId, splits: { [participantId]: 1000 },
        });
        const before = await history();
        expect(() => createSettlementCommandV2({ history: before, actor: guestDevice }, participantId, creatorParticipantId, 100000, 'EUR')).toThrow('exceeds');
        const payment = await service.createSettlement(groupId, guestDevice, participantId, creatorParticipantId, 1000, 'EUR');
        const dispute = appendCommandV2({ history: await history(), actor: creatorDevice,
            payload: { type: 'SettlementDisputed', paymentOperationId: payment.operationId } });
        await service.acceptOperations(groupId, [dispute]);
        expect((await service.getGroupState(groupId))?.balances.EUR).toEqual({ [creatorParticipantId]: 1000, [participantId]: -1000 });
        const forged = signOperationV2({
            protocolVersion: 2, groupId, parents: [payment.operationId], lamportClock: payment.lamportClock + 1,
            createdAt: 1, actorPublicKey: guestDevice.publicKey, payload: { type: 'SettlementDisputed', paymentOperationId: payment.operationId },
        }, guestDevice.secretKey);
        await expect(service.acceptOperations(groupId, [forged])).rejects.toThrow('recipient');
    });

    it('counts only one of five concurrent payments against the same debt and restores debt on dispute', async () => {
        const { service, creatorDevice, guestDevice, groupId, creatorParticipantId, participantId, history, approve } = await group();
        await approve();
        await service.createExpense(groupId, creatorDevice, {
            description: 'Shared bill', amountMinorUnits: 1000, currency: 'EUR', paidBy: creatorParticipantId, splits: { [participantId]: 1000 },
        });
        const base = await history();
        const payments = Array.from({ length: 5 }, () => createSettlementCommandV2({ history: base, actor: guestDevice, createdAt: 1 }, participantId, creatorParticipantId, 1000, 'EUR'));
        const merged = await service.acceptOperations(groupId, payments);
        expect(merged.balances.EUR).toEqual({ [creatorParticipantId]: 0, [participantId]: 0 });
        expect(merged).toEqual(deriveGroupStateV2([...base, ...[...payments].reverse()]));
        const effective = Object.values(merged.settlements).filter(payment => !payment.exceedsBalance);
        expect(effective).toHaveLength(1);
        const dispute = appendCommandV2({ history: await history(), actor: creatorDevice,
            payload: { type: 'SettlementDisputed', paymentOperationId: effective[0]!.operationId } });
        const disputed = await service.acceptOperations(groupId, [dispute]);
        expect(disputed.balances.EUR).toEqual({ [creatorParticipantId]: 1000, [participantId]: -1000 });
        expect(Object.values(disputed.settlements).filter(payment => payment.exceedsBalance)).toHaveLength(4);
    });
});
