import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { documentationUrl } from '../lib/project';
import { Footer } from '../components/Footer';
import { postAuthRoute } from '../utils/post-auth-route';
import { BrandLogo } from '../components/Logo';
import { Alert } from '@/components/ui/alert';
import { browserPreferences, savePreference } from '../platform/BrowserPreferences';
import { LanguageSelect } from '../components/LanguageSelect';
import { ReceiptArtwork } from '../components/ReceiptArtwork';
import { DotPattern } from '@/components/ui/dot-pattern';
import { ArrowRight, ArrowUpRight, Loader2, QrCode, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { IdentityFileImport } from '../components/IdentityFileImport';
import { BrowserGuidance } from '../components/BrowserGuidance';
import { applicationHomeUrl, reloadApplication } from '../platform/BrowserPwa';
import { inviteTokenFromUrl } from '../platform/LinkReceiver';

function CutoverNotice() {
  const { locale } = useI18n();
  const key = 'fair-money:cutover-v3-dismissed';
  const [dismissed, setDismissed] = useState(() => {
    try { return browserPreferences.getItem(key) === 'true'; }
    catch { return false; }
  });
  if (dismissed) return null;
  return (
    <Alert role="status" className="mx-auto max-w-3xl rounded-xl border border-rule bg-surface px-4 text-left text-xs leading-relaxed text-muted">
      <Button type="button" className="float-right" variant="ghost" size="icon"
        aria-label={locale === 'de' ? 'Hinweis schließen' : 'Dismiss protocol notice'}
        onClick={() => {
          savePreference(browserPreferences, key, 'true');
          setDismissed(true);
        }}>
        <X aria-hidden="true" />
      </Button>
      <strong>{locale === 'de' ? 'Fair Money verwendet jetzt Protokoll v3.' : 'Fair Money now uses protocol v3.'}</strong>{' '}
      {locale === 'de'
        ? 'Bisherige Identitäten, Gruppen und Einladungen gehören zum abgelösten Protokoll. Erstelle eine neue Identität oder importiere eine v3-Sicherung.'
        : 'Previous identities, groups and invitations belong to the retired protocol. Create a new identity or import a v3 backup.'}{' '}
      <a className="font-medium underline" href="https://github.com/Tobael/fair-money/issues/1">{locale === 'de' ? 'Details zur Umstellung' : 'Cutover details'}</a>
    </Alert>
  );
}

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
        <div className="flex min-h-dvh flex-col">
            <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
                <div className="flex items-center gap-2 font-bold"><BrandLogo size={36} />Fair Money</div>
                <LanguageSelect />
            </header>
            <main className={`mx-auto flex w-full flex-1 items-center px-4 py-3 sm:px-6 sm:py-8 ${step === 'welcome' && !persistenceWarning ? 'max-w-5xl' : 'max-w-lg'}`}>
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
                    <Card className="overflow-hidden rounded-3xl p-0 shadow-xl shadow-ink/8 sm:p-0 md:grid md:grid-cols-2">
                        <div className="relative isolate flex flex-col justify-center overflow-hidden bg-linear-to-br from-forest to-ink p-6 text-white sm:p-9 lg:p-12">
                            <DotPattern />
                            <ReceiptArtwork className="relative mx-auto mb-2 w-36 motion-safe:animate-slide-up sm:w-48 md:mb-6 md:w-72" />
                            <h1 className="relative text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">{t.onboarding.headline}</h1>
                            <p className="relative mt-3 max-w-sm text-sm leading-relaxed text-limewash sm:text-base">{t.onboarding.tagline}</p>
                        </div>
                        <CardContent className="flex min-w-0 flex-col justify-center gap-5 p-5 sm:p-9 lg:p-12">
                            {inviteLink && guidance}
                            <div className="space-y-2">
                                <Button ref={startButton} size="lg" className="w-full" onClick={() => setStep('name')}>
                                    {t.onboarding.getStarted}<ArrowRight className="size-5" />
                                </Button>
                                <Button asChild variant="ghost" className="w-full">
                                    <a href={documentationUrl(locale)} target="_blank" rel="noreferrer">
                                        {t.onboarding.howItWorks}<ArrowUpRight className="size-4" />
                                    </a>
                                </Button>
                            </div>
                            <div className="space-y-3 border-t border-rule pt-5">
                                <p className="text-sm text-muted">{t.pwa.existingIdentityHint}</p>
                                <Button ref={importButton} variant="secondary" className="w-full" onClick={() => setStep('importing')}><Upload className="size-4" />{t.settings.importButton}</Button>
                                <Button asChild variant="ghost" className="w-full">
                                    <Link to="/transfer"><QrCode className="size-4" />{t.settings.qrReceive}</Link>
                                </Button>
                            </div>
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
            <div className="px-4 pb-5"><CutoverNotice /></div>
            <Footer />
        </div>
    );
}
