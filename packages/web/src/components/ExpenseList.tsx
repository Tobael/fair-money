import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Pencil, Trash2 } from 'lucide-react';
import type { ExpenseDataV2, GroupStateV2, GroupId } from '@splitledger/core';
import { useI18n } from '../i18n';
import { useApp } from '../context/AppContext';
import { formatMoney, localDate } from '../utils/money';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { ConfirmationAction } from './ConfirmationAction';

function Breakdown({ expense, group }: { expense: ExpenseDataV2; group: GroupStateV2 }) {
    const { locale, t } = useI18n();
    const money = (value: number) => formatMoney(BigInt(value), expense.currency, locale);
    return (
        <div className="space-y-1">
            <p className="break-words">{expense.description} · {money(expense.amountMinorUnits)} · {t.groupDetail.paidBy} {group.participants[expense.paidBy]?.displayName}</p>
            <p>{[expense.expenseDate, expense.category].filter(Boolean).join(' · ')}</p>
            {Object.entries(expense.splits).map(([id, value]) => (
                <div key={id} className="flex justify-between gap-2"><span>{group.participants[id]?.displayName}</span><span>{money(value)}</span></div>
            ))}
        </div>
    );
}

function History({ group, id }: { group: GroupStateV2; id: string }) {
    const { locale, t: { groupDetail: text } } = useI18n();
    const entry = group.expenses[id];
    const current = entry.status === 'effective' ? entry.effectiveOperationId : entry.voidOperationId;
    return (
        <ol className="mt-2 space-y-3 text-sm">
            {group.revisions[id].map(({ operationId, createdAt, author, payload }) => (
                <li key={operationId} className="space-y-1 border-l-2 border-[#004502]/20 pl-3">
                    <strong>{payload.type === 'ExpenseCreated' ? text.created : payload.type === 'ExpenseCorrected' ? text.corrected : text.removed}
                        {operationId === current && ` · ${text.current}`}</strong>
                    <p className="text-xs text-[#716969]">{[author, new Date(createdAt).toLocaleString(locale)].filter(Boolean).join(' · ')}</p>
                    {'expense' in payload && <Breakdown expense={payload.expense} group={group} />}
                    {'reason' in payload && <p className="break-words italic">{payload.reason}</p>}
                </li>
            ))}
        </ol>
    );
}

const initial = { query: '', category: '', payer: '', currency: '', from: '', to: '' };

