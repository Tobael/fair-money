import type { SplitwiseData } from './splitwise';

export const columns = ['description', 'amount', 'payer', 'currency', 'date', 'category'] as const;
export type Field = typeof columns[number];
export type Mapping = Record<Field, number>;

const aliases: Record<Field, RegExp> = {
    description: /^(beschreibung|titel|description|title|expense|ausgabe|name|verwendungszweck)$/i,
    amount: /^(betrag|kosten|amount|cost|total|summe|preis|price)$/i,
    payer: /^(bezahlt von|gezahlt von|zahler|paid by|payer|paidby|wer)$/i,
    currency: /^(währung|currency)$/i,
    date: /^(datum|date)$/i,
    category: /^(kategorie|category)$/i,
};

export function suggestColumns(header: string[]): Mapping {
    return Object.fromEntries(columns.map(field => [field, header.findIndex(cell => aliases[field].test(cell.trim()))])) as Mapping;
}

export function tableData(rows: string[][], mapping: Mapping, shares: number[], equalNames: string[], currency: string): SplitwiseData {
    const [header, ...records] = rows;
    if (!header || !records.length || records.length > 1000 || mapping.description < 0 || mapping.amount < 0 || (!shares.length && mapping.payer < 0)) {
        throw new Error('Invalid mapping');
    }
    const names = shares.length ? shares.map(index => header[index]) : equalNames;
    if (!names.length || names.length > 100 || names.some(name => !name || name.length > 100)) throw new Error('Invalid names');
    const lookup = names.map(name => name.trim().toLowerCase());
    if (new Set(lookup).size !== names.length) throw new Error('Duplicate columns');
    const payers: number[] = [];
    const result = records.map(row => {
        const value = (field: Field) => row[mapping[field]]?.trim() ?? '';
        payers.push(lookup.indexOf(value('payer').toLowerCase()));
        const date = value('date');
        const iso = /^\d{5}(?:\.\d+)?$/.test(date)
            ? new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(date)) * 86400000).toISOString().slice(0, 10)
            : date;
        return [iso, value('description'), value('category'), value('amount'), value('currency') || currency,
            ...names.map((_, index) => row[shares[index]] ?? '')];
    });
    return {
        names, rows: result, payers: mapping.payer < 0 ? undefined : payers, equal: !shares.length,
        optionalDate: mapping.date < 0, german: true,
    };
}
