import { PrivacyPolicyContent } from '../../../../docs/legal/PrivacyPolicyContent';
import { ShieldCheck } from 'lucide-react';
import { LegalPage } from '../components/LegalPage';

export function PrivacyPolicy() {
    return (
        <LegalPage title="Datenschutzerklärung" description="Informationen zur Verarbeitung personenbezogener Daten bei Fair Money." icon={ShieldCheck}>
            <PrivacyPolicyContent />
        </LegalPage>
    );
}
