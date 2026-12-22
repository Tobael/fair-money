/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import {
    type AppendCommandV2,
    createRootIdentity,
    claimCapabilityEndedV2,
    createDeviceIdentity,
    deviceKeyAgreementPublicKey,
    parseInviteV2,
    groupAccessFromInviteV2,
    type GroupId,
    type SigningKeyPair,
    type DeviceIdentity,
    GroupServiceV2,
    InMemoryOperationStorageV2,
    groupAccessMatches,
    createGroupAccessV2,
    IdentitySyncService,
    projectIdentityDirectory,
    synchronizeGroupV2,
    type GroupStateV2,
    type GroupAccessV2,
    type ExpenseDataV2,
} from '@fair-money/core';
import { IndexedDbOperationStorageV2 } from '../storage/IndexedDbOperationStorageV2';
import { personalBalances } from '../utils/dashboard';
import { BrowserDeviceInfo } from '../platform/BrowserDeviceInfo';
import { BrowserRelaySettings } from '../platform/BrowserRelaySettings';
import { BrowserSyncLifecycle } from '../platform/BrowserSyncLifecycle';
import { exportIdentitySnapshot, importIdentitySnapshot } from '../utils/identity-transfer';
import type { InvitePreview } from '../utils/invite-claim';
import { requestPersistentStorage, type PersistenceStatus } from '../platform/BrowserPersistentStorage';

// ─── Types ───

interface IdentityState {
    displayName: string;
    rootKeyPair: SigningKeyPair;
    device: DeviceIdentity;
    directoryAccess: GroupAccessV2;
}

interface GroupSummary {
    groupId: GroupId;
    name: string;
    memberCount: number;
    balances: Record<string, number>;
    archived: boolean;
    waitingForHistory?: boolean;
}

type SyncStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export type InviteLink = { url: string; capabilityId: string };
type InviteTarget = { scope: 'targeted'; participantId: string } | { scope: 'any-unclaimed-slot-reusable' };

type ReviewedChange = Extract<AppendCommandV2['payload'], {
    type: 'ParticipantSlotRestored' | 'SettlementVoided' | 'SettlementDisputed' | 'ParticipantSlotClaimConfirmed' | 'ParticipantSlotCreated' | 'ExpenseCreated';
}>;

interface AppContextValue {
    applyChanges: (state: GroupStateV2, changes: ReviewedChange[]) => Promise<void>;
    // Identity
    identity: IdentityState | null;
    createIdentity: (displayName: string) => Promise<void>;
    updateIdentity: (updated: IdentityState) => Promise<void>;
    isOnboarded: boolean;
    identityReady: boolean;
    currentDeviceRevoked: boolean;

    // Groups
    groups: GroupSummary[];
    setArchived: (groupId: GroupId, archived: boolean) => Promise<void>;
    refreshGroups: () => Promise<void>;

    // Group detail helpers
    getGroupStateV2: (groupId: GroupId) => Promise<GroupStateV2 | null>;
    createParticipantSlotV2: (groupId: GroupId, displayName: string) => Promise<void>;
    issueInviteV2: (groupId: GroupId, target: InviteTarget) => Promise<InviteLink>;
    revokeOpenInvitesV2: (groupId: GroupId) => Promise<void>;
    prepareInviteV2: (inviteLink: string) => Promise<InvitePreview>;
    claimInviteV2: (inviteLink: string, participantId?: string) => Promise<GroupId>;
    createExpenseV2: (groupId: GroupId, expense: ExpenseDataV2) => Promise<void>;
    correctExpenseV2: (groupId: GroupId, expenseId: string, expense: ExpenseDataV2, reason: string) => Promise<void>;
    voidExpenseV2: (groupId: GroupId, expenseId: string, reason?: string) => Promise<void>;
    createSettlementV2: (groupId: GroupId, from: string, to: string, amountMinorUnits: number, currency: string) => Promise<void>;
    renameParticipantV2: (groupId: GroupId, participantId: string, displayName: string) => Promise<void>;
    disableParticipantV2: (groupId: GroupId, participantId: string) => Promise<void>;
    resetParticipantV2: (groupId: GroupId, participantId: string) => Promise<void>;
    getAuthorizedDevicesV2: () => Promise<Map<string, { name: string; groups: GroupId[] }>>;
    revokeDeviceV2: (devicePublicKey: string) => Promise<void>;
    upgradeDeviceSigningKey: () => Promise<void>;

