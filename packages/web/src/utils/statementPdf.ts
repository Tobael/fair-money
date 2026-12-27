import type { GroupStateV3 } from '@fair-money/core';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { formatMoney, localDate } from './money';
import { paymentPlans } from './statement';

export function statementDocument(group: GroupStateV3, locale: string, logo: string): TDocumentDefinitions {
    const de = locale === 'de';
    const name = (id: string) => group.participants[id].displayName;
    const money = (amount: number, currency: string) => formatMoney(BigInt(amount), currency, locale);
    const content: Content[] = [
        { text: group.groupName, fontSize: 24, bold: true, color: '#113f32' },
        { text: new Date().toLocaleDateString(locale, { dateStyle: 'long' }), color: '#456457', margin: [0, 4, 0, 16] },
    ];
    function heading(text: string) {
        content.push({ text, bold: true, color: '#113f32', fontSize: 14, margin: [0, 16, 0, 6] });
    }
    function line(text: string, value: string) {
        content.push({
            columns: [{ text, width: '*' }, { text: value, width: 130, alignment: 'right', bold: true }],
            columnGap: 12, margin: [0, 4, 0, 4], unbreakable: true,
        });
    }
    const expenses = Object.values(group.expenses).filter(entry => entry.status === 'effective');
    const totals = new Map<string, bigint>();
    for (const { expense } of expenses) {
        if (!expense.importedPayment) totals.set(expense.currency, (totals.get(expense.currency) ?? 0n) + BigInt(expense.amountMinorUnits));
    }
    const people = Object.keys(group.participants);
    const rows = expenses.map(({ expense, createdAt }) => ({
        title: expense.description,
        date: expense.expenseDate ?? '',
        createdAt: createdAt ?? 0,
        payer: expense.paidBy,
        amount: expense.amountMinorUnits,
        currency: expense.currency,
        splits: expense.splits,
        counted: true,
    }));
    for (const payment of Object.values(group.settlements)) {
        const status = payment.voidedAt ? (de ? 'Gelöscht' : 'Voided')
            : payment.disputedAt ? (de ? 'Beanstandet' : 'Disputed')
            : payment.exceedsBalance ? (de ? 'Nicht angerechnet' : 'Not counted') : '';
        rows.push({
            title: [de ? 'Zahlung' : 'Payment', status].filter(Boolean).join(' · '),
            date: '', createdAt: payment.createdAt, payer: payment.from,
            amount: payment.amountMinorUnits, currency: payment.currency,
            splits: { [payment.to]: payment.amountMinorUnits }, counted: !status,
        });
    }
    rows.sort((a, b) => a.createdAt - b.createdAt);
    const shortDate = (date: string) => date ? new Date(date + 'T12:00:00').toLocaleDateString(locale, {
        day: '2-digit', month: '2-digit', year: '2-digit',
    }) : '–';
    const pageSize = 5;
    for (let offset = 0; rows.length && offset < people.length; offset += pageSize) {
        const visible = people.slice(offset, offset + pageSize);
        const headers = [de ? 'Titel' : 'Title', de ? 'Betrag' : 'Amount', de ? 'Von' : 'From',
            de ? 'Datum' : 'Date', de ? 'Erstellt am' : 'Created', ...visible.map(name)];
        const body: TableCell[][] = [headers.map((text, index) => ({
            text, bold: true, fillColor: index < 5 ? '#e6eee6' : '#e2f2c8', alignment: index === 0 ? 'left' : 'center',
        }))];
        for (const row of rows) {
            const values: TableCell[] = visible.map(id => {
                const share = row.splits[id] ?? 0;
                const paid = row.payer === id;
                return {
                    fillColor: '#faf9f2',
                    alignment: 'right',
                    stack: [
                        ...(paid && row.counted ? [{ text: money(row.amount, row.currency), color: '#14543d', bold: true }] : []),
                        ...(share && row.counted ? [{ text: money(-share, row.currency), color: '#a12d28' }] : []),
                    ],
                };
            });
            body.push([
                { text: row.title, color: row.counted ? '#113f32' : '#456457' },
                { text: money(row.amount, row.currency), alignment: 'right', bold: true },
                name(row.payer), shortDate(row.date), shortDate(row.createdAt ? localDate(row.createdAt) : ''),
                ...values,
            ]);
        }
        content.push({
            pageBreak: offset ? 'before' : undefined,
            fontSize: 9,
            table: { headerRows: 1, dontBreakRows: true, widths: ['*', 76, 80, 52, 58, ...visible.map(() => 78)], body },
            layout: {
                hLineWidth: i => i === 1 ? 1.5 : .5,
                hLineColor: i => i === 1 ? '#ffda80' : '#c9d6c6',
                vLineWidth: () => 0,
                paddingLeft: () => 5, paddingRight: () => 5, paddingTop: () => 6, paddingBottom: () => 6,
            },
        });
    }
    if (totals.size) heading(de ? 'Gesamtausgaben' : 'Total expenses');
    for (const [currency, total] of totals) line(currency, formatMoney(total, currency, locale));
    heading(de ? 'Salden' : 'Balances');
    const plans = paymentPlans(group);
    if (!plans.some(plan => plan.entries.length)) content.push(de ? 'Alles ausgeglichen' : 'All settled up');
    for (const { currency, entries, blocked } of plans) {
        for (const [id, amount] of entries) line(name(id), money(amount, currency));
        if (blocked) content.push(de ? 'Deaktivierte Plätze mit offenem Saldo' : 'Disabled slots with open balances');
    }
    if (plans.some(plan => plan.payments.length)) {
        heading(de ? 'Ausgleichsvorschläge' : 'Suggested payments');
        if (Object.values(group.settlements).some(entry => entry.concurrent)) {
            content.push(de ? 'Vor dem Überweisen parallel erfasste Zahlungen prüfen.' : 'Check parallel payment entries before transferring money.');
        }
        for (const { currency, payments } of plans) {
            for (const { from, to, amount } of payments) line(name(from) + (de ? ' zahlt an ' : ' pays ') + name(to), money(amount, currency));
        }
    }
    return {
        pageSize: 'A4',
        pageOrientation: 'landscape',
        pageMargins: [32, 54, 32, 40],
        header: () => ({
            columns: [
                { image: logo, width: 20 },
                { text: 'Fair Money', bold: true, fontSize: 11, margin: [8, 3, 0, 0] },
            ],
            margin: [32, 17, 32, 0],
        }),
        defaultStyle: { fontSize: 10, color: '#113f32', lineHeight: 1.2 },
        footer: (page, count) => ({
            text: 'Fair Money    ·    ' + page + ' / ' + count, alignment: 'right', margin: [40, 12, 40, 0],
            fontSize: 9, color: '#456457',
        }),
        content,
    };
}

export async function downloadStatementPdf(group: GroupStateV3, locale: string) {
    const [module, fonts] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
    const pdf = module.default;
    pdf.addVirtualFileSystem(fonts.default);
    const response = await fetch('/euro-lock-192.png');
    if (!response.ok) throw new Error('Logo unavailable');
    const logo = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        response.blob().then(blob => reader.readAsDataURL(blob), reject);
    });
    await pdf.createPdf(statementDocument(group, locale, logo)).download('fair-money.pdf');
}
