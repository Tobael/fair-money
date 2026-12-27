import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { consumeIdentityHandoff, parseIdentityHandoff } from '@fair-money/core';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { applicationHomeUrl, isInstalledApplication } from '../platform/BrowserPwa';
import { BrowserTextSharing } from '../platform/BrowserTextSharing';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';

export function ReceiveTransfer() {
    const { identity, importIdentityFromJson, persistenceWarning } = useApp();
    const { t } = useI18n();
    const { hash } = useLocation();
    const navigate = useNavigate();
    const [link, setLink] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(false);
    const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null);
    let relay: string | undefined;
    try {
        if (hash) relay = new URL(parseIdentityHandoff(hash).access.relayUrl).origin;
    } catch { /* Invalid and expired codes are handled before any relay access. */ }

    async function receive() {
        if (!relay || busy || persistenceWarning) return;
        setBusy(true);
        try {
            const snapshot = await consumeIdentityHandoff(hash);
            await importIdentityFromJson(snapshot);
            navigate('/dashboard', { replace: true });
        } catch {
            setError(true);
            setBusy(false);
        }
    }

    function openLink() {
        try {
            const url = new URL(link.trim());
            if (url.origin !== new URL(applicationHomeUrl()).origin || url.pathname !== '/transfer' || url.search) {
                throw new Error('Invalid transfer link');
            }
            parseIdentityHandoff(url.hash);
            setError(false);
            navigate('/transfer' + url.hash, { replace: true });
        } catch {
            setError(true);
        }
    }

    return (
        <Card className="mx-auto max-w-lg">
            <CardHeader><h1 className="text-2xl font-semibold">{t.settings.qrReceive}</h1></CardHeader>
            <CardContent className="space-y-4">
                {!hash && (
                    <form className="space-y-3" onSubmit={event => { event.preventDefault(); openLink(); }}>
                        <Label htmlFor="transfer-link">{t.settings.qrPaste}</Label>
                        <Input id="transfer-link" autoComplete="off" autoCapitalize="none" spellCheck={false}
                            value={link} onChange={event => { setLink(event.target.value); setError(false); }} />
                        <Button disabled={!link.trim()} className="w-full">{t.settings.qrOpen}</Button>
                    </form>
                )}
                {relay && !error && (
                    <>
                        <p>{t.settings.qrConfirm}</p>
                        <p className="break-all text-sm text-muted">{t.joinGroup.groupRelay} {relay}</p>
                        {identity && <Alert className="rounded-lg">{t.settings.importWarning}</Alert>}
                        {persistenceWarning && <Alert>{t.pwa.storageOpenFailed}</Alert>}
                        {!isInstalledApplication() && (
                            <div className="space-y-2">
                                <p className="text-sm text-muted">{t.settings.qrBrowser}</p>
                                <Button variant="secondary" disabled={busy} onClick={async () => {
                                    try {
                                        await new BrowserTextSharing().copy(new URL('/transfer' + hash, applicationHomeUrl()).href);
                                        setCopyStatus('copied');
                                    } catch {
                                        setCopyStatus('failed');
                                    }
                                }}>{copyStatus === 'copied' ? t.joinGroup.copied : t.settings.qrCopy}</Button>
                                {copyStatus === 'failed' && <Alert>{t.joinGroup.copyFailed}</Alert>}
                            </div>
                        )}
                        <Button className="w-full" disabled={busy || !!persistenceWarning} onClick={receive}>
                            {busy ? t.settings.importing : t.settings.importButton}
                        </Button>
                    </>
                )}
                {(error || (hash && !relay)) && <Alert className="rounded-lg bg-red-50 text-red-950">{t.settings.qrInvalid}</Alert>}
                <Button variant="ghost" className="w-full" disabled={busy}
                    onClick={() => navigate(identity ? '/settings' : '/', { replace: true })}>{t.common.cancel}</Button>
            </CardContent>
        </Card>
    );
}
