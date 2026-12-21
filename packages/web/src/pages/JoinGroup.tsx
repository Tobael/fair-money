import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { InviteParseError } from '@splitledger/core';
import { InviteJoinError, type InvitePreview } from '../utils/invite-claim';
import { IdentityFileImport } from '../components/IdentityFileImport';
import { BrowserGuidance } from '../components/BrowserGuidance';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { browserLinkReceiver } from '../platform/BrowserLinkReceiver';
import { inviteReference, inviteTokenFromUrl } from '../platform/LinkReceiver';
import { ArrowLeft, LogIn } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function JoinGroup() {
    const { identity, prepareInviteV2, claimInviteV2 } = useApp();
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
                const prepared = await prepareInviteV2(link);
                if (request !== requestId.current) return;
                setPreview(prepared);
                setSelectedParticipantId(prepared.status === 'ready' && prepared.participants.length === 1
                    ? prepared.participants[0].participantId : '');
                return;
            }
            const groupId = await claimInviteV2(link, selectedParticipantId || undefined);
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
        <IdentityFileImport onCancel={() => setImporting(false)} onImported={() => {
            setImporting(false);
            resetInvite();
        }} />
    </div>;

    let action = t.joinGroup.loadInvite;
    if (preview) action = preview.status === 'already-member' ? t.joinGroup.openGroup : t.joinGroup.joinButton;
    if (pending) action = t.joinGroup[pending];

    return (
        <div className="mx-auto max-w-lg">
            <Card className="animate-fade-in">
                <CardHeader>
                    <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-[#004502]/10"><LogIn className="size-5" /></div>
                    <CardTitle className="text-2xl normal-case tracking-normal text-[#004502]">{t.joinGroup.title}</CardTitle>
                    <CardDescription>{t.joinGroup.subtitle}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                <div>
                    <Label htmlFor="invite-link">{t.joinGroup.inviteLabel}</Label>
                    <Input
                        id="invite-link"
                        type="text"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder={t.joinGroup.invitePlaceholder}
                        value={inviteLink}
                        onChange={(event) => resetInvite(event.target.value)}
                        disabled={joining}
                    />
                    <BrowserGuidance joinForm inviteLink={inviteLink} />
                </div>
                <div className="rounded-lg bg-[#004502]/5 p-3 text-sm">
                    <p>{t.joinGroup.currentIdentity} <strong>{identity?.displayName}</strong></p>
                    <p className="mt-1 text-xs text-[#716969]">{t.joinGroup.identityHint}</p>
                    <Button variant="ghost" size="sm" disabled={joining} onClick={() => setImporting(true)}>{t.settings.importButton}</Button>
                </div>

                {preview && <p className="text-sm font-semibold">{preview.groupName}</p>}
                {preview?.status === 'already-member' && (
                    <Alert>{t.joinGroup.alreadyMember} <strong>{preview.participant.displayName}</strong></Alert>
                )}
                {preview?.status === 'ready' && preview.participants.length === 1 && (
                    <div>
                        <Label>{t.joinGroup.invitedAs}</Label>
                        <div className="rounded-lg bg-[#004502]/5 px-3 py-2 font-medium">{preview.participants[0].displayName}</div>
                    </div>
                )}
                {preview?.status === 'ready' && preview.participants.length > 1 && (
                    <div>
                        <Label htmlFor="participant-choice">{t.joinGroup.chooseParticipant}</Label>
                        <select id="participant-choice" disabled={joining} className="h-10 w-full rounded-lg border border-[#004502]/15 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-[#004502]/30" value={selectedParticipantId} onChange={(event) => setSelectedParticipantId(event.target.value)}>
                            <option value="">{t.joinGroup.chooseParticipantPlaceholder}</option>
                            {preview.participants.map((participant) => <option key={participant.participantId} value={participant.participantId}>{participant.displayName}</option>)}
                        </select>
                    </div>
                )}

                {error && <Alert className="rounded-lg border border-red-200 bg-red-50 text-left text-red-700">{error}</Alert>}

                <div className="flex gap-2">
                    <Button variant="ghost" onClick={() => navigate('/dashboard')}><ArrowLeft className="size-4" />{t.common.cancel}</Button>
                    <Button
                        className="flex-1"
                        onClick={() => void loadOrClaim()}
                        disabled={!inviteLink.trim() || joining || Boolean(preview?.status === 'ready' && !selectedParticipantId)}
                    >
                        {action}
                    </Button>
                </div>
                </CardContent>
            </Card>
        </div>
    );
}
