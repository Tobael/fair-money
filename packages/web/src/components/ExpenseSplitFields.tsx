import { Money } from './Money';
import { Check, X } from 'lucide-react';
import { useI18n } from '../i18n';
import type { useExpenseSplit } from '../hooks/useExpenseSplit';
import { decimal } from '../utils/money';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';

export function ExpenseSplitFields({ split }: { split: ReturnType<typeof useExpenseSplit> }) {
    const { t } = useI18n();
    const labels = t.addExpense;
    const { members, currency, amount, digits, mode, eligible, excluded, total, splits, inputs, validParts, sum, percent,
        switchMode, toggle, setValue } = split;
    return (
        <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">{labels.splitLabel}</legend>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-sage p-1 sm:grid-cols-4">
                {(['equal', 'custom', 'percent', 'shares'] as const).map(item => (
                    <Button key={item} type="button" size="sm" variant={mode === item ? 'default' : 'ghost'} aria-pressed={mode === item}
                        onClick={() => switchMode(item)}>{labels[item]}</Button>
                ))}
            </div>
            <p className="text-xs text-muted">{mode === 'custom' || percent ? labels.customSplitHelp : labels.selectPeople}</p>
            {members.map(({ participantId: id, displayName }) => (
                <div key={id} className={`flex flex-wrap items-center gap-2 rounded-lg border border-rule p-2 text-sm ${excluded.has(id) ? '' : 'bg-sage/60'}`}>
                    <Button type="button" variant="ghost" size="sm" className="min-w-20 flex-1 justify-start px-1" onClick={() => toggle(id)}
                        aria-pressed={!excluded.has(id)} disabled={!excluded.has(id) && eligible.length === 1}>
                        {excluded.has(id) ? <X className="size-4" /> : <Check className="size-4 text-emerald-700" />}
                        <span className="truncate">{displayName}</span>
                    </Button>
                    {mode !== 'equal' && <label className="flex items-center gap-1">
                        <Input className="w-24 text-right" inputMode="decimal" value={excluded.has(id) ? '0' : inputs[id]}
                            aria-label={displayName} maxLength={24} disabled={excluded.has(id)} onChange={event => {
                                setValue(id, event.target.value);
                            }} />{percent && '%'}
                    </label>}
                    {splits && mode !== 'custom' && <strong><Money amount={splits[id]} currency={currency} /></strong>}
                </div>
            ))}
            {amount && !splits && <Alert>{!(total > 0) || !validParts ? labels.invalidAmount : percent ? labels.percentHint
                : mode === 'custom' ? labels.splitMismatch(decimal(sum, digits), decimal(total, digits)) : labels.weightsHint}</Alert>}
        </fieldset>
    );
}
