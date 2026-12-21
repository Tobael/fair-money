import { documentationUrl } from '../lib/project';
import { useI18n } from '../i18n';
import type { identityImportErrorKey } from '../utils/identity-export';

export function IdentityImportMessage({ reason }: { reason: ReturnType<typeof identityImportErrorKey> }) {
    const { locale, t } = useI18n();
    if (reason !== 'accessOnlyBackup') return t.settings[reason];

    return (
        <span>
            {t.settings.accessOnlyBackup}{' '}
            <a className="font-medium underline underline-offset-2" target="_blank" rel="noreferrer"
                href={`${documentationUrl(locale)}identity-export-recovery/`}>
                {t.settings.recoveryGuide}
            </a>
        </span>
    );
}
