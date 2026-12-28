import { parse } from 'csv-parse/browser/esm/sync';
import { expenseDataV3Schema, MAX_AMOUNT_MINOR_UNITS_V3, type ExpenseDataV3, type GroupStateV3 } from '@fair-money/core';
import { amountToMinorUnits, equalParticipantSplits } from './expense-splits';
import { currencies, decimal, precision } from './money';

export type SplitwiseData = {
    names: string[];
    rows: string[][];
    german: boolean;
    numberFormat?: 'de' | 'en';
    payers?: number[];
    equal?: boolean;
    optionalDate?: boolean;
};
export type RowIssue = 'ambiguous' | 'invalid' | 'duplicate' | 'unbalanced';
export type ImportRow = { index: number; description: string; expense?: ExpenseDataV3; issue?: RowIssue };

export function parseSplitwise(source: string): SplitwiseData {
    if (source.length > 2_000_000) throw new Error('CSV too large');
    const delimiter = source.split(/\r?\n/, 1)[0].includes(';') ? ';' : ',';
    const [header, ...records]: string[][] = parse(source, {
        delimiter, bom: true, skip_empty_lines: true, trim: true, relax_column_count: true, max_record_size: 16000,
    });
    if (!header || header.length < 6 || header.length > 105) throw new Error('Invalid header');
    const fields = header.slice(0, 5).map(field => field.trim().toLowerCase());
    const german = fields[0] === 'datum';
    if (header.join(',') === 'Type,Date,Description,Category,Currency,From,To,Amount') {
        return parseStatement(records);
    }
    if (!/^(date|datum),(description|beschreibung),(category|kategorie),(cost|kosten|betrag),(currency|währung)$/.test(fields.join(','))) {
        throw new Error('Invalid header');
    }
    const names = header.slice(5).map(value => value.trim());
    if (names.some(name => !name || name.length > 100)) throw new Error('Invalid name');
    const rows = records.filter(row => row.some(value => value.trim())
        && !(!row[3]?.trim() && /^(total balance|gesamtsaldo|gesamtbilanz|gesamtguthaben)$/i.test(row[1]?.trim())));
    if (!rows.length || rows.length > 1000) throw new Error('Unexpected row count');
    return { names, rows, german };
}

function parseStatement(records: string[][]): SplitwiseData {
    const names: string[] = [];
    const entries: { key: string; fields: string[]; payer: number; shares: Map<number, number>; total: number }[] = [];
    function participant(name: string) {
        if (!name || name.length > 100) throw new Error('Invalid name');
        if (!names.includes(name)) names.push(name);
        if (names.length > 100) throw new Error('Too many people');
        return names.indexOf(name);
    }

    for (const row of records) {
        if (row.length !== 8) throw new Error('Invalid statement');
        const [type, date, description, category, currency, from, to, value] = row;
        if (['Balance', 'Blocked balance', 'Suggested', 'Voided payment', 'Disputed payment', 'Uncounted overpayment'].includes(type)) continue;
        const payment = type === 'Payment' || type === 'Imported payment';
        if (!payment && type !== 'Expense share') throw new Error('Unknown entry');
        const payer = participant(payment ? from : to);
        const recipient = participant(payment ? to : from);
        const amount = amountToMinorUnits(value, precision(currency));
        if (!currencies.includes(currency) || !(amount > 0) || (payment && payer === recipient)) {
            throw new Error('Invalid statement amount');
        }
        // Exports have no expense ID. A repeated participant starts a new expense.
        const fields = [date, description || (payment ? 'Payment' : ''), payment ? 'Payment' : category, currency];
        const key = JSON.stringify([type, fields, payer]);
        let entry = entries.at(-1);
        if (payment || !entry || entry.key !== key || entry.shares.has(recipient)) {
            entry = { key, fields, payer, shares: new Map(), total: 0 };
            entries.push(entry);
        }
        entry.shares.set(recipient, amount);
        entry.total += amount;
        if (entry.total > MAX_AMOUNT_MINOR_UNITS_V3 || entries.length > 1000) throw new Error('Statement limit');
    }
    if (!entries.length) throw new Error('Empty statement');
    return {
        names, german: false, numberFormat: 'en', payers: entries.map(entry => entry.payer),
        rows: entries.map(({ fields: [date, description, category, currency], total, shares }) => {
            const digits = precision(currency);
            return [date, description, category, decimal(total, digits), currency,
                ...names.map((_, index) => decimal(shares.get(index) ?? 0, digits))];
        }),
    };
}

