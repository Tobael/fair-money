import { describe, expect, it } from 'vitest';
import { itemAmount, parseReceipt, receiptPriceCutoff } from './receipt';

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

describe('receipt items', () => {
    it('counts returns, deposits and weighed goods once and skips unit prices and card payments', () => {
        const receipt = parseReceipt(`VERKAUFSBELEG
Menge Artikel Summe in €
-1 x Leergut-Beleg -29,66 B
2 x Gemüse 2,98 C
2 St. x 1,49 EUR/St.
1 x Sellerie lose
0,654 kg x 1,69 EUR/kg 1,11 C
Pfand 1,50 B
ZU BEZAHLEN * 58,21
Kartenzahlung EUR 58,21`, 'USD');
        expect(receipt.amount).toBe('58.21');
        expect(receipt.items?.map(item => itemAmount(item.amount, 2))).toEqual([-2966, 298, 111, 150]);
        expect(receipt.items?.[2].label).toBe('1 x Sellerie lose');
    });

    it('cuts the price column before a partially recognized total and the payment below it', () => {
        const prices = [10, 30, 50, 70].map(y0 => ({ bbox: { y0, y1: y0 + 10 } }));
        expect(receiptPriceCutoff({ y0: 53, y1: 63 }, prices)).toBe(50);
        expect(receiptPriceCutoff({ y0: 53, y1: 63 }, prices.slice(0, 2))).toBe(53);
        expect(parseReceipt('Brot 2,00\nMilch 1,00\nSumme 3,00\nBar 3,00', 'EUR').items).toHaveLength(2);
    });

    it('accepts price-only rows and rejects excess precision', () => {
        expect(parseReceipt('1,25\n1,25\nTotal 2,50', 'EUR').items).toHaveLength(2);
        expect(itemAmount('1,234', 2)).toBeNaN();
    });
});
