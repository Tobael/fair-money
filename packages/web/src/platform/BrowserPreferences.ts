// Embedded browsers may throw even when accessing window.localStorage itself.
export type PreferenceStorage = Pick<Storage, 'getItem' | 'setItem'>;

export const browserPreferences: PreferenceStorage = {
    getItem: (key) => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value),
};

export function savePreference(storage: PreferenceStorage, key: string, value: string): boolean {
    try {
        storage.setItem(key, value);
        return storage.getItem(key) === value;
    } catch {
        return false;
    }
}
