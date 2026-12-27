import { useEffect, useRef, useState } from 'react';
import { Camera, RotateCcw, Upload } from 'lucide-react';
import { useI18n } from '../i18n';
import { itemAmount, type Receipt } from '../utils/receipt';
import { ReceiptItems, type ReceiptMember } from './ReceiptItems';
import { Button } from './ui/button';
import { Alert } from './ui/alert';
import { Input } from './ui/input';
import { precision } from '../utils/money';

export function ReceiptCapture({ currency, members, onApply }: {
    members: ReceiptMember[];
    currency: string;
    onApply: (receipt: Receipt) => void;
}) {
    const { locale, t } = useI18n();
    const de = locale === 'de';
    const camera = useRef<HTMLInputElement>(null);
    const picker = useRef<HTMLInputElement>(null);
    const active = useRef<AbortController | null>(null);
    const [progress, setProgress] = useState(0);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    const [receipt, setReceipt] = useState<Receipt>();
    useEffect(() => () => active.current?.abort(), []);

    function clear() {
        active.current?.abort();
        active.current = null;
        setReceipt(undefined);
        setBusy(false);
        setFailed(false);
    }

    async function scan(file?: File) {
        if (!file) return;
        clear();
        const controller = new AbortController();
        active.current = controller;
        setProgress(0);
        setBusy(true);
        const deadline = window.setTimeout(() => {
            if (controller.signal.aborted) return;
            controller.abort();
            setBusy(false);
            setFailed(true);
        }, 90000);
        try {
            const { readReceipt } = await import('../platform/BrowserReceipt');
            const result = await readReceipt(file, controller.signal, currency, value => setProgress(old => Math.max(old, value)));
            if (controller.signal.aborted) return;
            if (Object.values(result).some(Boolean)) setReceipt(result);
            else setFailed(true);
        } catch {
            if (!controller.signal.aborted) setFailed(true);
        } finally {
            window.clearTimeout(deadline);
            if (!controller.signal.aborted) {
                active.current = null;
                setBusy(false);
            }
        }
    }

    function apply(value: Receipt) {
        onApply(value);
        clear();
    }

    const choose = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        void scan(file);
    };
    const types = 'image/jpeg,image/png,image/webp,image/heic,image/heif';
    return (
        <div className="space-y-2 text-sm">
            <div className="flex flex-wrap gap-2">
                <input ref={camera} hidden type="file" accept="image/*" capture="environment" onChange={choose} />
                <input ref={picker} hidden type="file" accept={types} onChange={choose} />
                <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => camera.current?.click()}>
                    <Camera className="size-4" />{de ? 'Beleg fotografieren' : 'Take receipt photo'}
                </Button>
                <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => picker.current?.click()}>
                    <Upload className="size-4" />{de ? 'Bild wählen' : 'Choose image'}
                </Button>
            </div>
            {busy && <div className="flex items-center justify-between gap-2 rounded-xl bg-sage px-3 py-2">
                <div className="flex-1">
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-semibold">
                        <span role="status">{de ? 'Beleg wird lokal gelesen' : 'Reading receipt on this device'}</span>
                        <span className="tabular-nums">{progress} %</span>
                    </div>
                    <progress className="receipt-progress" aria-label={de ? 'Scanfortschritt' : 'Scan progress'}
                        value={progress} max={100} />
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={clear}>{t.common.cancel}</Button>
            </div>}
            {failed && <Alert>{de ? 'Beleg nicht lesbar. Wähle ein scharfes Foto bis 15 MB oder trage die Daten manuell ein.'
                : 'Could not read the receipt. Try a clear photo up to 15 MB or enter the details manually.'}</Alert>}
            {receipt && <section className="overflow-hidden rounded-xl border border-rule bg-white">
                <div className="bg-sage px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <p role="status" className="font-semibold">{de ? 'Erkannte Angaben prüfen' : 'Review detected details'}</p>
                        <Button type="button" size="sm" variant="ghost" onClick={clear}>
                            <RotateCcw className="size-4" />{de ? 'Verwerfen' : 'Discard'}
                        </Button>
                    </div>
                    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1">
                        {receipt.description && <><dt>{t.addExpense.descriptionLabel}</dt><dd className="break-words">{receipt.description}</dd></>}
                        {receipt.date && <><dt>{t.addExpense.date}</dt><dd>{receipt.date}</dd></>}
                        <dt className="self-center">{de ? 'Gesamtbetrag' : 'Total'}</dt>
                        <dd className="flex items-center justify-end gap-2">
                            <Input className="h-10 max-w-32 text-right text-lg font-bold tabular-nums" aria-label={de ? 'Gesamtbetrag' : 'Total'} inputMode="decimal" maxLength={14}
                                value={receipt.amount ?? ''} onChange={event => setReceipt({ ...receipt, amount: event.target.value })} />
                            {receipt.currency ?? currency}
                        </dd>
                    </dl>
                    {!receipt.amount && <p>{de ? 'Kein eindeutiger Gesamtbetrag. Bitte manuell eingeben.' : 'No clear total. Enter it manually.'}</p>}
                    {receipt.amount && !receipt.currency && <p className="text-right text-xs text-muted">{de ? 'Währung prüfen' : 'Check the currency'}</p>}
                </div>
                {receipt.items && <ReceiptItems receipt={receipt} currency={currency} members={members} apply={apply} />}
                <div className="p-3">
                    <Button type="button" size="sm" className="w-full" variant={receipt.items ? 'ghost' : 'default'}
                        disabled={!!receipt.items && !(itemAmount(receipt.amount ?? '', precision(receipt.currency ?? currency)) > 0)}
                        onClick={() => apply(receipt)}>
                        {receipt.items ? (de ? 'Gesamtbetrag übernehmen' : 'Apply total') : (de ? 'Übernehmen' : 'Apply')}
                    </Button>
                </div>
            </section>}
        </div>
    );
}
