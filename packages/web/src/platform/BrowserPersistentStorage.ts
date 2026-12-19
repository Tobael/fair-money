export type PersistenceStatus = 'checking' | 'persistent' | 'best-effort' | 'unavailable';

type StoragePersistence = Partial<Pick<StorageManager, 'persisted' | 'persist'>>;

/** Request durable origin storage where the browser supports granting it. */
export async function requestPersistentStorage(
    storage?: StoragePersistence,
): Promise<Exclude<PersistenceStatus, 'checking'>> {
    try {
        const manager = storage ?? globalThis.navigator?.storage;
        if (await manager?.persisted?.()) return 'persistent';
        if (!manager?.persist) return 'unavailable';
        return await manager.persist() ? 'persistent' : 'best-effort';
    } catch {
        return 'unavailable';
    }
}
