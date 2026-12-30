import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { documentationUrl } from '../lib/project';
import { Footer } from '../components/Footer';
import { postAuthRoute } from '../utils/post-auth-route';
import { BrandLogo } from '../components/Logo';
import { Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { IdentityFileImport } from '../components/IdentityFileImport';
import { BrowserGuidance } from '../components/BrowserGuidance';
import { applicationHomeUrl, reloadApplication } from '../platform/BrowserPwa';
import { inviteTokenFromUrl } from '../platform/LinkReceiver';

export function Onboarding() {
    const { createIdentity, protectStorage, persistenceWarning } = useApp();
    const { t, locale } = useI18n();
    const navigate = useNavigate();
    const { pathname, search, hash } = useLocation();
    const [name, setName] = useState('');
    const [step, setStep] = useState<'welcome' | 'name' | 'creating' | 'importing'>('welcome');
    const startButton = useRef<HTMLButtonElement>(null);
    const importButton = useRef<HTMLButtonElement>(null);
    const nameInput = useRef<HTMLInputElement>(null);
    const [creationFailed, setCreationFailed] = useState(false);
    const invitationUrl = new URL(applicationHomeUrl()).origin + pathname + search + hash;
    const inviteLink = inviteTokenFromUrl(invitationUrl) ? invitationUrl : undefined;
    const guidance = <BrowserGuidance inviteLink={inviteLink} />;

    useEffect(() => {
        if (step === 'name') nameInput.current?.focus();
    }, [step]);

    const backToWelcome = () => {
        const target = step === 'importing' ? importButton : startButton;
        setStep('welcome');
        requestAnimationFrame(() => target.current?.focus());
    };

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
            <div className="w-full min-w-0 motion-safe:animate-slide-up">
                {persistenceWarning ? (
                    <Card>
                        <CardHeader><h1 className="text-xl font-semibold">{t.pwa.storageTitle}</h1><CardDescription>{t.pwa.storageOpenFailed}</CardDescription></CardHeader>
                        <CardContent className="space-y-4">
                            {guidance}
                            <Button onClick={reloadApplication}>{t.pwa.reload}</Button>
                        </CardContent>
                    </Card>
                ) : step === 'welcome' && (
                    <Card>
                        <CardHeader className="items-center text-center">
                            <BrandLogo size={64} />
                            <h1 className="text-3xl font-semibold tracking-tight text-ink">Fair Money</h1>
                            <CardDescription className="max-w-sm">{t.onboarding.tagline}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            {inviteLink && guidance}
                            <div className="flex flex-wrap gap-3">
                                <Button ref={startButton} size="lg" className="flex-1 whitespace-nowrap px-3" onClick={() => setStep('name')}>
                                    {t.onboarding.getStarted}
                                </Button>
                                <Button asChild size="lg" variant="secondary" className="flex-1 whitespace-nowrap px-3">
                                    <a href={documentationUrl(locale)} target="_blank" rel="noreferrer">
                                        {t.onboarding.howItWorks}
                                    </a>
                                </Button>
                            </div>
                            <p className="text-sm text-muted">{t.pwa.existingIdentityHint}</p>
                            <Button ref={importButton} variant="secondary" className="w-full" onClick={() => setStep('importing')}><Upload className="size-4 shrink-0" />{t.settings.importButton}</Button>
                            <Button asChild variant="ghost" className="w-full">
                                <Link to="/transfer">{t.settings.qrReceive}</Link>
                            </Button>
                            {!inviteLink && guidance}
                        </CardContent>
                    </Card>
                )}

                {step === 'name' && (
                    <Card>
                        <CardHeader>
                            <h1 className="text-2xl font-semibold text-ink">{t.onboarding.createIdentity}</h1>
                            <CardDescription id="name-hint">{t.onboarding.nameSubtitle}</CardDescription>
                        </CardHeader>
                        <form className="space-y-4" onSubmit={(event) => {
                            event.preventDefault();
                            void handleCreate();
                        }}>
                            <div>
                                <Label htmlFor="onboarding-name">{t.settings.displayNameLabel}</Label>
                                <Input ref={nameInput} id="onboarding-name"
                                    type="text"
                                    autoComplete="nickname"
                                    aria-describedby="name-hint"
                                    required
                                    value={name}
                                    onChange={(event) => {
                                        setName(event.target.value);
                                        setCreationFailed(false);
                                    }}
                                />
                            </div>
                            {creationFailed && <p role="alert" className="text-sm text-red-700">{t.onboarding.createIdentityFailed}</p>}
                            <p className="text-sm text-muted">{t.onboarding.keyHint}</p>
                            <div className="flex flex-col gap-2 sm:flex-row">
                                <Button type="submit" size="lg" className="flex-1" disabled={!name.trim()}>
                                    {t.onboarding.createIdentity}
                                </Button>
                                <Button type="button" variant="ghost" onClick={backToWelcome}>
                                    {t.common.back}
                                </Button>
                            </div>
                        </form>
                    </Card>
                )}

                <span role="status" className="sr-only">{step === 'creating' ? t.onboarding.generatingTitle : ''}</span>
                {step === 'creating' && (
                    <Card>
                        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                            <Loader2 aria-hidden="true" className="size-10 motion-safe:animate-spin text-ink" />
                            <h1 className="text-xl font-semibold">{t.onboarding.generatingTitle}</h1>
                        </CardContent>
                    </Card>
                )}
                {step === 'importing' && <IdentityFileImport onCancel={backToWelcome} onImported={finishOnboarding} />}
            </div>
            </main>
            <Footer />
        </div>
    );
}
