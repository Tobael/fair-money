import { useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { Download, Smartphone, TriangleAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { InviteCopy } from './InviteCopy';
import { browserInstallation, isInstalledApplication } from '../platform/BrowserPwa';
import { Button } from '@/components/ui/button';

type BrowserGuidanceProps = {
    inviteLink?: string;
    joinForm?: boolean;
    showTransferLink?: boolean;
};

export function BrowserGuidance({ inviteLink, joinForm = false, showTransferLink = true }: BrowserGuidanceProps) {
    const { identity, persistenceWarning } = useApp();
    const { t } = useI18n();
    const installation = browserInstallation();
    const status = useSyncExternalStore(installation.subscribe, installation.getStatus);
    const standalone = isInstalledApplication();
    const copy = inviteLink && (joinForm || persistenceWarning || !standalone) && (
        <InviteCopy link={inviteLink} field={joinForm ? 'external' : 'on-error'} primary={status === 'embedded'} />
    );

    if (status === 'embedded') {
        const ios = installation.platform === 'ios';
        return (
            <section className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
                aria-label={t.pwa.embeddedTitle}>
                <h2 className="flex items-center gap-2 font-semibold">
                    <TriangleAlert className="size-5 shrink-0" />{t.pwa.embeddedTitle}
                </h2>
                <p>{t.pwa.embeddedHint}</p>
                {copy}
                <details>
                    <summary className="cursor-pointer py-1 font-semibold">
                        {ios ? t.pwa.openInSafari : t.pwa.openInChrome}
                    </summary>
                    <p className="mt-1">{ios ? t.pwa.safariSteps : t.pwa.chromeSteps}</p>
                    {inviteLink && <p className="mt-2">{t.pwa.pasteInvite}</p>}
                </details>
                {!persistenceWarning && (
                    <Button type="button" variant="ghost" className="w-full" onClick={installation.continueHere}>
                        {t.pwa.continueHere}
                    </Button>
                )}
            </section>
        );
    }

    const handoff = copy && (
        <div className="space-y-2">
            {!standalone && (
                <p className="text-sm text-[#36513a]">{t.pwa.inviteCopyHint}</p>
            )}
            {copy}
        </div>
    );
    if (joinForm || persistenceWarning || status === 'hidden') return handoff;

    const installed = status === 'installed';
    const title = installed ? t.pwa.installedTitle : t.pwa.title;

    return <>
        {handoff}
        <section className="space-y-3 rounded-xl border border-[#004502]/15 bg-[#edf4ee] p-4 text-sm text-[#36513a]" aria-label={title}>
            <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/80 text-[#004502]"><Smartphone className="size-5" /></div>
                <div className="space-y-1">
                    <h2 className="font-semibold text-[#004502]">{title}</h2>
                    <p>{installed ? t.pwa.launchInstalled : t.pwa.installBenefits}</p>
                </div>
            </div>
            {status === 'prompt' && (
                <Button onClick={() => void installation.install()} className="w-full sm:w-auto">
                    <Download className="size-4" />{t.pwa.installNow}
                </Button>
            )}
            {status === 'manual' && <p>{installation.platform === 'ios' ? t.pwa.iosInstall : t.pwa.androidInstall}</p>}
            {identity && <p className="text-xs leading-relaxed">{t.pwa.transferExistingIdentity}</p>}
            {!identity && !installed && <p className="text-xs leading-relaxed">{t.pwa.installFirst}</p>}
            {identity && showTransferLink && (
                <Button asChild variant="secondary" size="sm"><Link to="/settings#identity-transfer">{t.settings.exportButton}</Link></Button>
            )}
        </section>
    </>;
}
