import { version } from '../../package.json';
import { type ReactNode, useState, useRef, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useI18n, supportedLocales, localeLabels } from '../i18n';
import {
    encryptIdentity,
    identityImportErrorKey,
    decryptIdentity,
    readFileAsText,
} from '../utils/identity-export';
import { signingSuiteForKey, type GroupId } from '@splitledger/core';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { IdentityImportMessage } from '../components/IdentityImportMessage';
import { Alert } from '@/components/ui/alert';
import { Download, KeyRound, Languages, Pencil, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { BrowserFileDownload } from '../platform/BrowserFileDownload';
import { ConfirmationAction } from '../components/ConfirmationAction';
import { BrowserGuidance } from '../components/BrowserGuidance';
import { isInstalledApplication } from '../platform/BrowserPwa';

function shortPublicKey(key: string): string {
    const encoded = key.slice(key.indexOf(':') + 1);
    return `${encoded.slice(0, 8)}…${encoded.slice(-8)}`;
}

export function Settings() {
    const {
        identity, updateIdentity, deleteIdentity, groups, currentDeviceRevoked, persistenceStatus, protectStorage,
        getAuthorizedDevicesV2, revokeDeviceV2,
        upgradeDeviceSigningKey,
        exportIdentityBackup, importIdentityFromJson, preferredRelayUrl, setPreferredRelayUrl,
    } = useApp();
    const { t, locale, setLocale, temporaryLocale } = useI18n();
    const { hash } = useLocation();
    const fileDownload = useMemo(() => new BrowserFileDownload(), []);

    // Export/Import state
    const [exportPassword, setExportPassword] = useState('');
    const [importPassword, setImportPassword] = useState('');
    const [showExport, setShowExport] = useState(hash === '#identity-transfer');
    const [showImport, setShowImport] = useState(false);
    const [isEditingName, setIsEditingName] = useState(false);
    const [editNameValue, setEditNameValue] = useState(identity?.displayName ?? '');
    const [importFile, setImportFile] = useState<File | null>(null);
    const [status, setStatus] = useState<{ type: 'success' | 'error'; msg: ReactNode } | null>(null);
    const [busy, setBusy] = useState(false);
    const [relayUrl, setRelayUrl] = useState(preferredRelayUrl);
    const [relayStatus, setRelayStatus] = useState<'relaySaved' | 'relayInvalid' | 'relayTemporary' | null>(null);
    const [authorizedDevices, setAuthorizedDevices] = useState<Map<string, { name: string; groups: GroupId[] }>>(new Map());
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (hash === '#identity-transfer') document.getElementById('identity-transfer')?.scrollIntoView();
    }, [hash]);

    useEffect(() => {
        if (!identity || !groups) return;
        const loadDevices = async () => {
            const devices = await getAuthorizedDevicesV2();
            setAuthorizedDevices(devices);
        };
        loadDevices();
    }, [groups, identity, getAuthorizedDevicesV2]);

    const handleRevoke = async (deviceKey: string) => {
        setBusy(true);
        setStatus(null);
        try {
            await revokeDeviceV2(deviceKey);
            setAuthorizedDevices(await getAuthorizedDevicesV2());
            setStatus({ type: 'success', msg: t.settings.deviceRevoked });
        } catch {
            setStatus({ type: 'error', msg: t.settings.revokeFailed });
        } finally {
            setBusy(false);
        }
    };

    const handleSigningUpgrade = async () => {
        setBusy(true);
        setStatus(null);
        try {
            await upgradeDeviceSigningKey();
            setStatus({ type: 'success', msg: t.settings.signingUpgradeSuccess });
        } catch {
            setStatus({ type: 'error', msg: t.settings.signingUpgradeFailed });
        } finally { setBusy(false); }
    };

    if (!identity) return null;

    const pubkeyShort = shortPublicKey(identity.rootKeyPair.publicKey);
    const devicePubkeyShort = shortPublicKey(identity.device.deviceKeyPair.publicKey);
    const identityAlgorithm = signingSuiteForKey(identity.rootKeyPair.publicKey) === 'ml-dsa-65' ? 'ML-DSA-65' : 'Ed25519';

    const handleExport = async () => {
        if (exportPassword.length < 6) {
            setStatus({ type: 'error', msg: t.settings.passwordMinLength });
            return;
        }
        setBusy(true);
        setStatus(null);
        try {
            const transfer = await exportIdentityBackup();
            const encrypted = await encryptIdentity(transfer, exportPassword);
            fileDownload.download('fair-money-identity.json', encrypted, 'application/json');
            setStatus({ type: 'success', msg: t.settings.exportSuccess });
            setShowExport(false);
            setExportPassword('');
        } catch {
            setStatus({ type: 'error', msg: t.settings.exportFailed });
        } finally {
            setBusy(false);
        }
    };

    const handleImport = async () => {
        if (!importFile) return;
        if (importPassword.length < 6) {
            setStatus({ type: 'error', msg: t.settings.passwordMinLength });
            return;
        }
        setBusy(true);
        setStatus(null);
        try {
            const fileContent = await readFileAsText(importFile);
            const decryptedJson = await decryptIdentity(fileContent, importPassword);
            await importIdentityFromJson(decryptedJson);
            setStatus({ type: 'success', msg: t.settings.importSuccess });
            setShowImport(false);
            setImportFile(null);
            setImportPassword('');
        } catch (err) {
            setStatus({ type: 'error', msg: <IdentityImportMessage reason={identityImportErrorKey(err)} /> });
        } finally {
            setBusy(false);
        }
    };

    const handleSaveName = async () => {
        const newName = editNameValue.trim();
        if (!newName) return;

        setBusy(true);
        setStatus(null);
        try {
            // Update personal identity
            const newIdentity = { ...identity, displayName: newName };
            await updateIdentity(newIdentity);

            setStatus({ type: 'success', msg: t.settings.renameSuccess || 'Name updated' });
            setIsEditingName(false);
        } catch {
            setStatus({ type: 'error', msg: t.settings.renameFailed });
        } finally {
            setBusy(false);
        }
    };

    const handleSaveRelay = () => {
        setStatus(null);
        try {
            setRelayStatus(setPreferredRelayUrl(relayUrl) ? 'relaySaved' : 'relayTemporary');
        } catch {
            setRelayStatus('relayInvalid');
        }
    };

    return (
        <div className="mx-auto max-w-2xl space-y-4 pb-8">
            <div className="mb-2">
                <h1 className="text-3xl font-bold tracking-tight text-[#004502]">{t.settings.title}</h1>
                <p className="mt-1 text-sm text-[#716969]">{t.settings.subtitle}</p>
                <p className="mt-1 text-xs text-[#716969]">Fair Money {version}{version.startsWith('0.') && ' Beta'}</p>
            </div>

            {/* Status banner */}
            {status && (
                <Alert className={status.type === 'success' ? 'rounded-lg border border-green-700/15 bg-green-50 text-green-950' : 'rounded-lg border border-red-700/15 bg-red-50 text-red-950'}>
                    {status.msg}
                </Alert>
            )}

            <Card>
                <CardHeader><CardTitle>{t.pwa.storageTitle}</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                    <p className="text-sm text-[#716969]">{isInstalledApplication() ? t.pwa.installedContext : t.pwa.browserContext}</p>
                    <BrowserGuidance showTransferLink={false} />
                    <p className="text-sm font-medium" role="status">{persistenceStatus === 'best-effort' ? t.pwa.bestEffort : t.pwa[persistenceStatus]}</p>
                    {persistenceStatus !== 'persistent' && persistenceStatus !== 'checking' && (
                        <Button variant="secondary" size="sm" onClick={() => void protectStorage()}>{t.pwa.requestPersistence}</Button>
                    )}
                    <p className="text-sm text-[#716969]">{t.pwa.backupHint}</p>
                </CardContent>
            </Card>

            {/* Identity */}
            <Card className="animate-fade-in">
                <CardHeader><CardTitle>{t.settings.identityTitle}</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                    <div>
                        <Label htmlFor="display-name">{t.settings.displayNameLabel}</Label>
                        {isEditingName ? (
                            <div className="mt-1 flex flex-col gap-2 sm:flex-row">
                                <Input id="display-name"
                                    value={editNameValue}
                                    onChange={e => setEditNameValue(e.target.value)}
                                    disabled={busy}
                                    autoFocus
                                    onKeyDown={e => e.key === 'Enter' && handleSaveName()}
                                />
                                <Button onClick={handleSaveName} disabled={busy || !editNameValue.trim()}>{t.common.save}</Button>
                                <Button variant="ghost" onClick={() => { setIsEditingName(false); setEditNameValue(identity.displayName); }} disabled={busy}>{t.common.cancel}</Button>
                            </div>
                        ) : (
                            <div className="mt-1 flex items-center justify-between gap-3">
                                <div className="font-semibold">{identity.displayName}</div>
                                <Button variant="secondary" size="sm" onClick={() => setIsEditingName(true)}><Pencil className="size-3.5" />{t.groupDetail.renameParticipant}</Button>
                            </div>
                        )}
                    </div>
                    <div>
                        <Label>{t.settings.rootKeyLabel}</Label>
                        <code className="mt-1 block rounded-lg bg-[#f7f9f7] px-3 py-2 text-xs text-[#004502]">
                            {pubkeyShort}
                        </code>
                    </div>
                </CardContent>
            </Card>

            <Card className="mb-4 animate-fade-in">
                <CardHeader>
                    <CardTitle>{t.settings.relayTitle}</CardTitle>
                    <CardDescription>{t.settings.relayDescription}</CardDescription>
                </CardHeader>
                <CardContent>
                    <Label htmlFor="relay-url">{t.settings.relayUrlLabel}</Label>
                    <div className="flex items-center gap-2">
                    <Input
                        id="relay-url"
                        type="url"
                        inputMode="url"
                        value={relayUrl}
                        onChange={(event) => {
                            setRelayUrl(event.target.value);
                            setRelayStatus(null);
                        }}
                        placeholder="wss://relay.example.org/ws"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                    />
                    <Button type="button" onClick={handleSaveRelay}>
                        {t.common.save}
                    </Button>
                    </div>
                    {relayStatus && (
                        <p role="status" className={relayStatus === 'relayInvalid' ? 'mt-2 text-sm text-red-700' : 'mt-2 text-sm'}>
                            {t.settings[relayStatus]}
                        </p>
                    )}
                </CardContent>
            </Card>

            {/* Device */}
            <Card className="animate-fade-in stagger-1">
                <CardHeader><CardTitle>{t.settings.deviceTitle}</CardTitle></CardHeader>
                <CardContent>

                {/* Current Device */}
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <div className="font-semibold">
                            {identity.device.deviceName} <span className="text-xs font-normal text-[#716969]">({t.settings.thisDevice})</span>
                        </div>
                        <code className="text-xs text-[#716969]">{devicePubkeyShort}</code>
                        <div className="text-xs text-[#716969]">{signingSuiteForKey(identity.device.deviceKeyPair.publicKey) === 'ml-dsa-65' ? 'ML-DSA-65' : 'Ed25519'}</div>
                    </div>
                    <span className={`rounded-full px-2 py-1 text-xs font-medium ${currentDeviceRevoked ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                        {currentDeviceRevoked ? t.settings.deviceRevokedLabel : t.common.active}
                    </span>
                </div>

                {!currentDeviceRevoked && signingSuiteForKey(identity.device.deviceKeyPair.publicKey) === 'ed25519' && (
                    <div className="mt-4 space-y-2">
                        <p className="text-sm text-[#716969]">{t.settings.signingUpgradeDescription}</p>
                        <Button variant="secondary" disabled={busy} onClick={() => void handleSigningUpgrade()}>{t.settings.signingUpgradeButton}</Button>
                    </div>
                )}

                {/* Other Devices */}
                {[...authorizedDevices.keys()].some((key) => key !== identity.device.deviceKeyPair.publicKey) && (
                    <>
                        <h4 className="mt-5 mb-2 text-xs font-semibold uppercase tracking-wide text-[#716969]">{t.settings.authorizedDevices}</h4>
                        <div className="space-y-2">
                            {[...authorizedDevices.entries()].filter(([k]) => k !== identity.device.deviceKeyPair.publicKey).map(([key, data]) => (
                                <div key={key} className="flex items-center justify-between gap-3 rounded-lg bg-[#f7f9f7] p-3">
                                    <div className="min-w-0">
                                        <div className="truncate font-medium">{data.name}</div>
                                        <code className="block text-xs text-[#716969]">{shortPublicKey(key)}</code>
                                        <div className="text-xs text-[#716969]">{t.settings.groupAccessCount(data.groups.length)}</div>
                                    </div>
                                    <ConfirmationAction description={t.settings.confirmRevoke} onConfirm={() => handleRevoke(key)} destructive>
                                        <Button variant="secondary" size="sm" className="text-red-700" disabled={busy}>{t.settings.revoke}</Button>
                                    </ConfirmationAction>
                                </div>
                            ))}
                        </div>
                    </>
                )}
                </CardContent>
            </Card>

            {/* Account Transfer */}
            <Card id="identity-transfer" className="animate-fade-in stagger-2 scroll-mt-24">
                <CardHeader><CardTitle>{t.settings.transferTitle}</CardTitle><CardDescription>{t.settings.transferDescription}</CardDescription></CardHeader>
                <CardContent className="space-y-3">
                    {!showExport ? (
                        <Button variant="secondary" className="w-full" onClick={() => { setShowExport(true); setShowImport(false); setStatus(null); }}>
                            <Download className="size-4" />
                            {t.settings.exportButton}
                        </Button>
                    ) : (
                        <div className="space-y-3 rounded-lg bg-[#f7f9f7] p-4">
                            <Label htmlFor="export-password">{t.settings.passwordPrompt}</Label>
                            <Input id="export-password"
                                type="password"
                                value={exportPassword}
                                onChange={e => setExportPassword(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleExport()}
                                autoFocus
                                placeholder="••••••"
                            />
                            <div className="grid grid-cols-2 gap-2">
                                <Button variant="ghost" onClick={() => { setShowExport(false); setExportPassword(''); }}>{t.common.cancel}</Button>
                                <Button onClick={handleExport} disabled={busy}>{busy ? t.settings.exporting : t.settings.exportButton}</Button>
                            </div>
                        </div>
                    )}
                    {!showImport ? (
                        <Button variant="secondary" className="w-full" onClick={() => { setShowImport(true); setShowExport(false); setStatus(null); }}>
                            <Upload className="size-4" />
                            {t.settings.importButton}
                        </Button>
                    ) : (
                        <div className="space-y-3 rounded-lg bg-[#f7f9f7] p-4">
                            <Alert className="rounded-lg border border-amber-700/15">{t.settings.importWarning}</Alert>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".json"
                                onChange={e => setImportFile(e.target.files?.[0] ?? null)}
                                className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[#eef4ef] file:px-3 file:py-2 file:font-medium file:text-[#004502]"
                            />
                            {importFile && (
                                <>
                                    <Label htmlFor="import-password">{t.settings.passwordPrompt}</Label>
                                    <Input id="import-password"
                                        type="password"
                                        value={importPassword}
                                        onChange={e => setImportPassword(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && handleImport()}
                                        placeholder="••••••"
                                    />
                                </>
                            )}
                            <div className="grid grid-cols-2 gap-2">
                                <Button variant="ghost" onClick={() => { setShowImport(false); setImportFile(null); setImportPassword(''); }}>{t.common.cancel}</Button>
                                <Button onClick={handleImport} disabled={!importFile || busy}>{busy ? t.settings.importing : t.settings.importButton}</Button>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Language */}
            <Card className="animate-fade-in stagger-3">
                <CardHeader><CardTitle className="flex items-center gap-2"><Languages className="size-5" />{t.settings.languageTitle}</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-2 gap-2">
                    {supportedLocales.map(l => (
                        <Button
                            key={l}
                            variant={locale === l ? 'default' : 'secondary'}
                            onClick={() => setLocale(l)}
                        >
                            {localeLabels[l]}
                        </Button>
                    ))}
                    {temporaryLocale && <p role="status" className="col-span-2 text-sm">{t.settings.languageTemporary}</p>}
                </CardContent>
            </Card>

            {/* Security */}
            <Card className="animate-fade-in stagger-4">
                <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5" />{t.settings.securityTitle}</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                    {[t.settings.securityIdentity(identityAlgorithm), t.settings.securitySigned, t.settings.securityRelay].map((text, i) => (
                        <div key={i} className="flex gap-3 text-sm text-[#716969]">
                            <KeyRound className="mt-0.5 size-4 shrink-0 text-[#004502]" />
                            <span>{text}</span>
                        </div>
                    ))}
                </CardContent>
            </Card>

            {/* Danger Zone */}
            <Card className="animate-fade-in border-red-200">
                <CardHeader><CardTitle className="text-red-700">{t.settings.dangerZone}</CardTitle><CardDescription>{t.settings.dangerZoneDesc}</CardDescription></CardHeader>
                <CardContent>
                <ConfirmationAction description={t.settings.deleteConfirm} onConfirm={deleteIdentity} destructive>
                    <Button variant="destructive"><Trash2 className="size-4" />{t.settings.deleteAccount}</Button>
                </ConfirmationAction>
                </CardContent>
            </Card>
        </div>
    );
}
