import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { InviteParseError, parseInviteV3 } from '@fair-money/core';
import { InviteJoinError, type InvitePreview } from '../utils/invite-claim';
import { IdentityFileImport } from '../components/IdentityFileImport';
import { BrowserGuidance } from '../components/BrowserGuidance';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { normalizeRelayUrl } from '../platform/RelaySettings';
import { browserLinkReceiver } from '../platform/BrowserLinkReceiver';
import { inviteReference, inviteTokenFromUrl } from '../platform/LinkReceiver';
import { ArrowLeft } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function JoinGroup() {
    const { identity, preferredRelayUrl, prepareInviteV3, claimInviteV3 } = useApp();
    const { t } = useI18n();
    const navigate = useNavigate();
    const [inviteLink, setInviteLink] = useState('');
    const [preview, setPreview] = useState<InvitePreview | null>(null);
    const [selectedParticipantId, setSelectedParticipantId] = useState('');
    const [pending, setPending] = useState<'syncing' | 'joining' | null>(null);
    const [error, setError] = useState('');
    const [importing, setImporting] = useState(false);
    const requestId = useRef<symbol | null>(null);
    const joining = pending !== null;
    const previewHeading = useRef<HTMLHeadingElement>(null);
    const inviteInput = useRef<HTMLInputElement>(null);
    const importButton = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (preview) previewHeading.current?.focus();
    }, [preview]);
    let relayHost: string | undefined;
    try {
        const relay = normalizeRelayUrl(parseInviteV3(inviteReference(inviteLink.trim())).relayUrl);
        if (relay !== preferredRelayUrl) {
            const url = new URL(relay);
            relayHost = url.origin === new URL(preferredRelayUrl).origin ? url.origin + url.pathname : url.origin;
        }
    } catch { /* The submission handler diagnoses incomplete or invalid links. */ }

    const resetInvite = (link?: string) => {
        requestId.current = null;
        if (link !== undefined) setInviteLink(link);
        setPreview(null);
        setSelectedParticipantId('');
        setError('');
        setPending(null);
    };

    useEffect(() => {
        const receive = (url: string) => {
            if (inviteTokenFromUrl(url)) resetInvite(url);
        };
        const initialRequest = Symbol();
        requestId.current = initialRequest;
        void browserLinkReceiver.getInitialUrl().then((url) => {
            if (url && initialRequest === requestId.current) receive(url);
        });
        const unsubscribe = browserLinkReceiver.subscribe(receive);
        return () => {
            requestId.current = null;
            unsubscribe();
        };
    }, []);

    const loadOrClaim = async () => {
        const link = inviteReference(inviteLink.trim());
        if (!link || joining || (preview?.status === 'ready' && !selectedParticipantId)) return;
        const request = Symbol();
        requestId.current = request;
        setPending(preview ? 'joining' : 'syncing');
        setError('');
        try {
            if (!preview) {
                const prepared = await prepareInviteV3(link);
                if (request !== requestId.current) return;
                setPreview(prepared);
                setSelectedParticipantId(prepared.status === 'ready' && prepared.participants.length === 1
                    ? prepared.participants[0].participantId : '');
                return;
            }
            const groupId = await claimInviteV3(link, selectedParticipantId || undefined);
            if (request !== requestId.current) return;
            navigate(`/group/${groupId}`, { replace: true, state: { fromInvite: true } });
        } catch (caught) {
            if (request !== requestId.current) return;
            setPreview(null);
            setSelectedParticipantId('');
            if (caught instanceof InviteParseError) {
                setError(caught.reason === 'missing-key' ? t.joinGroup.missingInviteKey
                    : caught.reason === 'unsupported-version' ? t.joinGroup.unsupportedInviteVersion : t.joinGroup.invalidInvite);
            } else if (caught instanceof InviteJoinError) {
                setError(t.joinGroup[caught.reason]);
            } else {
                setError(t.joinGroup.joinFailed);
            }
        } finally {
            if (request === requestId.current) setPending(null);
        }
    };

    if (importing) return <div className="mx-auto max-w-lg space-y-3">
        <Alert>{t.settings.importWarning}</Alert>
        <IdentityFileImport onCancel={() => {
            setImporting(false);
            requestAnimationFrame(() => importButton.current?.focus());
        }} onImported={() => {
            setImporting(false);
            resetInvite();
            requestAnimationFrame(() => inviteInput.current?.focus());
        }} />
    </div>;

    let action = t.joinGroup.loadInvite;
    if (preview) action = preview.status === 'already-member' ? t.joinGroup.openGroup
        : t.joinGroup.joinButton;
    if (pending) action = t.joinGroup[pending];

    return (
        <div className="mx-auto max-w-lg">
            <Card className="motion-safe:animate-fade-in">
                <CardHeader>
                    <h1 className="text-2xl font-semibold text-ink">{t.joinGroup.title}</h1>
                </CardHeader>
                <CardContent>
                    <form className="space-y-4" onSubmit={(event) => {
                        event.preventDefault();
                        void loadOrClaim();
                    }}>
                        <div className="space-y-2">
                            <Label htmlFor="invite-link">{t.joinGroup.inviteLabel}</Label>
                            <Input
                                ref={inviteInput}
                                id="invite-link"
                                autoFocus
                                type="text"
                                autoComplete="off"
                                autoCapitalize="none"
                                autoCorrect="off"
                                spellCheck={false}
                                value={inviteLink}
                                onChange={(event) => resetInvite(event.target.value)}
                                readOnly={joining}
                                aria-invalid={Boolean(error)}
                                aria-describedby={relayHost ? 'group-relay' : undefined}
                            />
                            {relayHost && (
                                <p id="group-relay" className="text-sm text-muted">
                                    {t.joinGroup.groupRelay} <strong className="break-all">{relayHost}</strong>
                                </p>
                            )}
                        </div>

                        <div className="rounded-lg bg-sage p-3 text-sm">
                            <p className="wrap-anywhere">{t.joinGroup.currentIdentity} <strong>{identity?.displayName}</strong></p>
                            <p className="mt-1 text-muted">{t.joinGroup.identityHint}</p>
                            <Button ref={importButton} type="button" variant="ghost" className="px-0 text-ink underline"
                                disabled={joining} onClick={() => setImporting(true)}>
                                {t.settings.importButton}
                            </Button>
                        </div>

                        {preview && (
                            <section className="space-y-2">
                                <h2 ref={previewHeading} tabIndex={-1} className="wrap-anywhere text-lg font-semibold"
                                    aria-describedby={preview.status === 'ready' && preview.participants.length > 1 ? undefined : 'participant-summary'}>
                                    {preview.groupName}
                                </h2>
                                {preview.status === 'already-member' ? (
                                    <p id="participant-summary" className="wrap-anywhere">{t.joinGroup.alreadyMember} <strong>{preview.participant.displayName}</strong></p>
                                ) : preview.participants.length === 1 ? (
                                    <p id="participant-summary" className="wrap-anywhere">{t.joinGroup.invitedAs} <strong>{preview.participants[0].displayName}</strong></p>
                                ) : (
                                    <div className="space-y-2">
                                        <Label htmlFor="participant-choice">{t.joinGroup.chooseParticipant}</Label>
                                        <Select id="participant-choice" disabled={joining} required value={selectedParticipantId}
                                            onChange={event => setSelectedParticipantId(event.target.value)}>
                                            <option value="">{t.joinGroup.chooseParticipantPlaceholder}</option>
                                            {preview.participants.map(participant => (
                                                <option key={participant.participantId} value={participant.participantId}>
                                                    {participant.displayName}
                                                </option>
                                            ))}
                                        </Select>
                                    </div>
                                )}
                            </section>
                        )}

                        <span role="status" className="sr-only">{pending ? action : ''}</span>
                        {error && <Alert className="rounded-lg border border-red-200 bg-red-50 text-left text-red-700">{error}</Alert>}
                        <div className="flex flex-col gap-2 sm:flex-row">
                            <Button type="submit" className="flex-1"
                                disabled={!inviteLink.trim() || joining || Boolean(preview?.status === 'ready' && !selectedParticipantId)}>
                                {action}
                            </Button>
                            <Button type="button" variant="ghost" onClick={() => navigate('/dashboard')}>
                                <ArrowLeft className="size-4" aria-hidden="true" />{t.common.cancel}
                            </Button>
                        </div>
                    </form>
                    <div className="mt-4 empty:hidden">
                        <BrowserGuidance joinForm inviteLink={inviteLink} />
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