    // Sync
    syncStatus: SyncStatus;
    groupsWaitingForHistory: ReadonlySet<GroupId>;

    deleteGroup: (groupId: GroupId) => Promise<void>;
    importIdentityFromJson: (jsonPayload: string) => Promise<void>;
    exportIdentityBackup: () => Promise<string>;
    createGroup: (name: string) => Promise<GroupId>;
    lastUpdate: number;
    persistenceWarning: string | null;
    persistenceStatus: PersistenceStatus;
    protectStorage: () => Promise<void>;
    preferredRelayUrl: string;
    setPreferredRelayUrl: (url: string) => boolean;
    deleteIdentity: () => Promise<void>;
}

export type { IdentityState };

const AppContext = createContext<AppContextValue | null>(null);

// ─── Provider ───

export function AppProvider({ children }: { children: ReactNode }) {
    const relaySettings = useMemo(() => new BrowserRelaySettings(import.meta.env.VITE_RELAY_URL as string | undefined), []);
    const [identity, setIdentity] = useState<IdentityState | null>(null);
    const [identityReady, setIdentityReady] = useState(false);
    const [currentDeviceRevoked, setCurrentDeviceRevoked] = useState(false);
    const [persistenceWarning, setPersistenceWarning] = useState<string | null>(null);
    const [persistenceStatus, setPersistenceStatus] = useState<PersistenceStatus>('checking');
    const protectStorage = useCallback(async () => {
        setPersistenceStatus(await requestPersistentStorage());
    }, []);
    useEffect(() => { void requestPersistentStorage().then(setPersistenceStatus); }, []);
    const refreshSequence = useRef(0);
    const [groups, setGroups] = useState<GroupSummary[]>([]);
    const [lastUpdate, setLastUpdate] = useState(0);
    const [syncStatus, setSyncStatus] = useState<SyncStatus>('disconnected');
    const [groupsWaitingForHistory, setGroupsWaitingForHistory] = useState<Set<GroupId>>(() => new Set());
    const [storageReady, setStorageReady] = useState(false);
    const [preferredRelayUrl, setPreferredRelayUrlState] = useState(() => relaySettings.preferredRelayUrl());

    const operationStorageV2 = useMemo(() => new IndexedDbOperationStorageV2(), []);
    const groupServiceV2 = useMemo(() => new GroupServiceV2(operationStorageV2), [operationStorageV2]);
    const deviceInfo = useMemo(() => new BrowserDeviceInfo(), []);
    const syncLifecycle = useMemo(() => new BrowserSyncLifecycle(), []);

    const activeSyncs = useRef(new Set<Promise<unknown>>());
    const syncAgain = useRef(false);
    const fullSync = useRef<Promise<void> | null>(null);
    const identitySyncService = useMemo(() => identity ? new IdentitySyncService(operationStorageV2, identity) : null, [identity, operationStorageV2]);
    const transferInProgress = useRef(false);

    const performGroupSyncV2 = useCallback(async (access: GroupAccessV2) => {
        setSyncStatus('connecting');
        try {
            const result = await synchronizeGroupV2(groupServiceV2, access);
            setGroupsWaitingForHistory((current) => {
                const next = new Set(current);
                if (result.waitingForHistory) next.add(access.groupId as GroupId);
                else next.delete(access.groupId as GroupId);
                return next;
            });
            setSyncStatus('connected');
            return result;
        } catch (error) {
            setSyncStatus('disconnected');
            throw error;
        }
    }, [groupServiceV2]);

    const syncGroupV2 = useCallback(async (access: GroupAccessV2) => {
        if (transferInProgress.current) throw new Error('Identity import is in progress');
        const pending = performGroupSyncV2(access);
        activeSyncs.current.add(pending);
        try {
            return await pending;
        } finally {
            activeSyncs.current.delete(pending);
        }
    }, [performGroupSyncV2]);

    // Load persisted group entries on mount
    useEffect(() => {
        const initializeStorage = async () => {
            const stored = await operationStorageV2.loadIdentityWithKeyAgreement();
            if (stored) {
                const { root, device } = stored;
                setIdentity({ displayName: root.displayName, rootKeyPair: root.rootKeyPair, directoryAccess: root.directoryAccess, device });
            } else {
                await operationStorageV2.checkWritable();
            }
            setStorageReady(true);
            setIdentityReady(true);
        };

        initializeStorage()
            .catch(() => {
                setPersistenceWarning('Identity or ledger storage could not be opened.');
                setIdentityReady(true);
            });
    }, [operationStorageV2]);

    const persistIdentity = useCallback(async (nextIdentity: IdentityState) => {
        await operationStorageV2.saveIdentity({ root: {
            rootKeyPair: nextIdentity.rootKeyPair,
            displayName: nextIdentity.displayName,
            createdAt: Date.now(),
            directoryAccess: nextIdentity.directoryAccess,
        }, device: nextIdentity.device });
        setIdentity(nextIdentity);
    }, [operationStorageV2]);

    const setPreferredRelayUrl = useCallback((value: string) => {
        const { url, persisted } = relaySettings.savePreferredRelayUrl(value);
        setPreferredRelayUrlState(url);
        return persisted;
    }, [relaySettings]);

    const refreshGroups = useCallback(async (currentIdentity = identity) => {
        if (!currentIdentity) return;
        const sequence = ++refreshSequence.current;
        const summaries: GroupSummary[] = [];
        const archives = await operationStorageV2.archivedGroupIds();
        const service = new IdentitySyncService(operationStorageV2, currentIdentity);
        const directory = projectIdentityDirectory(await service.records());
        let revoked = await service.isRevoked();
        for (const groupId of await groupServiceV2.getGroupIds()) {
            const state = await groupServiceV2.getGroupState(groupId);
            if (!state) {
                const shared = directory.groups.get(groupId);
                if (shared) summaries.push({ groupId: groupId as GroupId, name: shared.groupName, memberCount: 0, balances: {}, archived: archives.has(groupId), waitingForHistory: true });
                continue;
            }
            const participant = Object.values(state.participants).find(
                ({ claimedRootPublicKey, status }) => status === 'claimed' && claimedRootPublicKey === currentIdentity.rootKeyPair.publicKey,
            );
            if (!participant) continue;
            const device = state.devices[currentIdentity.device.deviceKeyPair.publicKey];
            revoked ||= device?.ownerRootPublicKey === currentIdentity.rootKeyPair.publicKey && device.status === 'revoked';
            summaries.push({
                groupId: groupId as GroupId,
                name: state.groupName,
                memberCount: Object.values(state.participants).filter(({ status }) => status !== 'disabled').length,
                balances: personalBalances(state.balances, participant.participantId),
                archived: archives.has(groupId),
            });
        }
        // A sync started before a local payment or archive change may finish last.
        if (sequence !== refreshSequence.current) return;
        setCurrentDeviceRevoked(revoked);
        setGroups(summaries);
        setLastUpdate(previous => previous + 1);
    }, [groupServiceV2, identity, operationStorageV2]);

    const synchronizeIdentityV2 = useCallback(async () => {
        if (!identitySyncService || transferInProgress.current) return;
        if (fullSync.current) {
            syncAgain.current = true;
            return fullSync.current;
        }
        const pending = (async () => {
            do {
                syncAgain.current = false;
                setSyncStatus('connecting');
                try {
                    const result = await identitySyncService.synchronize();
                    if (transferInProgress.current) return;
                    setGroupsWaitingForHistory(new Set([...result.waitingForHistory] as GroupId[]));
                    setSyncStatus(result.errors.size ? 'disconnected' : 'connected');
                    await refreshGroups();
                } catch {
                    setSyncStatus('disconnected');
                }
            } while (syncAgain.current && !transferInProgress.current);
        })();
        fullSync.current = pending;
        activeSyncs.current.add(pending);
        try { await pending; }
        finally {
            activeSyncs.current.delete(pending);
            fullSync.current = null;
        }
    }, [identitySyncService, refreshGroups]);

    const createGroup = useCallback(async (name: string) => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');

        try {
            const state = await groupServiceV2.createGroup({
                groupName: name,
                creatorDisplayName: identity.displayName,
                creator: identity.rootKeyPair,
                rotationCoordinatorDevicePublicKey: identity.device.deviceKeyPair.publicKey,
            });
            const groupId = state.groupId as GroupId;
            await groupServiceV2.authorizeDevice(
                groupId,
                identity.rootKeyPair,
                identity.device.deviceKeyPair,
                identity.device.deviceName,
                deviceKeyAgreementPublicKey(identity.device),
            );
            const access = createGroupAccessV2(groupId, preferredRelayUrl);
            await operationStorageV2.storeGroupAccess(access);
            await identitySyncService?.shareGroup(groupId);
            void synchronizeIdentityV2();

            await refreshGroups();

            return groupId;
        } catch (e) {
            console.error('Failed to create group', e);
            throw e;
        }
    }, [identity, preferredRelayUrl, refreshGroups, groupServiceV2, operationStorageV2, identitySyncService, synchronizeIdentityV2]);



    const setArchived = useCallback(async (groupId: GroupId, archived: boolean) => {
        await operationStorageV2.setArchived(groupId, archived);
        await refreshGroups();
    }, [operationStorageV2, refreshGroups]);

    const deleteGroup = useCallback(async (groupId: GroupId) => {
        transferInProgress.current = true;
        try {
            await Promise.allSettled([...activeSyncs.current]);
            await groupServiceV2.deleteGroup(groupId);
            await refreshGroups();
            setGroupsWaitingForHistory((current) => {
                const next = new Set(current);
                next.delete(groupId);
                return next;
            });
        } finally { transferInProgress.current = false; }
    }, [refreshGroups, groupServiceV2]);

    const createIdentity = useCallback(async (displayName: string) => {
        const root = createRootIdentity(displayName);
        const device = createDeviceIdentity(root.rootKeyPair, deviceInfo.deviceName(displayName));
        const newIdentity = {
            displayName,
            rootKeyPair: root.rootKeyPair,
            device,
            directoryAccess: createGroupAccessV2(crypto.randomUUID(), preferredRelayUrl),
        };
        await new IdentitySyncService(operationStorageV2, newIdentity).registerDevice();
        await persistIdentity(newIdentity);
    }, [deviceInfo, persistIdentity, preferredRelayUrl, operationStorageV2]);

    const importIdentityFromJson = useCallback(async (jsonPayload: string) => {
        void protectStorage();
        transferInProgress.current = true;
        let newIdentity: IdentityState;
        try {
            // Finish old-identity requests before atomically replacing local state.
            await Promise.allSettled([...activeSyncs.current]);
            newIdentity = await importIdentitySnapshot(
                jsonPayload, deviceInfo.deviceName('Fair Money'), operationStorageV2,
            );
            setGroupsWaitingForHistory(new Set());
            await refreshGroups(newIdentity);
        } finally {
            transferInProgress.current = false;
        }
        // Activate the new session only after lifting the import gate, so its initial sync runs.
        setIdentity(newIdentity);
    }, [deviceInfo, operationStorageV2, refreshGroups, protectStorage]);

    const upgradeDeviceSigningKey = useCallback(async () => {
        if (!identity || !identitySyncService) throw new Error('Identity not ready');
        if (transferInProgress.current) throw new Error('Identity operation in progress');
        transferInProgress.current = true;
        let updated: IdentityState;
        try {
            await Promise.allSettled([...activeSyncs.current]);
            const upgrade = await identitySyncService.prepareDeviceSigningUpgrade();
            const stored = await operationStorageV2.commitDeviceSigningUpgrade(upgrade);
            updated = { displayName: stored.root.displayName, rootKeyPair: stored.root.rootKeyPair,
                directoryAccess: stored.root.directoryAccess, device: stored.device };
        } finally {
            transferInProgress.current = false;
        }
        setIdentity(updated);
        setCurrentDeviceRevoked(false);
    }, [identity, identitySyncService, operationStorageV2]);

    const exportIdentityBackup = useCallback(async () => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');
        return exportIdentitySnapshot(identity, operationStorageV2);
    }, [identity, operationStorageV2, identitySyncService]);

    const updateIdentity = useCallback(async (updated: IdentityState) => {
        await persistIdentity(updated);
    }, [persistIdentity]);

    const deleteIdentity = useCallback(async () => {
        transferInProgress.current = true;
        try {
            await Promise.allSettled([...activeSyncs.current]);
            await operationStorageV2.replaceGroups([], [], null);
            refreshSequence.current++;
            setIdentity(null);
            setGroups([]);
            setCurrentDeviceRevoked(false);
            setGroupsWaitingForHistory(new Set());
            setSyncStatus('disconnected');
        } finally { transferInProgress.current = false; }
    }, [operationStorageV2]);

    const getGroupStateV2 = useCallback(async (groupId: GroupId) => {
        return groupServiceV2.getGroupState(groupId);
    }, [groupServiceV2]);

    const createParticipantSlotV2 = useCallback(async (groupId: GroupId, displayName: string) => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');
        const normalizedName = displayName.trim();
        if (!normalizedName) throw new Error('Participant name is required');
        await groupServiceV2.createParticipantSlot(groupId, identity.device.deviceKeyPair, normalizedName);
        await refreshGroups();
        void synchronizeIdentityV2();
    }, [groupServiceV2, identity, refreshGroups, identitySyncService, synchronizeIdentityV2]);

    const issueInviteV2 = useCallback(async (groupId: GroupId, target: InviteTarget) => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');
        const [state, access] = await Promise.all([
            groupServiceV2.getGroupState(groupId),
            operationStorageV2.getGroupAccess(groupId),
        ]);
        if (!state || !access) throw new Error('Local group access is unavailable');
        try {
            if (target.scope === 'targeted') {
                if (state.participants[target.participantId]?.status !== 'unclaimed') {
                    throw new Error('Only unclaimed participant slots can receive invites');
                }
                for (const capability of Object.values(state.capabilities)) {
                    if (capability.participantId === target.participantId && capability.status === 'active') {
                        await groupServiceV2.revokeInvite(groupId, identity.device.deviceKeyPair, capability.capabilityId);
                    }
                }
            } else if (!Object.values(state.participants).some(({ status }) => status === 'unclaimed')) {
                throw new Error('An open invite requires an unclaimed participant slot');
            }

            const { invite, operation } = await groupServiceV2.issueInviteForGroup(groupId, {
                ...target,
                actor: identity.device.deviceKeyPair,
                joinBaseUrl: relaySettings.joinBaseUrl(),
                relayUrl: access.relayUrl,
                relayGroupCapability: access.relayGroupCapability,
                groupSecret: access.groupSecret,
                relayCipherVersion: access.relayCipherVersion,
                relayNamespaceId: access.relayNamespaceId,
                keyEpoch: access.keyEpoch,
                rotationOperationId: access.rotationOperationId,
            });
            if (operation.payload.type !== 'ClaimCapabilityIssued') throw new Error('Unexpected invite operation');
            return { url: invite.url, capabilityId: operation.payload.capabilityId };
        } finally {
            // A replacement may have revoked the previous link before issuance failed.
            setLastUpdate(previous => previous + 1);
            void synchronizeIdentityV2();
        }
    }, [groupServiceV2, identity, operationStorageV2, relaySettings, synchronizeIdentityV2, identitySyncService]);

    const revokeOpenInvitesV2 = useCallback(async (groupId: GroupId) => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');
        const history = await groupServiceV2.getOperations(groupId);
        const seen = new Set<string>();
        try {
            for (const { payload } of history) {
                if (payload.type !== 'ClaimCapabilityIssued' || seen.has(payload.capabilityId)) continue;
                seen.add(payload.capabilityId);
                if (payload.scope !== 'targeted' && !claimCapabilityEndedV2(history, payload.capabilityId, payload.scope === 'any-unclaimed-slot-reusable')) {
                    await groupServiceV2.revokeInvite(groupId, identity.device.deviceKeyPair, payload.capabilityId);
                }
            }
        } finally {
            setLastUpdate(previous => previous + 1);
            void synchronizeIdentityV2();
        }
    }, [groupServiceV2, identity, identitySyncService, synchronizeIdentityV2]);

    const loadInviteHistory = useCallback(async (inviteLink: string) => {
        const invite = parseInviteV2(inviteLink);
        const access = groupAccessFromInviteV2(invite);
        const retained = await operationStorageV2.getGroupAccess(access.groupId);
        if (retained && !groupAccessMatches(retained, access)) {
            const { InviteJoinError } = await import('../utils/invite-claim');
            if ((retained.keyEpoch ?? 0) > (access.keyEpoch ?? 0)) throw new InviteJoinError('inviteRevoked');
            throw new Error('Invitation conflicts with retained group access');
        }
        const previewService = retained ? groupServiceV2 : new GroupServiceV2(new InMemoryOperationStorageV2());
        const result = retained ? await syncGroupV2(access) : await synchronizeGroupV2(previewService, access);
        if (result.waitingForHistory || !result.state) {
            const { InviteJoinError } = await import('../utils/invite-claim');
            throw new InviteJoinError('waitingForMember');
        }
        return { invite, access, history: await previewService.getOperations(invite.groupId) };
    }, [operationStorageV2, syncGroupV2, groupServiceV2]);

    const prepareInviteV2 = useCallback(async (inviteLink: string) => {
        if (!identity) throw new Error('Identity not ready');
        const { invite, history } = await loadInviteHistory(inviteLink);
        const { inspectInviteClaim } = await import('../utils/invite-claim');
        return inspectInviteClaim(history, invite, identity.rootKeyPair.publicKey);
    }, [identity, loadInviteHistory]);

    const claimInviteV2 = useCallback(async (inviteLink: string, participantId?: string): Promise<GroupId> => {
        if (!identity) throw new Error('Identity not ready');
        const { completeInviteClaim, inspectInviteClaim, InviteJoinError } = await import('../utils/invite-claim');
        if (await identitySyncService?.isRevoked()) throw new InviteJoinError('deviceRevoked');
        const { invite, access, history } = await loadInviteHistory(inviteLink);
        inspectInviteClaim(history, invite, identity.rootKeyPair.publicKey);
        await groupServiceV2.acceptOperations(invite.groupId, history);
        const completed = await completeInviteClaim(groupServiceV2, invite, inviteLink, identity.rootKeyPair,
            identity.device.deviceKeyPair, identity.device.deviceName, participantId, deviceKeyAgreementPublicKey(identity.device));
        await operationStorageV2.storeGroupAccess(access);
        if (!completed) {
            await syncGroupV2(access);
            throw new InviteJoinError('waitingForApproval');
        }
        await identitySyncService?.shareGroup(invite.groupId);
        await refreshGroups();
        void synchronizeIdentityV2();
        return invite.groupId as GroupId;
    }, [groupServiceV2, identity, loadInviteHistory, refreshGroups, identitySyncService, synchronizeIdentityV2, operationStorageV2, syncGroupV2]);

    const publishGroupV2 = useCallback(async () => {
        await refreshGroups();
        void synchronizeIdentityV2();
    }, [refreshGroups, synchronizeIdentityV2]);

    const applyChanges = useCallback(async (state: GroupStateV2, changes: ReviewedChange[]) => {
        if (!identity || await identitySyncService?.isRevoked()) throw new Error('Device unavailable');
        await operationStorageV2.appendReviewedChanges(state, identity.device.deviceKeyPair, changes);
        await publishGroupV2();
    }, [identity, identitySyncService, operationStorageV2, publishGroupV2]);

    const createExpenseV2 = useCallback(async (groupId: GroupId, expense: ExpenseDataV2) => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');
        await groupServiceV2.createExpense(groupId, identity.device.deviceKeyPair, expense);
        await publishGroupV2();
    }, [groupServiceV2, identity, publishGroupV2, identitySyncService]);

    const correctExpenseV2 = useCallback(async (
        groupId: GroupId,
        expenseId: string,
        expense: ExpenseDataV2,
        reason: string,
    ) => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');
        await groupServiceV2.correctExpense(groupId, identity.device.deviceKeyPair, expenseId, expense, reason);
        await publishGroupV2();
    }, [groupServiceV2, identity, publishGroupV2, identitySyncService]);

    const voidExpenseV2 = useCallback(async (groupId: GroupId, expenseId: string, reason?: string) => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');
        await groupServiceV2.voidExpense(groupId, identity.device.deviceKeyPair, expenseId, reason);
        await publishGroupV2();
    }, [groupServiceV2, identity, publishGroupV2, identitySyncService]);

    const createSettlementV2 = useCallback(async (
        groupId: GroupId,
        from: string,
        to: string,
        amountMinorUnits: number,
        currency: string,
    ) => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');
        await groupServiceV2.createSettlement(
            groupId,
            identity.device.deviceKeyPair,
            from,
            to,
            amountMinorUnits,
            currency,
        );
        await publishGroupV2();
    }, [groupServiceV2, identity, publishGroupV2, identitySyncService]);

    const renameParticipantV2 = useCallback(async (
        groupId: GroupId,
        participantId: string,
        displayName: string,
    ) => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');
        const normalizedName = displayName.trim();
        if (!normalizedName) throw new Error('Participant name is required');
        await groupServiceV2.renameParticipantSlot(groupId, identity.device.deviceKeyPair, participantId, normalizedName);
        await publishGroupV2();
    }, [groupServiceV2, identity, publishGroupV2, identitySyncService]);

    const disableParticipantV2 = useCallback(async (groupId: GroupId, participantId: string) => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');
        await groupServiceV2.disableParticipantSlot(groupId, identity.device.deviceKeyPair, participantId, 'Removed by group creator');
        await publishGroupV2();
    }, [groupServiceV2, identity, publishGroupV2, identitySyncService]);

    const resetParticipantV2 = useCallback(async (groupId: GroupId, participantId: string) => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');
        await groupServiceV2.resetParticipantSlot(groupId, identity.device.deviceKeyPair, participantId, 'Previous identity was lost');
        await publishGroupV2();
    }, [groupServiceV2, identity, publishGroupV2, identitySyncService]);

    const getAuthorizedDevicesV2 = useCallback(async () => {
        const devices = new Map<string, { name: string; groups: GroupId[] }>();
        if (!identity || !identitySyncService) return devices;
        const directory = projectIdentityDirectory(await identitySyncService.records());
        for (const [key, name] of directory.devices) {
            if (!directory.revokedDevices.has(key)) devices.set(key, { name, groups: [] });
        }
        for (const groupId of await groupServiceV2.getGroupIds()) {
            const state = await groupServiceV2.getGroupState(groupId);
            if (!state) continue;
            for (const device of Object.values(state.devices)) {
                if (device.ownerRootPublicKey !== identity.rootKeyPair.publicKey || device.status !== 'active' || directory.revokedDevices.has(device.devicePublicKey)) continue;
                const current = devices.get(device.devicePublicKey) ?? { name: device.deviceName, groups: [] };
                current.groups.push(groupId as GroupId);
                devices.set(device.devicePublicKey, current);
            }
        }
        return devices;
    }, [groupServiceV2, identity, identitySyncService]);

    const revokeDeviceV2 = useCallback(async (devicePublicKey: string) => {
        if (!identity) throw new Error('Identity not ready');
        if (await identitySyncService?.isRevoked()) throw new Error('Current device is revoked');
        await identitySyncService?.revokeDevice(devicePublicKey);
        await refreshGroups();
        void synchronizeIdentityV2();
    }, [identity, identitySyncService, refreshGroups, synchronizeIdentityV2]);

    useEffect(() => {
        if (!identity || !storageReady) return;
        return syncLifecycle.subscribe(() => void synchronizeIdentityV2());
    }, [identity, storageReady, syncLifecycle, synchronizeIdentityV2]);

    useEffect(() => {
        if (identity) queueMicrotask(() => void refreshGroups());
    }, [identity, refreshGroups]);

    const value: AppContextValue = {
        identity,
        createIdentity,
        updateIdentity,
        isOnboarded: identity !== null,
        identityReady,
        currentDeviceRevoked,
        groups,
        refreshGroups,
        setArchived,
        getGroupStateV2,
        createParticipantSlotV2,
        issueInviteV2,
        revokeOpenInvitesV2,
        prepareInviteV2,
        claimInviteV2,
        applyChanges,
        createExpenseV2,
        correctExpenseV2,
        voidExpenseV2,
        createSettlementV2,
        renameParticipantV2,
        disableParticipantV2,
        resetParticipantV2,
        getAuthorizedDevicesV2,
        revokeDeviceV2,
        upgradeDeviceSigningKey,
        syncStatus,
        groupsWaitingForHistory,
        deleteGroup,
        importIdentityFromJson,
        exportIdentityBackup,
        createGroup,
        lastUpdate,
        persistenceWarning,
        persistenceStatus,
        protectStorage,
        preferredRelayUrl,
        setPreferredRelayUrl,
        deleteIdentity,
    };

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// ─── Hook ───

export function useApp(): AppContextValue {
    const ctx = useContext(AppContext);
    if (!ctx) throw new Error('useApp must be used within AppProvider');
    return ctx;
}
