import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useI18n } from '../i18n';
import { applicationVersion, forceApplicationReload } from '../platform/BrowserReload';
import { ConfirmationAction } from './ConfirmationAction';
import { Button } from './ui/button';

export function AppVersion({ recoveryPage = false }: { recoveryPage?: boolean }) {
    const { t: { pwa } } = useI18n();
    const [status, setStatus] = useState<'idle' | 'loading' | 'failed'>('idle');
    const loading = status === 'loading';
    const reload = async () => {
        setStatus('loading');
        try {
            await forceApplicationReload(recoveryPage);
        } catch {
            setStatus('failed');
        }
    };
    return (
        <div className="text-xs text-muted">
            <div className={`flex flex-wrap items-center gap-x-2 ${recoveryPage ? 'justify-center' : ''}`}>
                <span className="tabular-nums">{applicationVersion()}</span>
                <ConfirmationAction description={pwa.forceHint} onConfirm={reload}>
                    <Button disabled={loading} variant={recoveryPage ? 'default' : 'ghost'} size="sm">
                        <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
                        {loading ? pwa.refreshing : pwa.forceReload}
                    </Button>
                </ConfirmationAction>
            </div>
            {status === 'failed' && <p role="alert" className="mt-1 text-red-700">{pwa.refreshFailed}</p>}
        </div>
    );
}

export function Recovery() {
    const { t } = useI18n();
    return (
        <main className="mx-auto mt-12 max-w-md space-y-4 rounded-xl bg-surface p-6 text-center shadow">
            <img className="mx-auto size-14" src="/euro-lock-192.png" alt="" />
            <h1 className="text-xl font-semibold">Fair Money</h1>
            <p className="text-sm">{t.pwa.recovery}</p>
            <AppVersion recoveryPage />
            <a className="block text-sm underline" href="/">{t.common.back}</a>
        </main>
    );
}
