import { PrivacyPolicyContent } from '../../../../docs/legal/PrivacyPolicyContent';
import { PrivacyPolicyContentEn } from '../../../../docs/legal/PrivacyPolicyContentEn';
import { useI18n } from '../i18n';
import { ShieldCheck } from 'lucide-react';
import { LegalPage } from '../components/LegalPage';

export function PrivacyPolicy() {
    const { locale, t } = useI18n();
    const Content = locale === 'de' ? PrivacyPolicyContent : PrivacyPolicyContentEn;

    return (
        <LegalPage
            title={t.footer.privacy}
            description={locale === 'de' ? 'Informationen zur Verarbeitung personenbezogener Daten bei Fair Money.' : 'How Fair Money processes personal data.'}
            icon={ShieldCheck}
        >
            <Content />
        </LegalPage>
    );
}
