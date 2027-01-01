import { toast } from 'sonner';
import { useId, useState } from 'react';
import { Copy } from 'lucide-react';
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
    const [failedLink, setFailedLink] = useState<string>();
    const failed = failedLink === link;
    const label = t.groupDetail.copyInvite;
    const variant = primary ? 'default' : field === 'on-error' ? 'secondary' : 'ghost';
    const showField = field === 'always' || (field === 'on-error' && failed);

    const copy = async () => {
        try {
            await sharing.copy(link);
            setFailedLink(undefined);
            toast.success(t.joinGroup.copied);
        } catch {
            setFailedLink(link);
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
                    <Copy className="size-4" />
                    <span className={showField ? 'sr-only' : undefined}>{label}</span>
                </Button>
            </div>
            {failed && <p role="alert" className="text-xs text-red-700">{t.joinGroup.copyFailed}</p>}
        </div>
    );
}
