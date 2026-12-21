export interface PersonalGroup {
    balances: Record<string, number>;
    waitingForHistory?: boolean;
}

export function personalBalances(balances: Record<string, Record<string, number>>, participantId: string) {
    return Object.fromEntries(Object.entries(balances)
        .map(([currency, amounts]) => [currency, amounts[participantId] ?? 0] as const)
        .filter(([, amount]) => amount !== 0)
        .sort(([a], [b]) => a.localeCompare(b)));
}

export function dashboardTotals(groups: PersonalGroup[]) {
    const totals = new Map<string, { owed: bigint; owes: bigint }>();
    for (const group of groups) {
        if (group.waitingForHistory) continue;
        for (const [currency, amount] of Object.entries(group.balances)) {
            if (!amount) continue;
            const total = totals.get(currency) ?? { owed: 0n, owes: 0n };
            if (amount > 0) total.owed += BigInt(amount);
            else total.owes -= BigInt(amount);
            totals.set(currency, total);
        }
    }
    return [...totals].sort(([a], [b]) => a.localeCompare(b));
}
