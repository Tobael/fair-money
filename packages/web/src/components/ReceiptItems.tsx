import { useState } from 'react';
import { MAX_AMOUNT_MINOR_UNITS_V3 } from '@fair-money/core';
import { Plus, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { equalParticipantSplits } from '../utils/expense-splits';
import { decimal, formatMoney, precision } from '../utils/money';
import { itemAmount, type Receipt } from '../utils/receipt';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { Input, Select } from './ui/input';

export type ReceiptMember = { participantId: string; displayName: string };

export function ReceiptItems({ receipt, currency, members, apply }: {
    receipt: Receipt;
    currency: string;
    members: ReceiptMember[];
    apply: (receipt: Receipt) => void;
}) {
    const { locale } = useI18n();
    const de = locale === 'de';
    const unit = receipt.currency ?? currency;
    const digits = precision(unit);
    const [rows, setRows] = useState(() => (receipt.items ?? []).map(item => ({ ...item, selected: true, owner: '' })));
    const selected = rows.filter(row => row.selected);
    const sum = (items: typeof rows) => items.reduce((total, row) => total + itemAmount(row.amount, digits), 0);
    const total = sum(rows);
    const subtotal = sum(selected);
    const scanned = itemAmount(receipt.amount ?? '', digits);
    const money = (value: number) => Number.isSafeInteger(value) ? formatMoney(BigInt(value), unit, locale) : '–';
    const ids = members.map(member => member.participantId);
    const assigned = selected.some(row => row.owner);
    const splits = assigned && Number.isSafeInteger(subtotal) && ids.length
        ? equalParticipantSplits(ids, sum(selected.filter(row => !row.owner))) : undefined;
    if (splits) {
        for (const row of selected) {
            if (row.owner) splits[row.owner] += itemAmount(row.amount, digits);
        }
    }
    const invalid = splits && Object.values(splits).some(value => !Number.isSafeInteger(value) || value < 0);
    const update = (index: number, patch: Partial<typeof rows[number]>) =>
        setRows(rows.map((row, i) => i === index ? { ...row, ...patch } : row));
    const ownerOptions = <>
        <option value="">{de ? 'Alle gleich' : 'Split equally'}</option>
        {members.map(member => <option key={member.participantId} value={member.participantId}>{member.displayName}</option>)}
    </>;
    return <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
            <strong>{rows.length} {de ? 'Positionen' : 'items'} · {money(total)}</strong>
            <Button type="button" size="sm" variant="ghost" onClick={() => {
                const select = selected.length !== rows.length;
                setRows(rows.map(row => ({ ...row, selected: select })));
            }}>{selected.length === rows.length ? (de ? 'Keine' : 'None') : (de ? 'Alle' : 'All')}</Button>
        </div>
        {!Number.isFinite(total) && <Alert>{de ? 'Fehlende oder ungültige Preise prüfen.' : 'Check missing or invalid prices.'}</Alert>}
        {Number.isFinite(total) && Number.isFinite(scanned) && total !== scanned && <Alert>
            {de ? 'Beleg prüfen' : 'Check receipt'} · {de ? 'Differenz' : 'Difference'} {money(scanned - total)}
        </Alert>}
        <div className="max-h-[45vh] space-y-2 overflow-y-auto overscroll-contain">
            {rows.map((row, index) => {
                const name = (de ? 'Position ' : 'Item ') + (index + 1);
                return <div key={index} className="grid grid-cols-[auto_minmax(0,1fr)_6rem] items-center gap-2 rounded-lg bg-white p-2 text-ink">
                    <input type="checkbox" className="size-5 accent-forest" aria-label={name} checked={row.selected}
                        onChange={event => update(index, { selected: event.target.checked })} />
                    <span className="truncate" title={row.label}>{row.label || name}</span>
                    <Input inputMode="decimal" maxLength={14} className="px-1 text-right tabular-nums"
                        aria-label={name + ' ' + unit} aria-invalid={!Number.isFinite(itemAmount(row.amount, digits))}
                        value={row.amount} onChange={event => update(index, { amount: event.target.value })} />
                    {row.preview && <img className="col-span-2 col-start-2 h-10 max-w-full rounded object-contain object-left" src={row.preview} alt="" />}
                    <Button type="button" variant="ghost" size="sm" className="col-start-1 px-0"
                        aria-label={name + (de ? ' Vorzeichen wechseln' : ' change sign')}
                        onClick={() => update(index, { amount: row.amount.startsWith('-') ? row.amount.slice(1) : '-' + row.amount })}>
                        ±
                    </Button>
                    {members.length > 1 && <Select className="col-start-2 h-9" aria-label={name + (de ? ' zuweisen' : ' assign')}
                        value={row.owner} onChange={event => update(index, { owner: event.target.value })}>{ownerOptions}</Select>}
                    <Button type="button" variant="ghost" size="sm" className="col-start-3 justify-self-end"
                        aria-label={name + (de ? ' entfernen' : ' remove')} onClick={() => setRows(rows.filter((_, i) => i !== index))}>
                        <X className="size-4" />
                    </Button>
                </div>;
            })}
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={() => setRows([...rows, { selected: true, label: '', amount: '', owner: '' }])}>
            <Plus className="size-4" />{de ? 'Position ergänzen' : 'Add item'}
        </Button>
        {members.length > 1 && <Select disabled={!selected.length} value="batch" aria-label={de ? 'Auswahl zuweisen' : 'Assign selection'}
            onChange={event => setRows(rows.map(row => row.selected ? { ...row, owner: event.target.value } : row))}>
            <option disabled value="batch">{de ? 'Auswahl zuweisen …' : 'Assign selection…'}</option>
            {ownerOptions}
        </Select>}
        {invalid && <Alert>{de ? 'Gutschriften so zuweisen, dass kein Anteil negativ ist.' : 'Assign credits so no share is negative.'}</Alert>}
        {splits && !invalid && members.map(member => <div key={member.participantId} className="flex justify-between gap-2">
            <span className="truncate">{member.displayName}</span><span>{money(splits[member.participantId])}</span>
        </div>)}
        <Button type="button" className="w-full" disabled={!(subtotal > 0) || subtotal > MAX_AMOUNT_MINOR_UNITS_V3 || invalid}
            onClick={() => apply({ ...receipt, amount: decimal(subtotal, digits), splits })}>
            {de ? 'Auswahl übernehmen' : 'Apply selection'} · {money(subtotal)}
        </Button>
    </div>;
}
