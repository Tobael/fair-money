import { useI18n } from '../i18n';
import type { identityImportErrorKey } from '../utils/identity-export';

export function IdentityImportMessage({ reason }: { reason: ReturnType<typeof identityImportErrorKey> }) {
    const { locale, t } = useI18n();
    if (reason !== 'accessOnlyBackup') return t.settings[reason];

    const docs = 'https://tobael.github.io/split-ledger/';
    return (
        <span>
            {t.settings.accessOnlyBackup}{' '}
            <a className="font-medium underline underline-offset-2" target="_blank" rel="noreferrer"
                href={`${docs}${locale === 'de' ? 'de/' : ''}identity-export-recovery/`}>
                {t.settings.recoveryGuide}
            </a>
        </span>
    );
}
