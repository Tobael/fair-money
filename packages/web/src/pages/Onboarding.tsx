import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { Footer } from '../components/Footer';
import { postAuthRoute } from '../utils/post-auth-route';
import { BrandLogo } from '../components/Logo';
import { Loader2, ShieldCheck, Smartphone, Upload, UserRoundCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { IdentityFileImport } from '../components/IdentityFileImport';
import { BrowserGuidance } from '../components/BrowserGuidance';
import { applicationHomeUrl, reloadApplication } from '../platform/BrowserPwa';
import { inviteTokenFromUrl } from '../platform/LinkReceiver';

export function Onboarding() {
    const { createIdentity, protectStorage, persistenceWarning } = useApp();
    const { t } = useI18n();
    const navigate = useNavigate();
    const { pathname, search, hash } = useLocation();
    const [name, setName] = useState('');
    const [step, setStep] = useState<'welcome' | 'name' | 'creating' | 'importing'>('welcome');
    const [creationFailed, setCreationFailed] = useState(false);
    const invitationUrl = new URL(applicationHomeUrl()).origin + pathname + search + hash;
    const inviteLink = inviteTokenFromUrl(invitationUrl) ? invitationUrl : undefined;
    const guidance = <BrowserGuidance inviteLink={inviteLink} />;

    const finishOnboarding = () => navigate(postAuthRoute(pathname, search, hash), { replace: true });

    const handleCreate = async () => {
        const displayName = name.trim();
        if (!displayName || step !== 'name') return;
        void protectStorage();
        setStep('creating');
        try {
            await createIdentity(displayName);
            finishOnboarding();
        } catch {
            setCreationFailed(true);
            setStep('name');
        }
    };

    return (
        <div className="flex min-h-dvh flex-col bg-linear-to-b from-sage via-paper to-paper">
            <main className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-8 sm:px-6">
            <div className="w-full animate-slide-up">
                {persistenceWarning ? (
                    <Card>
                        <CardHeader><CardTitle>{t.pwa.storageTitle}</CardTitle><CardDescription>{t.pwa.storageOpenFailed}</CardDescription></CardHeader>
                        <CardContent className="space-y-4">
                            {guidance}
                            <Button onClick={reloadApplication}>{t.pwa.reload}</Button>
                        </CardContent>
                    </Card>
                ) : step === 'welcome' && (
                    <Card>
                        <CardHeader className="items-center text-center">
                            <BrandLogo size={64} />
                            <CardTitle className="text-3xl normal-case tracking-tight text-ink">Fair Money</CardTitle>
                            <CardDescription className="max-w-sm">{t.onboarding.tagline}<br />{t.onboarding.taglineSub}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            {guidance}
                            <Button size="lg" className="w-full" onClick={() => setStep('name')}>
                                {t.onboarding.getStarted}
                            </Button>
                            <p className="text-sm text-muted">{t.pwa.existingIdentityHint}</p>
                            <Button variant="secondary" className="w-full" onClick={() => setStep('importing')}><Upload className="size-4 shrink-0" />{t.settings.importButton}</Button>
                            <div className="grid gap-2 sm:grid-cols-3">
                                {([
                                    [ShieldCheck, t.onboarding.featureEncrypted],
                                    [Smartphone, t.onboarding.featureDevice],
                                    [UserRoundCheck, t.onboarding.featureNoAccount],
                                ] as const).map(([Icon, text]) => (
                                    <div key={text} className="flex items-center gap-3 rounded-xl bg-sage p-3 first:bg-limewash last:bg-gold/35 sm:flex-col sm:text-center">
                                        <Icon className="size-5 shrink-0 text-ink" />
                                        <span className="text-sm text-muted">{text}</span>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                )}

                {step === 'name' && (
                    <Card>
                        <CardHeader><CardTitle className="text-2xl normal-case tracking-normal text-ink">{t.onboarding.whatsYourName}</CardTitle><CardDescription>{t.onboarding.nameSubtitle}</CardDescription></CardHeader>
                        <CardContent className="space-y-5">
                            <div>
                                <Label htmlFor="onboarding-name">{t.settings.displayNameLabel}</Label>
                                <Input id="onboarding-name"
                                    type="text"
                                    value={name}
                                    onChange={(event) => {
                                        setName(event.target.value);
                                        setCreationFailed(false);
                                    }}
                                    onKeyDown={e => e.key === 'Enter' && handleCreate()}
                                    autoFocus
                                />
                            </div>
                            {creationFailed && <p role="alert" className="text-sm text-red-700">{t.onboarding.createIdentityFailed}</p>}
                            <div className="flex gap-2">
                                <Button variant="ghost" onClick={() => setStep('welcome')}>
                                    {t.common.back}
                                </Button>
                                <Button
                                    size="lg"
                                    className="flex-1"
                                    onClick={handleCreate}
                                    disabled={!name.trim()}
                                >
                                    {t.onboarding.createIdentity}
                                </Button>
                            </div>
                            <p className="text-center text-xs leading-relaxed text-gray-400">{t.onboarding.keyHint}</p>
                        </CardContent>
                    </Card>
                )}

                {step === 'creating' && (
                    <Card><CardContent className="flex flex-col items-center gap-3 py-12 text-center"><Loader2 className="size-10 animate-spin text-ink" /><h2 className="text-xl font-semibold">{t.onboarding.generatingTitle}</h2><p className="text-sm text-muted">{t.onboarding.generatingSub}</p></CardContent></Card>
                )}
                {step === 'importing' && <IdentityFileImport onCancel={() => setStep('welcome')} onImported={finishOnboarding} />}
            </div>
            </main>
            <Footer />
        </div>
    );
}
