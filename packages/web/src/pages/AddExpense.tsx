import { toast } from 'sonner';
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { MAX_AMOUNT_MINOR_UNITS_V3, type GroupId, type GroupStateV3, type ExpenseDataV3 } from '@fair-money/core';
import { useExpenseSplit } from '../hooks/useExpenseSplit';
import { ExpenseSplitFields } from '../components/ExpenseSplitFields';
import { currencies, decimal, formatMoney, localDate, precision } from '../utils/money';
import { ArrowLeft } from 'lucide-react';
import { CurrencyConversion } from '../components/CurrencyConversion';
import { ReceiptCapture } from '../components/ReceiptCapture';
import { CategoryInput } from '../components/CategoryInput';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function AddExpense() {
    const groupId = useParams().id as GroupId;
    const [params] = useSearchParams();
    const { getGroupStateV3 } = useApp();
    const { t } = useI18n();
    const [group, setGroup] = useState<GroupStateV3 | null>();
    const edit = params.get('edit');
    const source = edit ?? params.get('copy');

    useEffect(() => {
        let active = true;
        void getGroupStateV3(groupId).then(result => { if (active) setGroup(result); },
            () => { if (active) setGroup(null); });
        return () => { active = false; };
    }, [groupId, getGroupStateV3]);

    const entry = source && group?.expenses[source];
    if (group === null || (group && source && (!entry || entry.status !== 'effective' || entry.expense.importedPayment))) {
        return <Alert>{t.groupDetail.loadFailed} <Link to={`/group/${groupId}`}>{t.common.back}</Link></Alert>;
    }
    if (!group || group.groupId !== groupId) return <p>{t.common.loading}</p>;
    return <ExpenseForm key={groupId + params.toString()} group={group} edit={edit}
        initial={entry && entry.status === 'effective' ? entry.expense : undefined}
        originalDate={entry && entry.status === 'effective' ? entry.createdAt : undefined} />;
}

