import { Count, Money } from './Money';
import { useState } from 'react';
import { MAX_AMOUNT_MINOR_UNITS_V3 } from '@fair-money/core';
import { Check, ChevronDown, Plus, Trash2, Users } from 'lucide-react';
import { useI18n } from '../i18n';
import { equalParticipantSplits, weightedSplits } from '../utils/expense-splits';
import { decimal, formatMoney, precision } from '../utils/money';
import { itemAmount, type Receipt, type ReceiptItem } from '../utils/receipt';
import { useExpenseSplit, type SplitMember } from '../hooks/useExpenseSplit';
import { ExpenseSplitFields } from './ExpenseSplitFields';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from './ui/alert-dialog';

export type ReceiptMember = SplitMember;
type Plan = { weights: number[]; equal: boolean };
type Row = ReceiptItem & { selected: boolean; plan?: Plan };

function allocate(rows: Row[], ids: string[], digits: number) {
    const groups = new Map<Plan | undefined, number>();
    for (const row of rows) {
        groups.set(row.plan, (groups.get(row.plan) ?? 0) + itemAmount(row.amount, digits));
    }
    const result = Object.fromEntries(ids.map(id => [id, 0]));
    for (const [plan, amount] of groups) {
        if (!amount) continue;
        const shares = !plan || plan.equal
            ? equalParticipantSplits(ids, Math.abs(amount), new Set(ids.filter((_, i) => plan?.weights[i] === 0)))
            : weightedSplits(ids, Math.abs(amount), plan.weights, false);
        if (!shares) return;
        for (const id of ids) result[id] += Math.sign(amount) * shares[id];
    }
    return result;
}

