import { decimal } from './money';

export function equalParticipantSplits(
    participantIds: readonly string[],
    amountMinorUnits: number,
    excluded: ReadonlySet<string> = new Set(),
): Record<string, number> {
    const eligible = participantIds.filter((participantId) => !excluded.has(participantId));
    if (eligible.length === 0) throw new Error('At least one participant must be included');
    const base = Math.floor(amountMinorUnits / eligible.length);
    const remainder = amountMinorUnits - base * eligible.length;
    const eligibleIndex = new Map(eligible.map((participantId, index) => [participantId, index]));
    return Object.fromEntries(participantIds.map((participantId) => {
        const index = eligibleIndex.get(participantId);
        return [participantId, index === undefined ? 0 : base + (index < remainder ? 1 : 0)];
    }));
}

export function amountToMinorUnits(value: string, digits = 2): number {
    const input = value.trim().replace(',', '.');
    if (!/^\d*(?:\.\d*)?$/.test(input) || !/\d/.test(input)) return NaN;
    const [whole, fraction = ''] = input.split('.');
    if (fraction.length > digits) return NaN;
    const minor = Number(whole + fraction.padEnd(digits, '0'));
    return Number.isSafeInteger(minor) ? minor : NaN;
}

/** Largest remainder allocation with participant order as a stable tie breaker. */
export function weightedSplits(ids: string[], amount: number, weights: number[], percentage: boolean) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || weights.length !== ids.length
        || weights.some(weight => !Number.isSafeInteger(weight) || weight < 0)) return null;
    const sum = weights.reduce((total, weight) => total + BigInt(weight), 0n);
    if (!sum || (percentage && sum !== 10000n)) return null;
    const rows = ids.map((id, index) => {
        const product = BigInt(amount) * BigInt(weights[index]);
        return { id, share: Number(product / sum), remainder: product % sum };
    });
    let extra = amount - rows.reduce((total, row) => total + row.share, 0);
    for (const row of rows.slice().sort((a, b) => Number(b.remainder - a.remainder))) {
        if (!extra) break;
        row.share++;
        extra--;
    }
    return Object.fromEntries(rows.map(row => [row.id, row.share]));
}

export function rebalanceCustomSplits(
    participantIds: readonly string[],
    amount: string,
    excluded: ReadonlySet<string>,
    manual: ReadonlySet<string>,
    current: Readonly<Record<string, string>>,
    digits = 2,
): Record<string, string> {
    const automatic = participantIds.filter((id) => !excluded.has(id) && !manual.has(id));
    const remaining = participantIds
        .filter((id) => !excluded.has(id) && manual.has(id))
        .reduce((total, id) => total - amountToMinorUnits(current[id] || '0', digits), amountToMinorUnits(amount, digits));
    const shares = automatic.length === 0 ? {} : equalParticipantSplits(automatic, remaining >= 0 ? remaining : 0);
    return Object.fromEntries(participantIds.map((id) => [
        id,
        manual.has(id) && !excluded.has(id) ? (current[id] ?? '') : decimal(shares[id] ?? 0, digits),
    ]));
}
