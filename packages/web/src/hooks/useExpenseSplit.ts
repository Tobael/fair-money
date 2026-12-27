import { useState } from 'react';
import { MAX_AMOUNT_MINOR_UNITS_V3 } from '@fair-money/core';
import { amountToMinorUnits, equalParticipantSplits, rebalanceCustomSplits, weightedSplits } from '../utils/expense-splits';
import { decimal, precision } from '../utils/money';

type Mode = 'equal' | 'custom' | 'percent' | 'shares';
export type SplitMember = { participantId: string; displayName: string };

export function useExpenseSplit(members: SplitMember[], amount: string, currency: string, initial?: Record<string, number>) {
    const ids = members.map(member => member.participantId);
    const digits = precision(currency);
    const [mode, setMode] = useState<Mode>(initial ? 'custom' : 'equal');
    const [excluded, setExcluded] = useState(() => new Set(initial ? ids.filter(id => !initial[id]) : []));
    const [values, setValues] = useState<Record<string, string>>(() => initial
        ? Object.fromEntries(ids.map(id => [id, decimal(initial[id] ?? 0, digits)])) : {});
    const [manual, setManual] = useState(() => new Set<string>());
    const eligible = ids.filter(id => !excluded.has(id));
    const total = amountToMinorUnits(amount, digits);
    const percent = mode === 'percent';
    const inputs = mode === 'shares' ? Object.fromEntries(ids.map(id => [id, values[id] ?? '1']))
        : initial && mode === 'custom' && !manual.size && Object.keys(values).length ? values
            : rebalanceCustomSplits(ids, percent ? '100' : amount, excluded, manual, values, percent ? 2 : digits);
    const parts = ids.map(id => excluded.has(id) ? 0 : amountToMinorUnits(inputs[id], mode === 'custom' ? digits : 2));
    const validParts = parts.every(Number.isSafeInteger);
    const sum = validParts ? parts.reduce((acc, n) => acc + n, 0) : NaN;
    function preview() {
        if (!(total > 0) || total > MAX_AMOUNT_MINOR_UNITS_V3 || !eligible.length) return null;
        if (mode === 'equal') return equalParticipantSplits(ids, total, excluded);
        if (mode === 'custom') return sum === total ? Object.fromEntries(ids.map((id, i) => [id, parts[i]])) : null;
        return weightedSplits(ids, total, parts, percent);
    }
    const splits = preview();

    function switchMode(next: Mode) {
        if (next === mode) return;
        setMode(next);
        setManual(new Set());
        setValues({});
    }

    function toggle(id: string) {
        const next = new Set(excluded);
        if (next.has(id)) next.delete(id);
        else if (eligible.length > 1) next.add(id);
        setExcluded(next);
        const fixed = new Set(manual);
        fixed.delete(id);
        setManual(fixed);
        if (!fixed.size && mode !== 'shares') setValues({});
    }

    function setSplits(splits: Record<string, number>, unit: string) {
        setMode('custom');
        setExcluded(new Set(ids.filter(id => !splits[id])));
        setManual(new Set(ids));
        setValues(Object.fromEntries(ids.map(id => [id, decimal(splits[id] ?? 0, precision(unit))])));
    }

    return { weights: mode === 'equal' ? ids.map(id => excluded.has(id) ? 0 : 1) : parts, members, currency, amount, digits, mode, eligible, excluded, total, splits, inputs, validParts, sum, percent,
        switchMode, toggle, setSplits, setValue(id: string, value: string) {
            setManual(new Set(manual).add(id));
            setValues({ ...values, [id]: value });
        } };
}
