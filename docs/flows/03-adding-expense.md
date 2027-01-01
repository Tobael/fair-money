# Expenses and settlements

With participants in the group, record what each person paid and how the cost should be shared. A participant can be included before they join.

## Add an expense

1. Open the group and select **Add expense**.
2. Enter the description, amount and currency. The form defaults to today and selects you as payer. Change either field if needed and optionally enter a category.
3. Tap names to include or exclude people. Choose **Equal**, **Custom**, **Percent** or **Shares**. Review each amount before saving.

Splitting EUR 120 equally among three people gives EUR 40 each. Shares of 2, 1 and 1 allocate EUR 60, 30 and 30. Percentages must add up to 100. For amounts and percentages the form distributes the remainder among untouched fields. Weighted splits award leftover minor units to the largest fractions first, using participant order for ties.

The form uses the currency’s decimal precision. The group stores the exact shares in the original currency, so editing or repeating an expense opens the same amounts.

## Scan a receipt

When adding an expense, choose **Take receipt photo** or **Choose image**. Photograph the receipt straight on in even light. Include the price column and the total. The image can be up to 15 MB.

1. Compare the printed total with the item sum. Tap a price to correct it. Open the arrow on a row to edit its name, change the sign with **±** or remove the row.
2. Select one or more items and choose **Split**. Tap the participants and choose **Equal**, **Custom**, **Percent** or **Shares**. You can also split a single item from its row. Items without an assignment are shared equally among everyone.
3. **Apply selection** copies the subtotal and calculated shares to the form. **Apply total** uses the printed amount. Check the currency, date and split before saving.

### How recognition works

Fair Money adjusts local contrast to make text in shadows easier to read. A web worker runs [Tesseract.js](https://github.com/naptha/tesseract.js) with the WebAssembly build of Tesseract. The app includes English and German language models.

Optical character recognition (OCR) returns the text and the position of each line. Fair Money looks for amounts and labels such as **Total**. When it detects a separate price column, it reads names and prices separately and checks individual amounts. This helps distinguish unit prices from line totals.

Folds, faint print and closely spaced numbers can lead to missing or incorrect prices. When the app detects a price column, each item includes a crop of the original photo. Check the prices even when the totals agree.

After the app finishes loading, the browser keeps the OCR engine and models available offline. The photo stays on your device during review. Fair Money keeps it out of the group history and the relay. Only the expense details you save become part of the signed history.

## Daily currency conversion

Choose **Convert to** when entering an expense, viewing group balances or checking your dashboard. The approximate value uses the latest available [ECB reference rates](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html), with the publication date shown beside the result. Weekends and holidays can mean an earlier date. When amounts are shown, this view can automatically download the public rate table from [Frankfurter](https://frankfurter.dev/) even before you choose a different currency. Your device sends no group data, amounts or currency selections. The last saved table works offline. If a rate is missing, the app shows **Rate unavailable** for the affected total.

The conversion is for reference. Expenses, shares and payments stay in their original currencies. The display currency is saved in this browser.

## Search and edit

Search descriptions, categories and payer names. Combine category, payer, currency and date filters. Totals reflect visible expenses by currency. Expand an expense to inspect the original split, corrections and current version. **Deleted expenses** retains the history of removed records.

**Repeat expense** copies the data with today’s date. **Edit expense** adds a correction with an optional reason. **Remove** voids the entry and preserves the original record.

## Settle balances

Send money outside the app. Use **Record payment** to enter what you actually paid. A payment of EUR 3.25 against EUR 10 leaves EUR 6.75. Payments affect balances and leave expense totals unchanged.

Compare parallel records with actual transfers. If a payment was entered twice, the payer can void the extra record in **Payment history**. This does not transfer money back. For previously disabled participants the group creator can **Reopen slot** and issue a new invitation. The slot keeps its balance.

The dashboard includes archived groups in totals. Archiving applies only on this device and resets on identity import.

## Share and import

Open **Manage group** beside **Add expense**. The **Export** tab offers a preview, a PDF and a CSV. The PDF shows each person’s payments in green and shares in red. Both files are unencrypted. For device transfer use the [encrypted backup](../identity-backup.md).

1. Choose **Import** and select a Fair Money CSV, a Splitwise CSV or an Excel (.xlsx) or UTF-8 CSV table from another app. Files can contain up to 2 MB, 100 people and 1,000 entries. For Fair Money exports, the preview groups consecutive shares with the same date, description, category, currency and payer until a participant repeats. Check the grouping when two expenses share these details. The import includes completed payments and skips balances and suggestions.
2. For tables, select the sheet, header row, description, amount and currency. With a payer column, select each person’s share or explicitly choose an equal split. Without a payer column, use net amounts as in Splitwise. Assign each person to a distinct slot.
3. Compare amounts and payers with the original. The importer supports one payer per entry. Ambiguous or unbalanced rows stay disabled. Possible duplicates start unchecked.
4. Confirm the selected rows. The app saves the batch locally in one transaction and syncs signed entries. Recognized payment rows appear as imported records affecting balances only. To fix an imported payment, remove it and review the corrected row again.

## What happens internally

```mermaid
sequenceDiagram
    actor User
    participant UI
    participant Core
    participant Store
    participant Relay
    User->>UI: Enter payer, amount, and splits
    UI->>Core: Create expense command
    Core->>Core: Validate participants and exact minor-unit sum
    Core->>Core: Build and sign ExpenseCreated
    Core->>Store: Persist locally
    Core-->>UI: Recompute balances
    Core->>Relay: Publish encrypted operation
```

The [operation validation rules](../design/04-ledger-validation.md) describe how all devices calculate the same effective expense and balances from the signed history.

## Invariants

- Amounts use integer minor units and are positive.
- Splits are non-negative and sum exactly to the amount.
- Payer and split participants exist and are active in the relevant causal state.
- Concurrent corrections follow the protocol's documented deterministic rule.
- Balance sum remains zero.
