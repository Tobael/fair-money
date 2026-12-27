import { ImpressumContent } from '../../../../docs/legal/ImpressumContent';
import { Landmark } from 'lucide-react';
import { LegalPage } from '../components/LegalPage';

export function Impressum() {
    return (
        <LegalPage title="Impressum" description="Anbieterkennzeichnung und rechtliche Hinweise zu Fair Money." icon={Landmark}>
            <ImpressumContent />
        </LegalPage>
    );
}
