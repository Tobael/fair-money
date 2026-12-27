import { describe, expect, it } from 'vitest';
import { parseReceipt } from './receipt';

describe('receipt suggestions', () => {
    it('recognizes a merchant and total without using sales tax, tendered cash or change', () => {
        expect(parseReceipt('Kaffeehaus Morgen\nDatum: 27.12.2026\nMwSt. 1,28 EUR\nGesamtbetrag 19,50 EUR\nGegeben 20,00 EUR\nRückgeld 0,50 EUR', 'USD'))
            .toEqual({ description: 'Kaffeehaus Morgen', amount: '19.50', currency: 'EUR', date: '2026-12-27' });
    });

    it('reads an English total and distinguishes a currency code from a dollar sign', () => {
        expect(parseReceipt('Corner Shop\n12/27/2026\nSubtotal $4.00\nGrand total: $4.99', 'USD'))
            .toEqual({ description: 'Corner Shop', amount: '4.99', currency: undefined, date: '2026-12-27' });
        expect(parseReceipt('Total USD 1,234.50', 'EUR')).toMatchObject({ amount: '1234.50', currency: 'USD' });
        expect(parseReceipt('Total\n€ 1.234,50', 'EUR')).toMatchObject({ amount: '1234.50', currency: 'EUR' });
    });

    it('leaves conflicting totals, invalid dates and ambiguous dates unset', () => {
        expect(parseReceipt('Total 12.50\nTotal 14.50\n03/04/2026', 'EUR')).toMatchObject({ amount: undefined, date: undefined });
        expect(parseReceipt('31.02.2026\nGesamt 100,00 EUR', 'EUR').date).toBeUndefined();
        expect(parseReceipt('Subtotal 12.00\nRückgeld 5.00', 'EUR').amount).toBeUndefined();
        expect(parseReceipt('Total -10.00', 'EUR').amount).toBeUndefined();
    });
});
