import { useEffect, useRef, useState } from 'react';
import { Camera, RotateCcw, Upload } from 'lucide-react';
import { useI18n } from '../i18n';
import { parseReceipt, type Receipt } from '../utils/receipt';
import { Button } from './ui/button';
import { Alert } from './ui/alert';

export function ReceiptCapture({ currency, onApply }: {
    currency: string;
    onApply: (receipt: Receipt) => void;
}) {
    const { locale, t } = useI18n();
    const de = locale === 'de';
    const camera = useRef<HTMLInputElement>(null);
    const picker = useRef<HTMLInputElement>(null);
    const active = useRef<AbortController | null>(null);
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
        setBusy(true);
        const deadline = window.setTimeout(() => {
            if (controller.signal.aborted) return;
            controller.abort();
            setBusy(false);
            setFailed(true);
        }, 45000);
        try {
            const { readReceipt } = await import('../platform/BrowserReceipt');
            const text = await readReceipt(file, controller.signal);
            if (controller.signal.aborted) return;
            const result = parseReceipt(text, currency);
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
            {busy && <div className="flex items-center justify-between gap-2">
                <p role="status">{de ? 'Beleg wird lokal gelesen …' : 'Reading receipt on this device…'}</p>
                <Button type="button" variant="ghost" size="sm" onClick={clear}>{t.common.cancel}</Button>
            </div>}
            {failed && <Alert>{de ? 'Beleg nicht lesbar. Wähle ein scharfes Foto bis 15 MB oder trage die Daten manuell ein.'
                : 'Could not read the receipt. Try a clear photo up to 15 MB or enter the details manually.'}</Alert>}
            {receipt && <section className="space-y-2 rounded-lg border border-rule bg-sage p-3">
                <p role="status" className="font-semibold">{de ? 'Erkannte Angaben prüfen' : 'Review detected details'}</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                    {receipt.description && <><dt>{t.addExpense.descriptionLabel}</dt><dd className="break-words">{receipt.description}</dd></>}
                    {receipt.date && <><dt>{t.addExpense.date}</dt><dd>{receipt.date}</dd></>}
                    {receipt.amount && <><dt>{t.addExpense.amountLabel}</dt><dd>{receipt.amount} {receipt.currency ?? currency}</dd></>}
                    {!receipt.amount && receipt.currency && <><dt>{t.addExpense.currencyLabel}</dt><dd>{receipt.currency}</dd></>}
                </dl>
                {!receipt.amount && <p>{de ? 'Kein eindeutiger Gesamtbetrag. Bitte manuell eingeben.' : 'No clear total. Enter it manually.'}</p>}
                {receipt.amount && !receipt.currency && <p>{de ? 'Währung prüfen' : 'Check the currency'}</p>}
                <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" onClick={() => { onApply(receipt); clear(); }}>
                        {de ? 'Übernehmen' : 'Apply'}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={clear}>
                        <RotateCcw className="size-4" />{de ? 'Verwerfen' : 'Discard'}
                    </Button>
                </div>
            </section>}
        </div>
    );
}
