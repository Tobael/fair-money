import { useEffect, useId, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useI18n } from '../i18n';
import { BrowserTextSharing } from '../platform/BrowserTextSharing';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Input } from './ui/input';

const sharing = new BrowserTextSharing();

type InviteCopyProps = {
    link: string;
    primary?: boolean;
    field: 'always' | 'on-error' | 'external';
};

export function InviteCopy({ link, field, primary = false }: InviteCopyProps) {
    const id = useId();
    const { t } = useI18n();
    const [result, setResult] = useState<{ link: string; status: 'copied' | 'failed' } | null>(null);
    const status = result?.link === link ? result.status : 'idle';
    const label = status === 'copied' ? t.joinGroup.copied : t.groupDetail.copyInvite;
    const Icon = status === 'copied' ? Check : Copy;
    const variant = primary ? 'default' : field === 'on-error' ? 'secondary' : 'ghost';
    const showField = field === 'always' || (field === 'on-error' && status === 'failed');

    useEffect(() => {
        if (result?.status !== 'copied') return;
        const timer = setTimeout(() => setResult(null), 2500);
        return () => clearTimeout(timer);
    }, [result]);

    const copy = async () => {
        try {
            await sharing.copy(link);
            setResult({ link, status: 'copied' });
        } catch {
            setResult({ link, status: 'failed' });
        }
    };

    return (
        <div className="space-y-1">
            {showField && <Label htmlFor={id}>{t.groupDetail.inviteLinkTitle}</Label>}
            <div className="flex items-center gap-2">
                {showField && (
                    <Input id={id} readOnly value={link}
                        onFocus={(event) => event.currentTarget.select()} />
                )}
                <Button type="button" variant={variant} size={showField ? 'icon' : 'default'}
                    className={primary && !showField ? 'w-full' : 'shrink-0'} title={label} aria-label={label}
                    onClick={() => void copy()}>
                    <Icon className="size-4" />
                    <span aria-live="polite" className={showField ? 'sr-only' : undefined}>{label}</span>
                </Button>
            </div>
            {status === 'failed' && <p role="alert" className="text-xs text-red-700">{t.joinGroup.copyFailed}</p>}
        </div>
    );
}
