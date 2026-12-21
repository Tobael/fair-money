export interface LocaleSettings {
    load(): string | null;
    apply(locale: string): void;
    save(locale: string): boolean;
}
