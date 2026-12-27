import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { Archive, ArchiveRestore, ArrowRight, LogIn, Plus, Users } from 'lucide-react';
import { dashboardTotals } from '../utils/dashboard';
import { formatMoney } from '../utils/money';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CurrencyConversion } from '../components/CurrencyConversion';
import { BrowserGuidance } from '../components/BrowserGuidance';

export function Dashboard() {
    const { groups, setArchived } = useApp();
    const { t, locale } = useI18n();
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    const totals = dashboardTotals(groups);
    const archived = groups.filter(group => group.archived);
    const waiting = groups.some(group => group.waitingForHistory);

    const toggleArchive = async (group: typeof groups[number]) => {
        setBusy(true);
        setFailed(false);
        try {
            await setArchived(group.groupId, !group.archived);
        } catch {
            setFailed(true);
        } finally {
            setBusy(false);
        }
    };

    const groupCards = (items: typeof groups) => (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map(group => {
                const action = group.archived ? t.dashboard.restore : t.dashboard.archive;
                const Icon = group.archived ? ArchiveRestore : Archive;
                return (
                    <article key={group.groupId} className="flex min-w-0 flex-col rounded-xl border border-rule bg-surface shadow-sm">
                        <Link className="flex-1 space-y-3 rounded-xl p-4 hover:bg-sage" to={`/group/${group.groupId}`}>
                            <h3 className="flex items-center justify-between gap-2 text-lg font-semibold">
                                <span className="truncate">{group.name}</span><ArrowRight className="size-4 shrink-0" />
                            </h3>
                            {group.waitingForHistory ? <p className="text-sm">{t.groupDetail.waitingForMemberTitle}</p>
                                : Object.keys(group.balances).length === 0 ? <p className="text-sm text-muted">{t.common.settledUp}</p>
                                    : Object.entries(group.balances).map(([currency, amount]) => (
                                        <div key={currency} className="flex flex-wrap items-center justify-between gap-1 text-sm">
                                            {amount > 0 ? t.common.youAreOwed : t.common.youOwe}
                                            <strong className={amount > 0 ? 'text-green-700' : 'text-red-700'}>
                                                {formatMoney(BigInt(Math.abs(amount)), currency, locale)}
                                            </strong>
                                        </div>
                                    ))}
                        </Link>
                        <div className="flex flex-wrap items-center justify-between gap-1 border-t border-rule px-4 py-1 text-xs text-muted">
                            <span>{!group.waitingForHistory && <>{group.memberCount} {group.memberCount === 1 ? t.common.member : t.common.members}</>}</span>
                            <Button variant="ghost" size="sm" disabled={busy} aria-label={`${action} ${group.name}`} onClick={() => void toggleArchive(group)}>
                                <Icon className="size-4" />{action}
                            </Button>
                        </div>
                    </article>
                );
            })}
        </div>
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h1 className="text-3xl leading-snug font-bold tracking-tight break-words text-ink">{t.dashboard.title}</h1>
                </div>
                {groups.length > 0 && <div className="flex gap-2">
                    <Button asChild variant="secondary" className="flex-1 sm:flex-none"><Link to="/join"><LogIn className="size-4" />{t.dashboard.joinGroup}</Link></Button>
                    <Button asChild className="flex-1 sm:flex-none"><Link to="/create-group"><Plus className="size-4" />{t.dashboard.newGroup}</Link></Button>
                </div>}
            </div>

            <BrowserGuidance />

            {groups.length === 0 ? (
                <Card className="animate-fade-in py-12 text-center">
                    <CardContent className="mx-auto flex max-w-md flex-col items-center gap-4">
                    <div className="flex size-12 items-center justify-center rounded-full bg-limewash"><Users className="size-6" /></div>
                    <div><h3 className="text-xl font-semibold">{t.dashboard.noGroupsTitle}</h3><p className="mt-1 text-sm text-muted">{t.dashboard.noGroupsText}</p></div>
                    <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
                        <Button asChild variant="secondary"><Link to="/join"><LogIn className="size-4" />{t.dashboard.joinGroup}</Link></Button>
                        <Button asChild><Link to="/create-group"><Plus className="size-4" />{t.dashboard.createGroup}</Link></Button>
                    </div>
                    </CardContent>
                </Card>
            ) : (
                <>
                    <section className="space-y-3 rounded-2xl bg-ink p-5 text-white">
                        <h2 className="font-semibold text-limewash">{t.dashboard.summary}</h2>
                        {totals.length === 0 && !waiting && <p>{t.groupDetail.allSettled}</p>}
                        {totals.map(([currency, { owed, owes }]) => (
                            <dl key={currency} className="grid gap-2 border-t border-white/25 pt-3 sm:grid-cols-3">
                                {([[t.dashboard.net, owed - owes], [t.common.youAreOwed, owed], [t.common.youOwe, owes]] as const).map(([label, amount]) => (
                                    <div key={label} className="flex flex-wrap items-center justify-between gap-1 first:text-gold sm:block">
                                        <dt className="text-sm text-white/85">{label}</dt>
                                        <dd className="text-lg font-semibold tabular-nums">{formatMoney(amount, currency, locale)}</dd>
                                    </div>
                                ))}
                            </dl>
                        ))}
                        {totals.length > 0 && <CurrencyConversion rows={[
                            { label: t.dashboard.net, amounts: totals.map(([currency, { owed, owes }]) => ({ currency, amount: owed - owes })) },
                            { label: t.common.youAreOwed, amounts: totals.map(([currency, { owed }]) => ({ currency, amount: owed })) },
                            { label: t.common.youOwe, amounts: totals.map(([currency, { owes }]) => ({ currency, amount: owes })) },
                        ]} />}
                        {waiting && <p className="text-sm">{t.dashboard.incomplete}</p>}
                    </section>
                    {failed && <p role="alert" className="text-sm text-red-700">{t.dashboard.archiveFailed}</p>}
                    {groupCards(groups.filter(group => !group.archived))}
                    {archived.length > 0 && (
                        <details open={archived.length === groups.length}>
                            <summary className="cursor-pointer font-semibold">{t.dashboard.archived} ({archived.length})</summary>
                            <p className="my-3 text-sm text-muted">{t.dashboard.archiveHint}</p>
                            {groupCards(archived)}
                        </details>
                    )}
                </>
            )}
        </div>
    );
}
