export interface Settlement {
    from: string;
    to: string;
    amount: number;
}

export function hasOpenBalance(balances: Record<string, Record<string, number>>, participantId: string): boolean {
    return Object.values(balances).some(currency => (currency[participantId] ?? 0) !== 0);
}

export function computeSettlements(balances: ReadonlyMap<string, number>): Settlement[] {
    const entries = [...balances].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    const debtors = entries.filter(([, amount]) => amount < 0);
    const creditors = entries.filter(([, amount]) => amount > 0);
    const byAmount = new Map<number, string[]>();
    for (const [id, amount] of creditors.slice().reverse()) {
        const ids = byAmount.get(amount) ?? [];
        ids.push(id);
        byAmount.set(amount, ids);
    }

    const matched = new Set<string>();
    const exact: Settlement[] = [];
    for (const [from, debt] of debtors) {
        const to = byAmount.get(-debt)?.pop();
        if (to === undefined) continue;
        matched.add(from);
        matched.add(to);
        exact.push({ from, to, amount: -debt });
    }

    // Exact matches can also break up a larger balanced subset. Keep the shorter plan.
    const ordered = settleInOrder(debtors, creditors);
    if (!exact.length || ordered.length === Math.max(debtors.length, creditors.length)) return ordered;
    const unmatched = ([id]: [string, number]) => !matched.has(id);
    const alternative = exact.concat(settleInOrder(debtors.filter(unmatched), creditors.filter(unmatched)));
    return alternative.length < ordered.length ? alternative : ordered;
}

function settleInOrder(debtors: [string, number][], creditors: [string, number][]): Settlement[] {
    const payments: Settlement[] = [];
    let index = 0;
    let credit = creditors[index]?.[1] ?? 0;
    for (const [from, balance] of debtors) {
        let debt = -balance;
        while (debt > 0 && credit > 0) {
            const amount = Math.min(debt, credit);
            payments.push({ from, to: creditors[index]![0], amount });
            debt -= amount;
            credit -= amount;
            if (credit === 0) credit = creditors[++index]?.[1] ?? 0;
        }
    }
    return payments;
}
