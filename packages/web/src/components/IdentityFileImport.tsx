import { useState } from 'react';
import { FileKey2, Upload, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { decryptIdentity, identityImportErrorKey, readFileAsText } from '../utils/identity-export';
import { IdentityImportMessage } from './IdentityImportMessage';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function IdentityFileImport({ onImported, onCancel }: { onImported: () => void; onCancel: () => void }) {
    const { importIdentityFromJson } = useApp();
    const { t } = useI18n();
    const [file, setFile] = useState<File | null>(null);
    const [password, setPassword] = useState('');
    const [error, setError] = useState<ReturnType<typeof identityImportErrorKey> | null>(null);
    const [busy, setBusy] = useState(false);

    const importFile = async () => {
        if (!file || !password) return;
        setBusy(true);
        setError(null);
        try {
            const encrypted = await readFileAsText(file);
            const decrypted = await decryptIdentity(encrypted, password);
            await importIdentityFromJson(decrypted);
            onImported();
        } catch (caught) {
            setError(identityImportErrorKey(caught));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Card className="motion-safe:animate-fade-in">
            <CardHeader className="items-center text-center">
                <div className="flex size-11 items-center justify-center rounded-full bg-limewash text-ink"><FileKey2 className="size-5" /></div>
                <h1 className="text-xl font-semibold text-ink">{t.onboarding.fileImportTitle}</h1>
                <CardDescription>{t.onboarding.fileImportSubtitle}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {error && <Alert className="rounded-lg border border-red-700/15 bg-red-50 text-red-950"><IdentityImportMessage reason={error} /></Alert>}
                <div className="space-y-2">
                    <Label htmlFor="identity-file">{t.onboarding.identityFileLabel}</Label>
                    <Input id="identity-file" autoFocus type="file" accept=".json,application/json" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setError(null); }} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="identity-password">{t.settings.passwordPrompt}</Label>
                    <Input id="identity-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void importFile(); }} autoComplete="current-password" disabled={busy} />
                </div>
                <span role="status" className="sr-only">{busy ? t.settings.importing : ''}</span>
                <div className="grid gap-2 sm:grid-cols-2">
                    <Button variant="ghost" onClick={onCancel} disabled={busy}><X className="size-4" aria-hidden="true" />{t.common.cancel}</Button>
                    <Button onClick={() => void importFile()} disabled={!file || !password || busy}><Upload className="size-4" />{busy ? t.settings.importing : t.settings.importButton}</Button>
                </div>
            </CardContent>
        </Card>
    );
}
