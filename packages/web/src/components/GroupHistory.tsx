import { useEffect, useMemo, useRef, useState } from 'react';
import { GitBranch, ChevronLeft, ChevronRight } from 'lucide-react';
import type { GroupStateV3, SignedOperationV3 } from '@fair-money/core';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { formatMoney } from '../utils/money';
import { Button } from './ui/button';

const pageSize = 32;
const rowHeight = 56;

const labels = {
    GroupCreated: ['Gruppe erstellt', 'Group created'],
    HistoryMerged: ['Verläufe zusammengeführt', 'Branches merged'],
    GroupKeyDistribution: ['Schlüssel verteilt', 'Keys distributed'],
    GroupKeyRotated: ['Gruppenschlüssel erneuert', 'Group key rotated'],
    ParticipantSlotCreated: ['Platz angelegt', 'Slot created'],
    ParticipantSlotRenamed: ['Platz umbenannt', 'Slot renamed'],
    ParticipantSlotDisabled: ['Platz deaktiviert', 'Slot disabled'],
    ParticipantSlotRestored: ['Platz reaktiviert', 'Slot restored'],
    ParticipantSlotReset: ['Platz zurückgesetzt', 'Slot reset'],
    ClaimCapabilityIssued: ['Einladung erstellt', 'Invitation created'],
    ClaimCapabilityRevoked: ['Einladung widerrufen', 'Invitation revoked'],
    ParticipantSlotClaimed: ['Beitritt', 'Member joined'],
    ExpenseCreated: ['Ausgabe', 'Expense'],
    ExpenseCorrected: ['Ausgabe korrigiert', 'Expense corrected'],
    ExpenseVoided: ['Ausgabe gelöscht', 'Expense deleted'],
    SettlementCreated: ['Ausgleich', 'Settlement'],
    SettlementVoided: ['Ausgleich gelöscht', 'Settlement deleted'],
    SettlementDisputed: ['Ausgleich beanstandet', 'Settlement disputed'],
    DeviceAuthorized: ['Gerät autorisiert', 'Device authorized'],
    DeviceRevoked: ['Gerät widerrufen', 'Device revoked'],
} satisfies Record<SignedOperationV3['payload']['type'], [string, string]>;

function describe({ payload }: SignedOperationV3, group: GroupStateV3, locale: string) {
    const name = (id: string) => group.participants[id]?.displayName ?? '—';
    if ('expense' in payload) {
        const { description, amountMinorUnits, currency, paidBy } = payload.expense;
        return [description, formatMoney(BigInt(amountMinorUnits), currency, locale), name(paidBy)].join(' · ');
    }
    if (payload.type === 'SettlementCreated') {
        return [name(payload.from) + ' → ' + name(payload.to), formatMoney(BigInt(payload.amountMinorUnits), payload.currency, locale)].join(' · ');
    }
    if ('displayName' in payload) return payload.displayName;
    if ('participantId' in payload && payload.participantId) return name(payload.participantId);
    if ('deviceName' in payload) return payload.deviceName;
    if (payload.type === 'ExpenseVoided') {
        const previous = group.revisions[payload.expenseId]?.slice().reverse().find(revision => 'expense' in revision.payload);
        return previous && 'expense' in previous.payload ? previous.payload.expense.description : undefined;
    }
    if ('paymentOperationId' in payload) {
        const payment = group.settlements[payload.paymentOperationId];
        if (payment) return formatMoney(BigInt(payment.amountMinorUnits), payment.currency, locale);
    }
    if ('epoch' in payload) return String(payload.epoch);
    return undefined;
}

