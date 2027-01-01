import NumberFlow from '@number-flow/react';
import { useI18n } from '../i18n';
import { moneyDisplay } from '../utils/money';

const timing = { duration: 300, easing: 'ease-out' };

export function Money({ amount, currency }: { amount: bigint | number; currency: string }) {
    const { locale } = useI18n();
    const value = moneyDisplay(BigInt(amount), currency, locale);
    return typeof value === 'string'
        ? <span className="tabular-nums [overflow-wrap:anywhere]">{value}</span>
        : <NumberFlow transformTiming={timing} className="tabular-nums" value={value} locales={locale} format={{ style: 'currency', currency }} />;
}

export function Count({ value }: { value: number }) {
    const { locale } = useI18n();
    return <NumberFlow transformTiming={timing} value={value} locales={locale} className="tabular-nums" />;
}
