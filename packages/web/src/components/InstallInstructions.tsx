import { useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { Download, Smartphone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { browserInstallation } from '../platform/BrowserPwa';
import { Button } from '@/components/ui/button';

export function InstallInstructions({ showTransferLink = true }: { showTransferLink?: boolean }) {
    const { identity } = useApp();
    const { t } = useI18n();
    const installation = browserInstallation();
    const status = useSyncExternalStore(installation.subscribe, installation.getStatus);
    if (status === 'standalone') return null;

    return (
        <section className="space-y-3 rounded-xl border border-[#004502]/15 bg-[#edf4ee] p-4 text-sm text-[#36513a]" aria-label={t.pwa.title}>
            <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/80 text-[#004502]"><Smartphone className="size-5" /></div>
                <div className="space-y-1">
                    <h2 className="font-semibold text-[#004502]">{status === 'installed' ? t.pwa.installedTitle : t.pwa.title}</h2>
                    <p>{status === 'installed' ? t.pwa.launchInstalled : t.pwa.installBenefits}</p>
                </div>
            </div>
            {status !== 'installed' && (
                <div className="space-y-2">
                    {status === 'prompt' && <Button onClick={() => void installation.install()} className="w-full sm:w-auto"><Download className="size-4" />{t.pwa.installNow}</Button>}
                    <p>{t.pwa.iosInstall}</p>
                    <p>{t.pwa.otherInstall}</p>
                </div>
            )}
            <p className="text-xs leading-relaxed">{identity ? t.pwa.transferExistingIdentity : t.pwa.installFirst}</p>
            {identity && showTransferLink && (
                <Button asChild variant="secondary" size="sm"><Link to="/settings#identity-transfer">{t.settings.exportButton}</Link></Button>
            )}
        </section>
    );
}
