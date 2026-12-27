import { useMemo, useRef, useState } from 'react';
import { ArrowLeft, Download, Share2, Trash2, Upload } from 'lucide-react';
import type { GroupStateV3 } from '@fair-money/core';
import { useI18n } from '../i18n';
import { useApp } from '../context/AppContext';
import { BrowserFileDownload } from '../platform/BrowserFileDownload';
import { BrowserTextSharing } from '../platform/BrowserTextSharing';
import { readCsv } from '../platform/BrowserCsv';
import { statement, statementCsv } from '../utils/statement';
import { formatMoney } from '../utils/money';
import { parseSplitwise, previewSplitwise, type SplitwiseData } from '../utils/splitwise';
import { Alert } from './ui/alert';
import { Label } from './ui/label';
import { Input, Select, Textarea } from './ui/input';
import { Button } from './ui/button';
import type { Sheet } from '../platform/BrowserSpreadsheet';
import { TableMapping } from './TableMapping';
import { Link } from 'react-router-dom';
import * as Tabs from '@radix-ui/react-tabs';
import { Card, CardContent } from './ui/card';
import { GroupHistory } from './GroupHistory';
import { ConfirmationAction } from './ConfirmationAction';

function SharePanel({ group }: { group: GroupStateV3 }) {
    const { t, locale } = useI18n();
    const text = t.groupDetail;
    const [message, setMessage] = useState('');
    const preview = statement(group, locale);
    const share = async () => {
        setMessage('');
        try {
            if (await new BrowserTextSharing().share(preview) === 'copied') setMessage(t.common.copied);
        } catch (error) {
            if (!(error instanceof Error && error.name === 'AbortError')) setMessage(text.copyFailed);
        }
    };
    const downloadPdf = async () => {
        setMessage('');
        try {
            const { downloadStatementPdf } = await import('../utils/statementPdf');
            await downloadStatementPdf(group, locale);
        } catch { setMessage(text.csvFailed); }
    };
    const download = () => {
        setMessage('');
        try { new BrowserFileDownload().download('fair-money.csv', statementCsv(group), 'text/csv;charset=utf-8'); }
        catch { setMessage(text.csvFailed); }
    };
    return (
        <>
            <p className="my-3">{text.csvNotice}</p>
            <Label htmlFor="preview">{text.previewLabel}</Label>
            <Textarea id="preview" readOnly value={preview} />
            <div className="mt-2 flex flex-wrap gap-2">
                <Button onClick={() => void share()}><Share2 className="size-4" />{text.share}</Button>
                <Button variant="secondary" onClick={() => void downloadPdf()}>
                    <Download className="size-4" />{locale === 'de' ? 'PDF herunterladen' : 'Download PDF'}
                </Button>
                <Button variant="secondary" onClick={download}><Download className="size-4" />{text.downloadCsv}</Button>
            </div>
            {message && <p role="status">{message}</p>}
        </>
    );
}

type Review = { data: SplitwiseData; newIds: string[]; ids: string[] };