function AssignItems({ members, amount, unit, count, onSave, onClose }: {
    members: SplitMember[];
    amount: number;
    unit: string;
    count: number;
    onSave: (plan: Plan) => void;
    onClose: () => void;
}) {
    const { locale, t } = useI18n();
    const de = locale === 'de';
    const split = useExpenseSplit(members, decimal(Math.abs(amount), precision(unit)), unit);
    return <AlertDialog open onOpenChange={open => { if (!open) onClose(); }}>
        <AlertDialogContent className="max-h-[90dvh] space-y-3 overflow-y-auto p-4">
            <AlertDialogTitle>{de ? 'Auswahl aufteilen' : 'Split selection'}</AlertDialogTitle>
            <AlertDialogDescription>
                {count} {de ? 'ausgewählt' : 'selected'} · {formatMoney(BigInt(amount), unit, locale)}
            </AlertDialogDescription>
            <ExpenseSplitFields split={split} />
            <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" onClick={onClose}>{t.common.cancel}</Button>
                <Button type="button" className="flex-1" disabled={!split.splits}
                    onClick={() => onSave({ weights: split.weights, equal: split.mode === 'equal' })}>
                    {de ? 'Zuweisen' : 'Assign'}
                </Button>
            </div>
        </AlertDialogContent>
    </AlertDialog>;
}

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
    const [rows, setRows] = useState<Row[]>(() => (receipt.items ?? []).map(item => ({ ...item, selected: true })));
    const [editing, setEditing] = useState<number>();
    const [assigning, setAssigning] = useState<number[]>();
    const selected = rows.filter(row => row.selected);
    const sum = (items: Row[]) => items.reduce((total, row) => total + itemAmount(row.amount, digits), 0);
    const total = sum(rows);
    const subtotal = sum(selected);
    const scanned = itemAmount(receipt.amount ?? '', digits);
    const money = (value: number) => Number.isSafeInteger(value) ? <Money amount={value} currency={unit} /> : '–';
    const ids = members.map(member => member.participantId);
    const assigned = selected.some(row => row.plan);
    const splits = assigned && Number.isSafeInteger(subtotal) && ids.length ? allocate(selected, ids, digits) : undefined;
    const invalid = assigned && (!splits || Object.values(splits).some(value => !Number.isSafeInteger(value) || value < 0));
    const update = (index: number, patch: Partial<Row>) =>
        setRows(rows.map((row, i) => i === index ? { ...row, ...patch } : row));
    const all = rows.length > 0 && selected.length === rows.length;
    const missing = rows.filter(row => !Number.isFinite(itemAmount(row.amount, digits))).length;
    return <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-3 pt-2">
            <strong className="tabular-nums"><Count value={rows.length} /> {de ? 'Positionen' : 'items'} · {money(total)}</strong>
            <Button type="button" size="sm" variant="ghost" onClick={() => setRows(rows.map(row => ({ ...row, selected: !all })))}>
                {all ? (de ? 'Keine' : 'None') : (de ? 'Alle' : 'All')}
            </Button>
        </div>
        {missing > 0 && <p className="mx-3 rounded-lg bg-gold/30 px-3 py-2 text-xs font-medium text-amber-950">
            {de ? 'Preise prüfen' : 'Check prices'} · {missing} {de ? 'fehlen oder sind ungültig' : 'missing or invalid'}
        </p>}
        {!missing && Number.isFinite(scanned) && total !== scanned && <Alert>
            {de ? 'Differenz zum Beleg' : 'Difference from receipt'} · {money(scanned - total)}
        </Alert>}
        <div className="max-h-[46dvh] divide-y divide-rule overflow-y-auto overscroll-contain border-y border-rule">
            {rows.map((row, index) => {
                const name = (de ? 'Position ' : 'Item ') + (index + 1);
                const valid = Number.isFinite(itemAmount(row.amount, digits));
                const people = members.filter((_, i) => row.plan?.weights[i]).map(member => member.displayName);
                return <div key={index} className={row.selected ? 'bg-sage/40' : 'bg-white'}>
                    <div className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-x-2 px-3 py-2">
                        <label className="flex min-w-0 cursor-pointer items-center gap-2">
                            <input type="checkbox" className="size-5 shrink-0 accent-forest" aria-label={name} checked={row.selected}
                                onChange={event => update(index, { selected: event.target.checked })} />
                            <span className="min-w-0">
                                <span className="block truncate font-medium" title={row.label}>{row.label || name}</span>
                                {row.preview && <img className="mt-1 h-7 max-w-full rounded object-contain object-left" src={row.preview} alt="" />}
                            </span>
                        </label>
                        <div className="flex min-w-0 flex-col items-end">
                            <Input inputMode="decimal" maxLength={14} className="h-9 border-transparent bg-transparent px-1 text-right font-bold tabular-nums hover:border-rule focus:bg-white aria-invalid:border-amber-500 aria-invalid:bg-amber-50"
                                aria-label={name + ' ' + unit} aria-invalid={!valid} value={row.amount}
                                placeholder={de ? 'Preis' : 'Price'} onFocus={event => event.target.select()}
                                onChange={event => update(index, { amount: event.target.value })} />
                            <button type="button" className="flex min-h-8 max-w-full items-center gap-1 rounded px-1 text-xs text-pine"
                                aria-label={name + (de ? ' bearbeiten' : ' edit')} aria-expanded={editing === index}
                                onClick={() => setEditing(editing === index ? undefined : index)}>
                                <span className="truncate">{people.join(', ') || (de ? 'Alle' : 'All')}</span>
                                <ChevronDown className="size-4 shrink-0" />
                            </button>
                        </div>
                    </div>
                    {editing === index && <div className="space-y-2 px-3 pb-3">
                        {row.source && <img className="w-full rounded-lg" src={row.source} alt={de ? 'Originalausschnitt' : 'Original crop'} />}
                        <Input aria-label={name + ' ' + (de ? 'Beschreibung' : 'Description')} maxLength={100}
                            value={row.label} placeholder={de ? 'Beschreibung' : 'Description'}
                            onChange={event => update(index, { label: event.target.value })} />
                        <div className="flex items-center gap-2">
                            <Button type="button" variant="secondary" size="sm" aria-label={name + (de ? ' Vorzeichen wechseln' : ' change sign')}
                                onClick={() => update(index, { amount: row.amount.startsWith('-') ? row.amount.slice(1) : '-' + row.amount })}>±</Button>
                            {members.length > 1 && <Button type="button" variant="secondary" size="sm" disabled={!valid || !itemAmount(row.amount, digits)}
                                onClick={() => setAssigning([index])}><Users className="size-4" />{de ? 'Aufteilen' : 'Split'}</Button>}
                            <Button type="button" variant="ghost" size="sm" className="ml-auto" aria-label={name + (de ? ' entfernen' : ' remove')}
                                onClick={() => { setRows(rows.filter((_, i) => i !== index)); setEditing(undefined); }}>
                                <Trash2 className="size-4" />
                            </Button>
                        </div>
                    </div>}
                </div>;
            })}
            <Button type="button" variant="ghost" size="sm" className="w-full" onClick={() => {
                setRows([...rows, { selected: true, label: '', amount: '' }]);
                setEditing(rows.length);
            }}><Plus className="size-4" />{de ? 'Position ergänzen' : 'Add item'}</Button>
        </div>
        <div className="space-y-2 px-3 pt-1">
            <div className="flex items-center justify-between gap-2" aria-live="polite">
                <span className="text-xs text-muted"><Count value={selected.length} /> {de ? 'ausgewählt' : 'selected'}</span>
                <strong className="text-lg tabular-nums">{money(subtotal)}</strong>
            </div>
            {invalid && Number.isFinite(subtotal) && <Alert>{de ? 'Gutschriften so zuweisen, dass kein Anteil negativ ist.' : 'Assign credits so no share is negative.'}</Alert>}
            {splits && !invalid && members.map(member => <div key={member.participantId} className="flex justify-between gap-2 text-xs">
                <span className="truncate">{member.displayName}</span><span>{money(splits[member.participantId])}</span>
            </div>)}
            <div className="flex flex-wrap gap-2">
                {members.length > 1 && <Button type="button" variant="secondary" size="sm" disabled={!Number.isSafeInteger(subtotal) || !subtotal}
                    onClick={() => setAssigning(rows.flatMap((row, i) => row.selected ? [i] : []))}>
                    <Users className="size-4" />{de ? 'Aufteilen' : 'Split'}
                </Button>}
                <Button type="button" size="sm" className="flex-1" disabled={!(subtotal > 0) || subtotal > MAX_AMOUNT_MINOR_UNITS_V3 || invalid}
                    onClick={() => apply({ ...receipt, amount: decimal(subtotal, digits), splits })}>
                    <Check className="size-4" />{de ? 'Auswahl übernehmen' : 'Apply selection'}
                </Button>
            </div>
        </div>
        {assigning && <AssignItems members={members} amount={sum(assigning.map(i => rows[i]))} unit={unit} count={assigning.length}
            onClose={() => setAssigning(undefined)} onSave={plan => {
                setRows(rows.map((row, i) => assigning.includes(i) ? { ...row, plan } : row));
                setAssigning(undefined);
                setEditing(undefined);
            }} />}
    </div>;
}
