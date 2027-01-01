import { ImpressumContent } from '../../../../docs/legal/ImpressumContent';
import { ImpressumContentEn } from '../../../../docs/legal/ImpressumContentEn';
import { useI18n } from '../i18n';
import { Landmark } from 'lucide-react';
import { LegalPage } from '../components/LegalPage';

export function Impressum() {
    const { locale, t } = useI18n();
    const Content = locale === 'de' ? ImpressumContent : ImpressumContentEn;

    return (
        <LegalPage
            title={t.footer.impressum}
            description={locale === 'de' ? 'Anbieterkennzeichnung und rechtliche Hinweise zu Fair Money.' : 'Provider information and legal terms for Fair Money.'}
            icon={Landmark}
        >
            <Content />
        </LegalPage>
    );
}