function ExpenseForm({ group, edit, initial, originalDate }: {
    group: GroupStateV3; edit: string | null; initial?: ExpenseDataV3; originalDate?: number;
}) {
    const navigate = useNavigate();
    const { identity, createExpenseV3, correctExpenseV3 } = useApp();
    const { t, locale } = useI18n();
    const labels = t.addExpense;
    const groupId = group.groupId as GroupId;
    const members = Object.values(group.participants).filter(member => member.status !== 'disabled');
    const ids = members.map(member => member.participantId);
    const mine = members.find(member => member.claimedRootPublicKey === identity?.rootKeyPair.publicKey)?.participantId;
    const previous = Object.values(group.expenses).filter(item => item.status === 'effective');
    const [description, setDescription] = useState(initial?.description ?? '');
    const [category, setCategory] = useState(initial?.category ?? '');
    const [date, setDate] = useState(() => edit ? initial?.expenseDate ?? localDate(originalDate) : localDate());
    const [currency, setCurrency] = useState(initial?.currency ?? previous.at(-1)?.expense.currency ?? 'EUR');
    const digits = precision(currency);
    const [amount, setAmount] = useState(() => initial ? decimal(initial.amountMinorUnits, digits) : '');
    const [paidBy, setPaidBy] = useState(initial?.paidBy ?? mine ?? '');
    const split = useExpenseSplit(members, amount, currency, initial?.splits);
    const { total, splits } = split;
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [failed, setFailed] = useState(false);
    async function save() {
        if (!splits || !ids.includes(paidBy) || !description.trim() || !date || submitting) return;
        setSubmitting(true);
        setFailed(false);
        const expense: ExpenseDataV3 = {
            description: description.trim(), amountMinorUnits: total, currency, expenseDate: date, paidBy, splits,
            ...(category.trim() ? { category: categories.get(category.trim().toLocaleLowerCase(locale)) ?? category.trim() } : {}),
            ...(initial?.importedPayment ? { importedPayment: true } : {}),
        };
        try {
            if (edit) await correctExpenseV3(groupId, edit, expense, reason.trim() || labels.correctionReason);
            else await createExpenseV3(groupId, expense);
            toast.success(t.feedback.expenseSaved);
            navigate(`/group/${groupId}`);
        } catch {
            setFailed(true);
            setSubmitting(false);
        }
    }

    const categories = new Map<string, string>();
    for (const revisions of Object.values(group.revisions)) {
        for (const { payload } of revisions) {
            if ('expense' in payload && payload.expense.category?.trim()) {
                const name = payload.expense.category.trim();
                categories.set(name.toLocaleLowerCase(locale), name);
            }
        }
    }
    for (const name of labels.categories) {
        if (!categories.has(name.toLocaleLowerCase(locale))) categories.set(name.toLocaleLowerCase(locale), name);
    }
    return (
        <div className="mx-auto max-w-xl">
            <Link to={`/group/${groupId}`} className="mb-3 inline-flex max-w-full items-center gap-1 text-sm"><ArrowLeft className="size-4 shrink-0" /><span className="truncate">{labels.backTo} {group.groupName}</span></Link>
            <Card>
                <CardHeader><CardTitle className="text-xl normal-case">{edit ? t.groupDetail.editExpense : labels.title}</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                    {!initial && <ReceiptCapture members={members} currency={currency} onApply={receipt => {
                        if (receipt.description) setDescription(receipt.description);
                        else if (!description && receipt.amount) setDescription(locale === 'de' ? 'Einkauf' : 'Purchase');
                        if (receipt.splits) split.setSplits(receipt.splits, receipt.currency ?? currency);
                        if (receipt.date) setDate(receipt.date);
                        if (receipt.currency) setCurrency(receipt.currency);
                        if (receipt.amount) setAmount(receipt.amount);
                    }} />}
                    <div>
                        <Label htmlFor="expense-description">{labels.descriptionLabel}</Label>
                        <Input id="expense-description" placeholder={labels.descriptionPlaceholder} value={description}
                            maxLength={500} onChange={event => setDescription(event.target.value)} autoFocus />
                    </div>
                    <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
                        <div>
                            <Label htmlFor="expense-amount">{labels.amountLabel}</Label>
                            <Input id="expense-amount" className="font-semibold" inputMode="decimal" maxLength={24}
                                placeholder={decimal(0, digits)} value={amount} onChange={event => setAmount(event.target.value)} />
                        </div>
                        <div>
                            <Label htmlFor="expense-currency">{labels.currencyLabel}</Label>
                            <Select id="expense-currency" value={currency} onChange={event => setCurrency(event.target.value)}>
                                {[...new Set(['EUR', 'USD', 'GBP', 'CHF', currency, ...currencies])].map(code => <option key={code}>{code}</option>)}
                            </Select>
                        </div>
                    </div>
                    {total > 0 && total <= MAX_AMOUNT_MINOR_UNITS_V3 && <CurrencyConversion rows={[
                        { label: labels.amountLabel, amounts: [{ currency, amount: BigInt(total) }] },
                    ]} />}
                    {total > MAX_AMOUNT_MINOR_UNITS_V3 && <Alert>{locale === 'de' ? 'Der Betrag überschreitet das Limit.' : 'The amount exceeds the limit.'} {formatMoney(BigInt(MAX_AMOUNT_MINOR_UNITS_V3), currency, locale)}</Alert>}
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                            <Label htmlFor="expense-date">{labels.date}</Label>
                            <Input id="expense-date" type="date" value={date} onChange={event => setDate(event.target.value)} />
                        </div>
                        <CategoryInput value={category} onChange={setCategory} categories={[...categories.values()]} />
                    </div>
                    <div>
                        <Label htmlFor="paid-by">{labels.paidByLabel}</Label>
                        <Select id="paid-by" value={paidBy} onChange={event => setPaidBy(event.target.value)}>
                            {!ids.includes(paidBy) && <option value={paidBy} disabled>{labels.choosePayer}</option>}
                            {members.map(({ participantId, displayName }) => <option key={participantId} value={participantId}>{displayName}{mine === participantId ? ` (${t.common.you})` : ''}</option>)}
                        </Select>
                    </div>
                    <ExpenseSplitFields split={split} />
                    {edit && <div><Label htmlFor="reason">{labels.reason}</Label><Input id="reason" value={reason} maxLength={500} onChange={event => setReason(event.target.value)} /></div>}
                    {failed && <Alert>{labels.saveFailed}</Alert>}
                    <div className="flex gap-2">
                        <Button variant="ghost" onClick={() => navigate(`/group/${groupId}`)}>{t.common.cancel}</Button>
                        <Button className="flex-1" onClick={() => void save()} disabled={!description.trim() || !date || !splits || !ids.includes(paidBy) || submitting}>
                            {submitting ? labels.saving : edit ? labels.saveButton : labels.addButton}
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
