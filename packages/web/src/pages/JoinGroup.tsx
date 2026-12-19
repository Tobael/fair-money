import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { InviteParseError } from '@splitledger/core';
import { InviteJoinError, type InvitePreview } from '../utils/invite-claim';
import { IdentityFileImport } from '../components/IdentityFileImport';
import { BrowserTextSharing } from '../platform/BrowserTextSharing';
import { isInstalledApplication } from '../platform/BrowserPwa';

import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { browserLinkReceiver } from '../platform/BrowserLinkReceiver';
import { inviteTokenFromUrl } from '../platform/LinkReceiver';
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
    const [preview, setPreview] = useState<(InvitePreview & { link: string }) | null>(null);
    const [selectedParticipantId, setSelectedParticipantId] = useState('');
    const [joining, setJoining] = useState(false);
    const [status, setStatus] = useState('');
    const [error, setError] = useState('');
    const [importing, setImporting] = useState(false);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        const receive = (url: string) => {
            const token = inviteTokenFromUrl(url);
            if (token) {
                setInviteLink(new URL(url).pathname.startsWith('/invite/') ? url : token);
                setPreview(null);
                setSelectedParticipantId('');
                setError('');
                setCopied(false);
            }
        };
        void browserLinkReceiver.getInitialUrl().then((url) => {
            if (url) receive(url);
        });
        return browserLinkReceiver.subscribe(receive);
    }, []);

    const loadOrClaim = async () => {
        const link = inviteLink.trim();
        if (!link) return;
        setJoining(true);
        setError('');
        try {
            if (!preview || preview.link !== link) {
                setStatus(t.joinGroup.syncing);
                const prepared = await prepareInviteV2(link);
                setPreview({ ...prepared, link });
                setSelectedParticipantId(prepared.status === 'ready' && prepared.participants.length === 1
                    ? prepared.participants[0].participantId : '');
                return;
            }
            if (preview.status === 'ready' && !selectedParticipantId) return;
            setStatus(t.joinGroup.joining);
            const groupId = await claimInviteV2(
                preview.link,
                selectedParticipantId || undefined,
            );
            navigate(`/group/${groupId}`, { replace: true, state: { fromInvite: true } });
        } catch (caught) {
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
            setJoining(false);
            setStatus('');
        }
    };

    const copyLink = async () => {
        try {
            await new BrowserTextSharing().copy(inviteLink);
            setCopied(true);
        } catch {
            setError(t.joinGroup.copyFailed);
        }
    };

    if (importing) return <div className="mx-auto max-w-lg space-y-3">
        <Alert>{t.settings.importWarning}</Alert>
        <IdentityFileImport onCancel={() => setImporting(false)} onImported={() => {
            setImporting(false);
            setPreview(null);
            setSelectedParticipantId('');
            setError('');
        }} />
    </div>;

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
                    <Label>{t.joinGroup.inviteLabel}</Label>
                    <Input
                        type="text"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder={t.joinGroup.invitePlaceholder}
                        value={inviteLink}
                        onChange={(event) => {
                            setInviteLink(event.target.value);
                            setPreview(null);
                            setSelectedParticipantId('');
                            setError('');
                            setCopied(false);
                        }}
                        disabled={joining}
                    />
                    {inviteLink && <Button variant="ghost" size="sm" onClick={() => void copyLink()}>{copied ? t.joinGroup.copied : t.groupDetail.copyInvite}</Button>}
                    {!isInstalledApplication() && <p className="text-xs leading-relaxed text-[#716969]">{t.joinGroup.installedAppHint}</p>}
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
                        {joining ? (status || t.joinGroup.joining) : preview?.status === 'already-member' ? t.joinGroup.openGroup : preview ? t.joinGroup.joinButton : t.joinGroup.loadInvite}
                    </Button>
                </div>
                </CardContent>
            </Card>
        </div>
    );
}
