import type { Locale } from '../i18n';

export const repositoryUrl = 'https://github.com/Tobael/fair-money';

export function documentationUrl(locale: Locale) {
    return 'https://tobael.github.io/fair-money/' + (locale === 'de' ? 'de/' : '');
}
