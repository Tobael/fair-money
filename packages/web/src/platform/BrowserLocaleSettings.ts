import type { LocaleSettings } from './LocaleSettings';
import { browserPreferences, savePreference, type PreferenceStorage } from './BrowserPreferences';

const LOCALE_KEY = 'fair-money-locale';

export class BrowserLocaleSettings implements LocaleSettings {
    private readonly storage: PreferenceStorage;
    private readonly setDocumentLanguage: (locale: string) => void;

    constructor(
        storage: PreferenceStorage = browserPreferences,
        setDocumentLanguage: (locale: string) => void = (locale) => { document.documentElement.lang = locale; },
    ) {
        this.storage = storage;
        this.setDocumentLanguage = setDocumentLanguage;
    }

    load(): string | null {
        try {
            return this.storage.getItem(LOCALE_KEY);
        } catch {
            return null;
        }
    }

    apply(locale: string): void {
        this.setDocumentLanguage(locale);
    }

    save(locale: string): boolean {
        return savePreference(this.storage, LOCALE_KEY, locale);
    }
}
