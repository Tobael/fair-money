import { useEffect, useId, useState } from 'react';
import { useI18n } from '../i18n';
import { cachedRates, loadRates } from '../platform/BrowserExchangeRates';
import { browserPreferences, savePreference } from '../platform/BrowserPreferences';
import { convertAmounts, type CurrencyAmount } from '../utils/exchangeRates';
import { formatMoney } from '../utils/money';
import { Select } from './ui/input';

const targetKey = 'fair-money:display-currency';

function preferredCurrency() {
    try {
        const code = browserPreferences.getItem(targetKey);
        return code && /^[A-Z]{3}$/.test(code) ? code : 'EUR';
    } catch { return 'EUR'; }
}

export function CurrencyConversion({ rows }: {
    rows: { id?: string; label: string; amounts: CurrencyAmount[] }[];
}) {
    const { locale } = useI18n();
    const de = locale === 'de';
    const id = useId();
    const [target, setTarget] = useState(preferredCurrency);
    const [rates, setRates] = useState(cachedRates);
    const [failed, setFailed] = useState(false);
    const sources = new Set(rows.flatMap(row => row.amounts.map(item => item.currency)));
    const options = Object.keys(rates?.rates ?? { EUR: 1, USD: 1, CHF: 1, GBP: 1 });
    const display = options.includes(target) ? target : 'EUR';
    const needed = sources.size > 1 || (sources.size === 1 && !sources.has(display));
    useEffect(() => {
        if (!sources.size) return;
        let active = true;
        const refresh = () => {
            loadRates().then(data => {
                if (active) {
                    setRates(data);
                    setFailed(false);
                }
            }, () => { if (active) setFailed(true); });
        };
        refresh();
        const timer = window.setInterval(refresh, 60 * 60 * 1000);
        window.addEventListener('online', refresh);
        return () => {
            active = false;
            window.clearInterval(timer);
            window.removeEventListener('online', refresh);
        };
    }, [sources.size]);

    if (!sources.size) return null;
    return (
        <section className="space-y-2 border-t border-current/15 pt-3 text-sm">
            <div className="flex items-center justify-between gap-2">
                <label htmlFor={id} className="font-medium">{de ? 'Umrechnung in' : 'Convert to'}</label>
                <Select id={id} className="h-10 w-24" value={display} onChange={event => {
                    setTarget(event.target.value);
                    savePreference(browserPreferences, targetKey, event.target.value);
                }}>
                    {options.sort().map(code => <option key={code}>{code}</option>)}
                </Select>
            </div>
            {needed && rates && <>
                <dl className="space-y-1">
                    {rows.map(({ id, label, amounts }) => {
                        const value = convertAmounts(amounts, display, rates);
                        return <div key={id ?? label} className="flex flex-wrap justify-between gap-2">
                            <dt className="break-all">{label}</dt>
                            <dd className="font-semibold tabular-nums">{value === null
                                ? (de ? 'Kurs fehlt' : 'Rate unavailable')
                                : '≈ ' + formatMoney(value, display, locale)}</dd>
                        </div>;
                    })}
                </dl>
                <p className="text-xs opacity-85">
                    {de ? 'EZB-Referenzkurs' : 'ECB reference rate'} · {new Date(rates.date + 'T12:00:00').toLocaleDateString(locale)}
                    {failed && (de ? ' · Gespeichert' : ' · Cached')}
                </p>
            </>}
            {needed && !rates && <p role="status" className="text-xs">{failed
                ? (de ? 'Tageskurse nicht verfügbar.' : 'Daily rates unavailable.')
                : (de ? 'Tageskurse werden geladen …' : 'Loading daily rates …')}</p>}
        </section>
    );
}
