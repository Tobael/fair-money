import type { Locale } from '../i18n';

export const repositoryUrl = 'https://github.com/Tobael/fair-money';

export function documentationUrl(locale: Locale) {
    const host = window.location.hostname;
    const docsHost = host.endsWith('.money.betz.coffee') ? `docs.${host}` : 'docs.money.betz.coffee';
    return `https://${docsHost}/${locale === 'de' ? 'de/' : ''}`;
}