function isoDate(value: string, german: boolean) {
    const parts = value.match(/^(\d{1,2})([./])(\d{1,2})\2(\d{2}|\d{4})$/);
    if (!parts) return value;
    const dayFirst = parts[2] === '.' || german;
    const month = parts[dayFirst ? 3 : 1].padStart(2, '0');
    const day = parts[dayFirst ? 1 : 3].padStart(2, '0');
    return [parts[4].length === 2 ? '20' + parts[4] : parts[4], month, day].join('-');
}

function signature(expense: ExpenseDataV3) {
    return JSON.stringify([expense.expenseDate, expense.description.trim().toLowerCase(), expense.currency,
        expense.amountMinorUnits, expense.paidBy, Object.entries(expense.splits).filter(([, value]) => value).sort()]);
}

function signedAmount(text: string, digits: number, format: SplitwiseData['numberFormat']) {
    const negative = text.startsWith('-');
    const raw = negative ? text.slice(1) : text;
    let normalized = raw;
    if (format) {
        const grouping = format === 'de' ? '.' : ',';
        const separator = format === 'de' ? ',' : '.';
        const [whole, fraction, ...extra] = raw.split(separator);
        if (extra.length || fraction?.includes(grouping)) return NaN;
        if (whole.includes(grouping)) {
            const groups = whole.split(grouping);
            if (!/^\d{1,3}$/.test(groups[0]) || groups.slice(1).some(group => !/^\d{3}$/.test(group))) return NaN;
        }
        normalized = whole.split(grouping).join('') + (fraction === undefined ? '' : '.' + fraction);
    } else {
        if (/^[0-9]+[.,][0-9]{3}$/.test(raw) || (raw.includes(',') && raw.includes('.'))) return NaN;
        normalized = raw.replace(',', '.');
    }
    normalized = normalized.replace(/(\.\d*?)0+$/, '$1');
    return (negative ? -1 : 1) * amountToMinorUnits(normalized, digits);
}

export function previewSplitwise(data: SplitwiseData, ids: string[], group: Pick<GroupStateV3, 'revisions'>): ImportRow[] {
    if (ids.length !== data.names.length || ids.some(id => !id) || new Set(ids).size !== ids.length) return [];
    const seen = new Set<string>();
    for (const revisions of Object.values(group.revisions)) {
        for (const { payload } of revisions) if ('expense' in payload) seen.add(signature(payload.expense));
    }
    return data.rows.map((row, index): ImportRow => {
        const [date, description, category, cost, code, ...shares] = row.map(value => value.trim());
        const item = { index, description: description ?? '' };
        const currency = code?.toUpperCase();
        if ((!date && !data.optionalDate) || !currencies.includes(currency) || shares.length !== ids.length) return { ...item, issue: 'invalid' };
        const digits = precision(currency);
        const amount = signedAmount(cost, digits, data.numberFormat);
        const net = shares.map(value => signedAmount(value || '0', digits, data.numberFormat));
        if (!(amount > 0) || amount > MAX_AMOUNT_MINOR_UNITS_V3 || !net.every(Number.isSafeInteger)) return { ...item, issue: 'invalid' };
        const payer = data.payers?.[index] ?? net.findIndex(n => n > 0);
        if (!data.payers && net.reduce((sum, n) => sum + BigInt(n), 0n) !== 0n) return { ...item, issue: 'unbalanced' };
        if (payer < 0 || payer >= ids.length) return { ...item, issue: 'ambiguous' };
        if (!data.payers && (net.filter(n => n > 0).length !== 1 || net[payer] > amount)) return { ...item, issue: 'ambiguous' };
        if (data.payers && net.some(n => n < 0)) return { ...item, issue: 'invalid' };
        const splits = data.equal ? equalParticipantSplits(ids, amount)
            : Object.fromEntries(ids.map((id, i) => [id, data.payers ? net[i] : (i === payer ? amount : 0) - net[i]]));
        if (Object.values(splits).some(n => n < 0) || Object.values(splits).reduce((sum, n) => sum + BigInt(n), 0n) !== BigInt(amount)) {
            return { ...item, issue: 'unbalanced' };
        }
        const payment = /^(payment|zahlung|rückzahlung)$/i.test(category);
        if (payment && (splits[ids[payer]] !== 0 || Object.values(splits).filter(n => n > 0).length !== 1)) return { ...item, issue: 'ambiguous' };
        const parsed = expenseDataV3Schema.safeParse({
            description, ...(date ? { expenseDate: isoDate(date, data.german) } : {}), amountMinorUnits: amount, currency, paidBy: ids[payer],
            splits,
            ...(category ? { category } : {}), ...(payment ? { importedPayment: true } : {}),
        });
        if (!parsed.success) return { ...item, issue: 'invalid' };
        const key = signature(parsed.data);
        const duplicate = seen.has(key);
        seen.add(key);
        return { ...item, expense: parsed.data, issue: duplicate ? 'duplicate' : undefined };
    });
}
