import { parseDailyRates, type DailyRates } from '../utils/exchangeRates';
import { browserPreferences, savePreference } from './BrowserPreferences';

const cacheKey = 'fair-money:ecb-rates-v1';
const endpoint = 'https://api.frankfurter.dev/v2/rates?providers=ECB&base=EUR';
const refreshInterval = 60 * 60 * 1000;

type Cache = { checked: number; data: DailyRates };
let memory: Cache | undefined;
let pending: Promise<DailyRates> | undefined;

export function cachedRates(): DailyRates | undefined {
    if (!memory) {
        try {
            const raw = browserPreferences.getItem(cacheKey);
            if (!raw || raw.length > 32000) return;
            const { checked, rows } = JSON.parse(raw);
            if (!Number.isSafeInteger(checked) || checked < 0 || checked > Date.now()) return;
            memory = { checked, data: parseDailyRates(rows) };
        } catch { return; }
    }
    return memory.data;
}

async function download(): Promise<DailyRates> {
    const response = await fetch(endpoint, {
        credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
        signal: AbortSignal.timeout(10000), cache: 'no-cache',
    });
    if (!response.ok) throw new Error('Rates unavailable');
    const text = await response.text();
    if (text.length > 32000) throw new Error('Invalid response');
    const rows = JSON.parse(text);
    const data = parseDailyRates(rows);
    if (data.date > new Date().toISOString().slice(0, 10) || (memory && data.date < memory.data.date)) {
        throw new Error('Invalid rate date');
    }
    const checked = Date.now();
    memory = { checked, data };
    savePreference(browserPreferences, cacheKey, JSON.stringify({ checked, rows }));
    return data;
}

export function loadRates(): Promise<DailyRates> {
    cachedRates();
    if (memory && Date.now() - memory.checked < refreshInterval) return Promise.resolve(memory.data);
    pending ??= download().finally(() => { pending = undefined; });
    return pending;
}