function HistoryGraph({ group, operations }: { group: GroupStateV3; operations: SignedOperationV3[] }) {
    const { locale } = useI18n();
    const de = locale === 'de';
    const [selected, setSelected] = useState<string>();
    const [page, setPage] = useState(0);
    const focus = useRef<HTMLButtonElement>(null);
    const positions = useMemo(() => new Map(operations.map((op, index) => [op.operationId, index])), [operations]);
    const pageIndex = Math.min(page, Math.max(0, Math.ceil(operations.length / pageSize) - 1));
    const start = pageIndex * pageSize;
    const visible = operations.slice(start, start + pageSize);
    const current = selected ? operations[positions.get(selected) ?? -1] : undefined;
    const parents = current?.parents ?? [];
    const selectedDetail = current && describe(current, group, locale);
    const children = current ? operations.filter(op => op.parents.includes(current.operationId)) : [];

    function jump(id: string) {
        const index = positions.get(id);
        if (index === undefined) return;
        setPage(Math.floor(index / pageSize));
        setSelected(id);
    }

    useEffect(() => {
        if (!selected) return;
        focus.current?.focus({ preventScroll: true });
        focus.current?.scrollIntoView({ block: 'nearest' });

    }, [selected]);

    const edges = visible.flatMap((op, row) => op.parents.map(parent => {
        const index = positions.get(parent);
        if (index === undefined) return null;
        const y = row * rowHeight + rowHeight / 2;
        const from = (index - start) * rowHeight + rowHeight / 2;
        const lane = 12 + Math.min(5, start + row - index) * 5;
        const path = from < 0 ? `M${lane} 0 V${y} H8` : from === y - rowHeight
            ? `M8 ${from} V${y}` : `M8 ${from} H${lane} V${y} H8`;
        const active = selected === op.operationId || selected === parent;
        return <path key={op.operationId + parent} d={path} fill="none" stroke="currentColor"
            className={active ? 'text-forest' : 'text-pine/40'} strokeWidth={active ? 2 : 1.3} />;
    }));

    return (
        <div className="space-y-3 text-sm">
            <p className="text-xs text-muted">
                {de ? 'Die Linien verbinden jeden Eintrag mit seinen direkten Vorgängern. Wähle einen Eintrag, um seinen Verlauf zu verfolgen.'
                    : 'Lines connect each entry to its direct predecessors. Select an entry to follow its history.'}
            </p>
            {operations.length > pageSize && (
                <div className="flex items-center justify-between">
                    <Button variant="ghost" size="icon" disabled={pageIndex === 0} aria-label={de ? 'Frühere Einträge' : 'Earlier entries'}
                        onClick={() => { setPage(pageIndex - 1); setSelected(undefined); }}><ChevronLeft /></Button>
                    <span>{start + 1}–{start + visible.length} / {operations.length}</span>
                    <Button variant="ghost" size="icon" disabled={start + pageSize >= operations.length} aria-label={de ? 'Spätere Einträge' : 'Later entries'}
                        onClick={() => { setPage(pageIndex + 1); setSelected(undefined); }}><ChevronRight /></Button>
                </div>
            )}
            <div className="relative max-h-80 overflow-y-auto">
                <svg aria-hidden="true" className="pointer-events-none absolute top-0 left-0" width="42" height={visible.length * rowHeight}>
                    {edges}
                    {visible.map((op, row) => (
                        <circle key={op.operationId} cx="8" cy={row * rowHeight + rowHeight / 2} r={op.parents.length > 1 ? 5 : 3.5}
                            className={op.operationId === selected ? 'fill-forest' : 'fill-pine'} />
                    ))}
                </svg>
                <ol start={start + 1} className="pl-11">
                    {visible.map((op, row) => {
                        const detail = describe(op, group, locale);
                        const active = selected === op.operationId;
                        return <li key={op.operationId}>
                            <button type="button" ref={active ? focus : undefined} aria-pressed={active}
                                className={`block h-14 w-full rounded-lg px-2 text-left hover:bg-sage ${active ? 'bg-sage' : ''}`}
                                onClick={() => setSelected(active ? undefined : op.operationId)}>
                                <span className="block truncate font-medium">{start + row + 1}. {labels[op.payload.type][de ? 0 : 1]}</span>
                                <span className="block truncate text-xs text-muted">{detail ?? new Date(op.createdAt).toLocaleString(locale)}</span>
                            </button>
                        </li>;
                    })}
                </ol>
            </div>
            {current && <div className="space-y-2 rounded-lg bg-sage p-3">
                <p className="break-words font-medium">{labels[current.payload.type][de ? 0 : 1]}{selectedDetail && ` · ${selectedDetail}`}</p>
                <p className="text-xs text-muted">{new Date(current.createdAt).toLocaleString(locale)} · {current.operationId.slice(0, 10)}</p>
                {([parents, children.map(op => op.operationId)]).map((links, index) => links.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2" key={index}>
                        <span>{index ? (de ? 'Nachfolger' : 'Successors') : (de ? 'Vorgänger' : 'Predecessors')}</span>
                        {links.map(id => <Button key={id} size="sm" variant="secondary" onClick={() => jump(id)}>
                            #{(positions.get(id) ?? -1) + 1}
                        </Button>)}
                    </div>
                ))}
            </div>}
        </div>
    );
}

export function GroupHistory({ group }: { group: GroupStateV3 }) {
    const { locale } = useI18n();
    const { getGroupHistory, lastUpdate } = useApp();
    const [open, setOpen] = useState(false);
    const [operations, setOperations] = useState<SignedOperationV3[] | null>();
    useEffect(() => {
        if (!open) return;
        let active = true;
        getGroupHistory(group.groupId).then(
            result => { if (active) setOperations(result); },
            () => { if (active) setOperations(null); },
        );
        return () => { active = false; };
    }, [open, getGroupHistory, group.groupId, lastUpdate]);

    const de = locale === 'de';
    return (
        <details onToggle={event => setOpen(event.currentTarget.open)} className="text-muted">
            <summary className="cursor-pointer py-2 text-sm">
                <GitBranch className="mr-1 inline size-4" aria-hidden="true" />
                {de ? 'Gruppenverlauf' : 'Group history'} · {group.operationCount}
            </summary>
            {open && <div className="mt-2 text-ink">
                {operations ? <HistoryGraph group={group} operations={operations} />
                    : operations === null ? (de ? 'Verlauf konnte nicht geladen werden.' : 'Could not load history.')
                    : (de ? 'Verlauf wird geladen …' : 'Loading history …')}
            </div>}
        </details>
    );
}