function ImportPanel({ group, isCreator }: { group: GroupStateV3; isCreator: boolean }) {
    const { t: { groupDetail: text }, locale } = useI18n();
    const { applyChanges } = useApp();
    const people = Object.values(group.participants).filter(person => person.status !== 'disabled');
    const [sheets, setSheets] = useState<Sheet[]>();
    const [review, setReview] = useState<Review>();
    const [choices, setChoices] = useState(new Map<number, boolean>());
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);
    const rows = useMemo(() => review ? previewSplitwise(review.data, review.ids, group) : [], [group, review]);
    const isSelected = (index: number, duplicate: boolean) => choices.get(index) ?? !duplicate;
    const selected = rows.filter(row => row.expense && isSelected(row.index, row.issue === 'duplicate'));
    const newPeople = review?.data.names.flatMap((displayName, i) => review.newIds[i] === review.ids[i]
        ? [{ type: 'ParticipantSlotCreated' as const, displayName, participantId: review.ids[i] }] : []) ?? [];
    const name = (id: string) => group.participants[id]?.displayName ?? newPeople.find(person => person.participantId === id)?.displayName;
    function prepare(data: SplitwiseData) {
        const ids = data.names.map(column => {
            const matches = people.filter(person => person.displayName.trim().toLowerCase() === column.toLowerCase());
            return matches.length === 1 ? matches[0].participantId : '';
        });
        setReview({ data, ids, newIds: data.names.map(() => crypto.randomUUID()) });
        setChoices(new Map());
    }

    const load = async (file?: File) => {
        setReview(undefined);
        setSheets(undefined);
        setMessage('');
        if (!file) return;
        setBusy(true);
        try {
            if (!file.name.toLowerCase().endsWith('.xlsx')) {
                const source = await readCsv(file);
                try {
                    prepare(parseSplitwise(source));
                    return;
                } catch { /* Other CSV layouts use the same column mapping as Excel. */ }
            }
            const { readSpreadsheet } = await import('../platform/BrowserSpreadsheet');
            setSheets(await readSpreadsheet(file));
        } catch {
            if (fileInput.current) fileInput.current.value = '';
            setMessage(text.csvError);
        } finally { setBusy(false); }
    };
    const commit = async () => {
        if (!selected.length || busy) return;
        setBusy(true);
        setMessage('');
        try {
            const used = new Set(selected.flatMap(row => [row.expense!.paidBy, ...Object.keys(row.expense!.splits)]));
            await applyChanges(group, [...newPeople.filter(person => used.has(person.participantId)), ...selected.map(row => ({
                type: 'ExpenseCreated' as const, expenseId: crypto.randomUUID(), expense: row.expense!,
            }))]);
            setMessage(`${text.imported} · ${selected.length}`);
            setReview(undefined);
            setSheets(undefined);
            if (fileInput.current) fileInput.current.value = '';
        } catch { setMessage(text.importFailed); }
        finally { setBusy(false); }
    };

    return (
        <>
            <p className="my-3">{text.csvHelp}</p>
            <Label htmlFor="csv-file">{text.csvFile}</Label>
            <Input id="csv-file" ref={fileInput} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="w-full" disabled={busy}
                onChange={event => void load(event.target.files?.[0])} />
            {sheets && !review && <TableMapping sheets={sheets} people={people.map(person => person.displayName)} onReview={prepare} />}
            {sheets && review && <Button variant="ghost" type="button" onClick={() => setReview(undefined)}>
                {locale === 'de' ? 'Spalten ändern' : 'Change columns'}
            </Button>}
            {review && <fieldset className="mt-3 space-y-3" disabled={busy}>
                <legend>{text.mapping}</legend>
                <label className="block space-y-1">
                    <span>{locale === 'de' ? 'Zahlenformat' : 'Number format'}</span>
                    <Select value={review.data.numberFormat ?? ''} onChange={event => {
                        const numberFormat = event.target.value === 'de' ? 'de' : event.target.value === 'en' ? 'en' : undefined;
                        setReview({ ...review, data: { ...review.data, numberFormat } });
                        setChoices(new Map());
                    }}>
                        <option value="">{locale === 'de' ? 'Automatisch (mehrdeutige Beträge überspringen)' : 'Automatic (skip ambiguous amounts)'}</option>
                        <option value="de">1.234,56</option>
                        <option value="en">1,234.56</option>
                    </Select>
                </label>
                {review.data.names.map((column, i) => (
                    <label className="grid grid-cols-2 items-center gap-2" key={i}>
                        <span className="break-all">{i + 1} · {column}</span>
                        <Select value={review.ids[i]} onChange={event => {
                            const ids = review.ids.slice();
                            ids[i] = event.target.value;
                            setReview({ ...review, ids });
                            setChoices(new Map());
                        }}>
                            <option value="">{text.assign}</option>
                            {people.map(person => <option key={person.participantId} value={person.participantId}>{person.displayName}</option>)}
                            {isCreator && <option value={review.newIds[i]}>{text.newSlot} · {column}</option>}
                        </Select>
                    </label>
                ))}
                {!rows.length ? <Alert>{text.mapping}</Alert> : <>
                    <p>{text.review}</p>
                    <div className="max-h-96 space-y-2 overflow-auto">
                        {rows.map(({ index, description, expense, issue }) => (
                            <label key={index} className="flex items-start gap-2 rounded-lg border p-2">
                                <input type="checkbox" className="mt-1" disabled={!expense}
                                    checked={!!expense && isSelected(index, issue === 'duplicate')} onChange={event => setChoices(new Map(choices).set(index, event.target.checked))} />
                                <span className="min-w-0 break-words">
                                    <strong>{index + 1} · {description}</strong>
                                    {expense && <>
                                        <span className="block">{[expense.expenseDate, expense.category, text.paidBy].filter(Boolean).join(' · ')} {name(expense.paidBy)} · {formatMoney(BigInt(expense.amountMinorUnits), expense.currency, locale)}</span>
                                        <span className="block text-xs">{Object.entries(expense.splits).filter(([, n]) => n).map(([id, n]) =>
                                            name(id) + ' ' + formatMoney(BigInt(n), expense.currency, locale)).join(' · ')}</span>
                                    </>}
                                    {issue && <span className="block text-amber-900">{text[issue]}</span>}
                                </span>
                            </label>
                        ))}
                    </div>
                    <p>{text.selected} · {selected.length} / {rows.length}</p>
                    <ConfirmationAction onConfirm={commit} description={text.importConfirm}>
                        <Button disabled={!selected.length || busy}><Upload className="size-4" />{text.importAction}</Button>
                    </ConfirmationAction>
                </>}
            </fieldset>}
            {message && <p role="status" className="mt-3">{message}</p>}
        </>
    );
}

