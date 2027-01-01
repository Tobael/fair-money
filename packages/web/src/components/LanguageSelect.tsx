import { localeLabels, supportedLocales, useI18n } from '../i18n';

export function LanguageSelect() {
    const { locale, setLocale, t } = useI18n();
    return (
        <select
            aria-label={t.settings.languageTitle}
            value={locale}
            onChange={event => setLocale(event.target.value as typeof locale)}
            className="h-10 cursor-pointer rounded-lg border border-rule bg-surface px-2 text-xs text-muted outline-none focus:ring-2 focus:ring-pine/75"
        >
            {supportedLocales.map(l => <option key={l} value={l}>{localeLabels[l]}</option>)}
        </select>
    );
}
