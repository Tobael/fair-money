import { useState } from 'react';
import { useI18n } from '../i18n';
import type { Sheet } from '../platform/BrowserSpreadsheet';
import { columns, suggestColumns, tableData, type Field } from '../utils/tableImport';
import type { SplitwiseData } from '../utils/splitwise';
import { currencies } from '../utils/money';
import { Button } from './ui/button';
import { Select } from './ui/input';

export function TableMapping({ sheets, people, onReview }: {
    sheets: Sheet[];
    people: string[];
    onReview: (data: SplitwiseData) => void;
}) {
    const { locale, t } = useI18n();
    const de = locale === 'de';
    const [sheet, setSheet] = useState(0);
    const [header, setHeader] = useState(0);
    const rows = sheets[sheet].rows;
    const names = rows[header] ?? [];
    const [mapping, setMapping] = useState(() => suggestColumns(names));
    const [shares, setShares] = useState<number[]>([]);
    const [equal, setEqual] = useState(false);
    const [currency, setCurrency] = useState('');
    const [error, setError] = useState(false);
    const fields: Record<Field, string> = {
        description: de ? 'Beschreibung' : 'Description',
        amount: de ? 'Betrag' : 'Amount',
        payer: t.addExpense.paidByLabel,
        currency: t.addExpense.currencyLabel,
        date: t.addExpense.date,
        category: t.addExpense.category,
    };
    const available = names.map((name, index) => ({ name, index }))
        .filter(({ name, index }) => name && !Object.values(mapping).includes(index));

    function reset(sheetIndex: number, headerIndex: number) {
        setSheet(sheetIndex);
        setHeader(headerIndex);
        setMapping(suggestColumns(sheets[sheetIndex].rows[headerIndex]));
        setShares([]);
        setEqual(false);
        setError(false);
    }

    return <fieldset className="mt-3 space-y-3">
        {sheets.length > 1 && <label className="block">{de ? 'Tabellenblatt' : 'Worksheet'}
            <Select value={sheet} onChange={event => reset(Number(event.target.value), 0)}>
                {sheets.map(({ name }, i) => <option key={i} value={i}>{name}</option>)}
            </Select>
        </label>}
        <label className="block">{de ? 'Zeile mit Spaltennamen' : 'Header row'}
            <Select value={header} onChange={event => reset(sheet, Number(event.target.value))}>
                {rows.map((row, i) => <option key={i} value={i}>{i + 1} · {row.filter(Boolean).join(' · ').slice(0, 100)}</option>)}
            </Select>
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
            {columns.map(field => <label key={field} className="min-w-0">{fields[field]}
                <Select value={mapping[field]} onChange={event => {
                    const index = Number(event.target.value);
                    setMapping({ ...mapping, [field]: index });
                    setShares(shares.filter(value => value !== index));
                    if (field === 'payer' && index < 0) setEqual(false);
                }}>
                    <option value={-1}>—</option>
                    {names.map((name, i) => name && <option key={i} value={i}
                        disabled={mapping[field] !== i && Object.values(mapping).includes(i)}>{name}</option>)}
                </Select>
            </label>)}
        </div>
        {mapping.currency < 0 && <label className="block">{de ? 'Währung für alle Einträge' : 'Currency for all entries'}
            <Select value={currency} onChange={event => setCurrency(event.target.value)}>
                <option value="">—</option>
                {currencies.map(code => <option key={code}>{code}</option>)}
            </Select>
        </label>}
        <p>{mapping.payer < 0
            ? (de ? 'Ohne Zahler-Spalte wähle die Spalten mit den Salden je Person. Der positive Saldo zeigt, wer bezahlt hat.'
                : 'Without a payer column, select each person’s net balance column. A positive balance identifies the payer.')
            : (de ? 'Wähle die Spalten mit den Anteilen pro Person oder teile gleichmäßig auf alle aktiven Gruppenmitglieder auf.'
                : 'Select the columns containing each person’s share or split equally among all active group members.')}</p>
        <label className="flex items-center gap-2">
            <input type="checkbox" disabled={mapping.payer < 0} checked={equal} onChange={event => setEqual(event.target.checked)} />
            {de ? 'Gleichmäßig auf alle aufteilen' : 'Split equally among everyone'}
        </label>
        {!equal && <div className="flex flex-wrap gap-3">
            {available.map(({ name, index }) => <label key={index} className="flex items-center gap-2 break-all">
                <input type="checkbox" checked={shares.includes(index)} onChange={event => setShares(event.target.checked
                    ? [...shares, index] : shares.filter(value => value !== index))} />{name}
            </label>)}
        </div>}
        {error && <p role="alert">{t.groupDetail.csvError}</p>}
        <Button type="button" disabled={mapping.description < 0 || mapping.amount < 0 ||
            (!equal && !shares.length) || (mapping.currency < 0 && !currency)} onClick={() => {
            try { onReview(tableData(rows.slice(header), mapping, equal ? [] : shares, people, currency)); }
            catch { setError(true); }
        }}>{t.groupDetail.previewLabel}</Button>
    </fieldset>;
}