export function GroupManagement({ group, onDelete }: { group: GroupStateV3; onDelete: () => Promise<void> }) {
    const { t, locale } = useI18n();
    const { identity } = useApp();
    const isCreator = group.participants[group.creatorParticipantId]?.claimedRootPublicKey === identity?.rootKeyPair.publicKey;
    const tabs = [
        ['export', 'Export'],
        ['import', 'Import'],
        ['history', locale === 'de' ? 'Verlauf' : 'History'],
        ['delete', locale === 'de' ? 'Löschen' : 'Delete'],
    ];
    return (
        <div className="mx-auto max-w-3xl space-y-4">
            <Button asChild variant="ghost" size="sm" className="max-w-full">
                <Link to={`/group/${group.groupId}`}>
                    <ArrowLeft className="size-4" /><span className="truncate">{t.addExpense.backTo} {group.groupName}</span>
                </Link>
            </Button>
            <h1 className="text-2xl font-bold text-ink">{t.groupDetail.manage}</h1>
            <Card>
                <CardContent className="text-sm">
                    <Tabs.Root defaultValue="export">
                        <Tabs.List aria-label={t.groupDetail.manage} className="grid grid-cols-4 rounded-lg bg-sage p-1">
                            {tabs.map(([value, label]) => (
                                <Tabs.Trigger key={value} value={value}
                                    className="min-h-11 rounded-md px-1 text-xs font-medium text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-pine data-[state=active]:bg-white data-[state=active]:text-ink data-[state=active]:shadow-sm sm:text-sm">
                                    {label}
                                </Tabs.Trigger>
                            ))}
                        </Tabs.List>
                        <Tabs.Content value="export" className="mt-5">
                            <h2 className="font-semibold">{t.groupDetail.shareTitle}</h2>
                            <SharePanel group={group} />
                        </Tabs.Content>
                        <Tabs.Content value="import" forceMount className="mt-5 data-[state=inactive]:hidden">
                            <h2 className="font-semibold">{t.groupDetail.splitwise}</h2>
                            <ImportPanel group={group} isCreator={isCreator} />
                        </Tabs.Content>
                        <Tabs.Content value="history" className="mt-5">
                            <GroupHistory group={group} />
                        </Tabs.Content>
                        <Tabs.Content value="delete" className="mt-5 space-y-4">
                            <p>{locale === 'de'
                                ? 'Die Gruppe und ihr Verlauf werden auf diesem Gerät gelöscht. Andere Mitglieder behalten ihre Kopien.'
                                : 'The group and its history will be removed from this device. Other members keep their copies.'}</p>
                            <ConfirmationAction description={t.groupDetail.confirmDelete} onConfirm={onDelete} destructive>
                                <Button variant="destructive"><Trash2 className="size-4" />{t.groupDetail.deleteGroup}</Button>
                            </ConfirmationAction>
                        </Tabs.Content>
                    </Tabs.Root>
                </CardContent>
            </Card>
        </div>
    );
}