export function ExpenseList({ group }: { group: GroupStateV2 }) {
    const { t, locale } = useI18n();
    const text = t.groupDetail;
    const { voidExpenseV2 } = useApp();
    const [order, setOrder] = useState('newest');
    const [filters, setFilters] = useState(initial);
    const [failed, setFailed] = useState(false);
    const name = (id: string) => group.participants[id]?.displayName ?? '';
    const entries = Object.values(group.expenses);
    const removed = entries.filter(entry => entry.status === 'void');
    const all = entries.filter(entry => entry.status === 'effective').map(entry => ({
        ...entry, date: entry.expense.expenseDate ?? localDate(entry.createdAt),
    }));
    const filtered = all.filter(({ expense, date }) => {
        const { query, category, payer, currency, from, to } = filters;
        return (!category || category === expense.category) && (!payer || payer === expense.paidBy)
            && (!currency || currency === expense.currency) && (!from || date >= from) && (!to || date <= to)
            && [expense.description, expense.category, name(expense.paidBy)].join(' ').toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale));
    }).sort((a, b) => {
        if (order === 'payer') {
            const byPayer = name(a.expense.paidBy).localeCompare(name(b.expense.paidBy)) || a.expense.paidBy.localeCompare(b.expense.paidBy);
            if (byPayer) return byPayer;
        }
        const byDate = b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0);
        return (order === 'oldest' ? -byDate : byDate) || a.expenseId.localeCompare(b.expenseId);
    });
    const totals = new Map<string, bigint>();
    for (const { expense } of filtered) {
        if (!expense.importedPayment) totals.set(expense.currency, (totals.get(expense.currency) ?? 0n) + BigInt(expense.amountMinorUnits));
    }
    const select = 'h-10 min-w-0 rounded-lg border border-[#004502]/15 bg-white px-2 text-sm';
    const options = (key: 'category' | 'currency' | 'payer', title: string, values: string[]) => (
        <select className={select} aria-label={title} value={filters[key]} onChange={event => setFilters({ ...filters, [key]: event.target.value })}>
            <option value="">{title}</option>
            {[...new Set(values.filter(Boolean))].sort().map(value => <option key={value} value={value}>{key === 'payer' ? name(value) : value}</option>)}
        </select>
    );
    const remove = async (id: string) => {
        setFailed(false);
        try { await voidExpenseV2(group.groupId as GroupId, id, text.voidExpenseReason); }
        catch { setFailed(true); }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>{text.expensesTitle}</CardTitle>
                {all.length > 0 && <>
                    <Input type="search" aria-label={text.search} placeholder={text.search} value={filters.query} onChange={event => setFilters({ ...filters, query: event.target.value })} />
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {options('category', text.allCategories, all.map(({ expense }) => expense.category ?? ''))}
                        {options('payer', text.allPayers, all.map(({ expense }) => expense.paidBy))}
                        {options('currency', text.allCurrencies, all.map(({ expense }) => expense.currency))}
                        <select aria-label={text.expenseOrder} className={select} value={order} onChange={event => setOrder(event.target.value)}>
                            <option value="newest">{text.newestFirst}</option>
                            <option value="oldest">{text.oldestFirst}</option>
                            <option value="payer">{text.groupByPayer}</option>
                        </select>
                        <label className="min-w-0 text-xs">{text.fromDate}<Input type="date" value={filters.from} onChange={event => setFilters({ ...filters, from: event.target.value })} /></label>
                        <label className="min-w-0 text-xs">{text.toDate}<Input type="date" value={filters.to} onChange={event => setFilters({ ...filters, to: event.target.value })} /></label>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span>{filtered.length} / {all.length} · {text.expenseTotal} <strong>{[...totals].map(([code, value]) => formatMoney(value, code, locale)).join(' · ') || '0'}</strong></span>
                        {Object.values(filters).some(Boolean) && <Button size="sm" variant="ghost" onClick={() => setFilters(initial)}>{text.clear}</Button>}
                    </div>
                </>}
            </CardHeader>
            <CardContent className="space-y-3">
                {failed && <Alert>{t.addExpense.saveFailed}</Alert>}
                {!filtered.length && <p className="text-sm">{all.length ? text.nothing : text.noExpenses}</p>}
                {filtered.map(({ expense, expenseId, date }, index) => (
                    <div key={expenseId}>
                        {order === 'payer' && filtered[index - 1]?.expense.paidBy !== expense.paidBy && <h3 className="mb-2 font-semibold">{name(expense.paidBy)}</h3>}
                        <article className="flex flex-col gap-2 rounded-lg border border-[#004502]/10 p-3 sm:flex-row sm:items-start">
                            <details className="min-w-0 flex-1">
                                <summary className="cursor-pointer break-words">
                                    <strong>{expense.description} · {formatMoney(BigInt(expense.amountMinorUnits), expense.currency, locale)}</strong>
                                    <span className="block text-sm text-[#716969]">{[date, expense.importedPayment && text.importedPayment, expense.category, text.paidBy + ' ' + name(expense.paidBy)].filter(Boolean).join(' · ')}</span>
                                </summary>
                                <h4 className="mt-3 text-sm font-semibold">{text.history}</h4>
                                <History group={group} id={expenseId} />
                            </details>
                            <div className="flex shrink-0 gap-1 self-end sm:self-start">
                                {!expense.importedPayment && <Button asChild variant="ghost" size="icon"><Link title={text.repeat} aria-label={text.repeat} to={`/group/${group.groupId}/expense?copy=${expenseId}`}><Copy className="size-4" /></Link></Button>}
                                {!expense.importedPayment && <Button asChild variant="ghost" size="icon"><Link title={text.editExpense} aria-label={text.editExpense} to={`/group/${group.groupId}/expense?edit=${expenseId}`}><Pencil className="size-4" /></Link></Button>}
                                <ConfirmationAction description={text.confirmVoidExpense} onConfirm={() => remove(expenseId)} destructive>
                                    <Button variant="destructive" size="icon" title={text.voidExpense} aria-label={text.voidExpense}><Trash2 className="size-4" /></Button>
                                </ConfirmationAction>
                            </div>
                        </article>
                    </div>
                ))}
                {removed.length > 0 && <details>
                    <summary className="cursor-pointer font-semibold">{text.deleted} ({removed.length})</summary>
                    {removed.map(entry => <History key={entry.expenseId} group={group} id={entry.expenseId} />)}
                </details>}
            </CardContent>
        </Card>
    );
}
