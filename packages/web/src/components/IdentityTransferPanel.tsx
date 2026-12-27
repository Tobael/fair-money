import { Link } from 'react-router-dom';
import { useEffect, useState, type ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Download, QrCode, Upload } from 'lucide-react';
import { publishIdentityHandoff } from '@fair-money/core';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { BrowserFileDownload } from '../platform/BrowserFileDownload';
import { applicationHomeUrl } from '../platform/BrowserPwa';
import { decryptIdentity, encryptIdentity, identityImportErrorKey, missingPasswordCharacters, readFileAsText } from '../utils/identity-export';
import { IdentityImportMessage } from './IdentityImportMessage';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Label } from './ui/label';

export function IdentityTransferPanel({ openExport }: { openExport: boolean }) {
    const { exportIdentityBackup, importIdentityFromJson, preferredRelayUrl } = useApp();
    const { t } = useI18n();
    const [mode, setMode] = useState<'export' | 'import' | 'qr' | null>(openExport ? 'export' : null);
    const [password, setPassword] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<ReactNode>(null);
    const [success, setSuccess] = useState('');
    const [qr, setQr] = useState<{ link: string; expires: number } | null>(null);
    const missing = missingPasswordCharacters(password);

    useEffect(() => {
        if (!qr) return;
        const timer = setTimeout(() => {
            setQr(null);
            setMode(null);
            setError(t.settings.qrExpired);
        }, Math.max(0, qr.expires - Date.now()));
        return () => clearTimeout(timer);
    }, [qr, t]);

    function select(next: typeof mode) {
        setMode(next);
        setError(null);
        setSuccess('');
        setPassword('');
        setFile(null);
        setQr(null);
    }

    async function submit() {
        if (busy || (mode === 'export' && missing) || (mode === 'import' && (!file || !password))) return;
        setBusy(true);
        setError(null);
        try {
            if (mode === 'import' && file) {
                const json = await decryptIdentity(await readFileAsText(file), password);
                await importIdentityFromJson(json);
                select(null);
                setSuccess(t.settings.importSuccess);
            } else if (mode === 'export') {
                const encrypted = await encryptIdentity(await exportIdentityBackup(), password);
                new BrowserFileDownload().download('fair-money-identity.json', encrypted, 'application/json');
                select(null);
                setSuccess(t.settings.exportSuccess);
            } else if (mode === 'qr') {
                const { fragment, expires } = await publishIdentityHandoff(await exportIdentityBackup(), preferredRelayUrl);
                setQr({ link: new URL('/transfer' + fragment, applicationHomeUrl()).href, expires });
            }
        } catch (err) {
            if (mode === 'import') setError(<IdentityImportMessage reason={identityImportErrorKey(err)} />);
            else if (mode === 'qr') {
                setError(err instanceof Error && err.message === 'TRANSFER_TOO_LARGE' ? t.settings.qrTooLarge : t.settings.qrFailed);
            } else setError(t.settings.exportFailed);
        } finally {
            setBusy(false);
        }
    }

    const passwordHint = !password ? t.settings.passwordMinLength
        : missing === 0 ? t.settings.passwordReady
        : missing === 1 ? t.settings.passwordOneMissing
        : t.settings.passwordMissing.replace('{count}', String(missing));

    return (
        <Card id="identity-transfer" className="scroll-mt-24">
            <CardHeader>
                <CardTitle>{t.settings.transferTitle}</CardTitle>
                <CardDescription>{t.settings.transferDescription}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
                {mode === null && (
                    <>
                        <Button className="w-full" onClick={() => select('qr')}>
                            <QrCode className="size-4" />{t.settings.qrButton}
                        </Button>
                        <Button variant="secondary" className="w-full" onClick={() => select('export')}>
                            <Download className="size-4" />{t.settings.exportButton}
                        </Button>
                        <Button variant="secondary" className="w-full" onClick={() => select('import')}>
                            <Upload className="size-4" />{t.settings.importButton}
                        </Button>
                        <Button asChild variant="ghost" className="w-full">
                            <Link to="/transfer">{t.settings.qrReceive}</Link>
                        </Button>
                    </>
                )}
                {mode === 'qr' && (
                    <div className="space-y-3">
                        <p className="text-sm text-muted">{t.settings.qrHint}</p>
                        {qr && (
                            <div className="flex flex-col items-center gap-2">
                                <QRCodeSVG value={qr.link} size={320} marginSize={4} level="M"
                                    className="h-auto max-w-full" title={t.settings.qrButton} />
                                <p className="text-sm text-muted">{t.settings.qrUntil} {new Date(qr.expires).toLocaleTimeString()}</p>
                            </div>
                        )}
                    </div>
                )}
                {mode === 'import' && (
                    <>
                        <Alert className="rounded-lg">{t.settings.importWarning}</Alert>
                        <Label htmlFor="import-file">{t.onboarding.identityFileLabel}</Label>
                        <Input id="import-file" type="file" accept=".json,application/json" disabled={busy}
                            onChange={event => {
                                setFile(event.target.files?.[0] ?? null);
                                setPassword('');
                                setError(null);
                            }} />
                    </>
                )}
                {mode !== null && !qr && (
                    <form className="space-y-3" onSubmit={event => { event.preventDefault(); void submit(); }}>
                        {(mode === 'export' || (mode === 'import' && file)) && (
                            <div>
                                <Label htmlFor={mode + '-password'}>{t.settings.passwordPrompt}</Label>
                                <Input id={mode + '-password'} type="password" autoFocus disabled={busy}
                                    autoComplete={mode === 'export' ? 'new-password' : 'current-password'}
                                    value={password} aria-describedby={mode === 'export' ? 'password-hint' : undefined}
                                    aria-invalid={mode === 'export' && !!password && missing > 0}
                                    onChange={event => { setPassword(event.target.value); setError(null); }} />
                                {mode === 'export' && (
                                    <p id="password-hint" role="status" className={password && missing ? 'mt-2 text-sm text-red-700' : 'mt-2 text-sm text-muted'}>
                                        {passwordHint}
                                    </p>
                                )}
                            </div>
                        )}
                        <div className="flex flex-col gap-2 sm:flex-row">
                            <Button type="submit" className="flex-1" disabled={busy || (mode === 'export' && missing > 0)
                                || (mode === 'import' && (!file || !password))}>
                                {mode === 'qr' ? (busy ? t.settings.qrPreparing : t.settings.qrCreate)
                                    : mode === 'export' ? (busy ? t.settings.exporting : t.settings.exportButton)
                                    : (busy ? t.settings.importing : t.settings.importButton)}
                            </Button>
                            <Button type="button" variant="ghost" disabled={busy} onClick={() => select(null)}>{t.common.cancel}</Button>
                        </div>
                    </form>
                )}
                {qr && <Button variant="secondary" className="w-full" onClick={() => select(null)}>{t.settings.qrHide}</Button>}
                {error && <Alert className="rounded-lg bg-red-50 text-red-950">{error}</Alert>}
                {success && <Alert role="status" className="rounded-lg bg-green-50 text-green-950">{success}</Alert>}
            </CardContent>
        </Card>
    );
}
