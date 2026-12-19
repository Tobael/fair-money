import { describe, expect, it, vi } from 'vitest';
import { requestPersistentStorage } from './BrowserPersistentStorage';

describe('browser storage persistence', () => {
    it('does not request persistence again when already granted', async () => {
        const persist = vi.fn(async () => true);
        expect(await requestPersistentStorage({ persisted: async () => true, persist })).toBe('persistent');
        expect(persist).not.toHaveBeenCalled();
    });
    it.each([true, false])('reflects a browser persistence decision of %s', async (granted) => {
        expect(await requestPersistentStorage({ persisted: async () => false, persist: async () => granted }))
            .toBe(granted ? 'persistent' : 'best-effort');
    });
    it('continues when persistence is unsupported or browser access fails', async () => {
        expect(await requestPersistentStorage({})).toBe('unavailable');
        expect(await requestPersistentStorage({ persisted: async () => { throw new Error('unavailable'); } })).toBe('unavailable');
    });
});
