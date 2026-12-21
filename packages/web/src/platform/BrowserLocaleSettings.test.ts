import { describe, expect, it, vi } from 'vitest';
import { BrowserLocaleSettings } from './BrowserLocaleSettings';

describe('BrowserLocaleSettings', () => {
    it('applies the session language when storage is blocked', () => {
        const blocked = () => { throw new Error('Storage disabled'); };
        const apply = vi.fn();
        const settings = new BrowserLocaleSettings({ getItem: blocked, setItem: blocked }, apply);
        expect(settings.load()).toBeNull();
        settings.apply('en');
        expect(settings.save('en')).toBe(false);
        expect(apply).toHaveBeenCalledWith('en');
    });

    it('loads, persists, and applies the locale', () => {
        let stored: string | null = 'en';
        const storage = {
            getItem: vi.fn(() => stored),
            setItem: vi.fn((_key: string, locale: string) => { stored = locale; }),
        };
        const setDocumentLanguage = vi.fn();
        const settings = new BrowserLocaleSettings(storage, setDocumentLanguage);

        expect(settings.load()).toBe('en');
        settings.apply('de');
        expect(settings.save('de')).toBe(true);
        expect(settings.load()).toBe('de');
        expect(setDocumentLanguage).toHaveBeenCalledWith('de');
    });
});
