# Expenses and settlements

With participants in the group, record what each person paid and how the cost should be shared. A participant can be included before they join.

## Add an expense

1. Open the group and select **Add expense**.
2. Enter a description, amount, and currency. Choose the person who paid.
3. Select the participants sharing the cost, and choose an equal or custom split.
4. Save the expense. The group immediately recomputes the balances in that currency.

For example, one person paying EUR 120 for three participants with equal shares has paid EUR 40 for each person. The other two each owe that payer EUR 40.

For a custom split, the form divides the remaining amount evenly among included participants whose shares have not been edited. Manually entered shares stay fixed while other shares adjust. Excluded participants have zero shares. If the remaining fields cannot absorb the difference, the form requires the split total to match the expense amount before saving.

## Editing

Use **Edit expense** to correct an entry, or **Remove** to void it. The group view shows totals by currency, with newest-first, oldest-first, and payer-grouped views.

An edit creates one immutable `ExpenseCorrected` operation with complete replacement data. A deletion creates `ExpenseVoided`. Balances and totals use the deterministic effective expense.

## Settle balances

The group shows suggested payments per currency. After a payment has been made, the paying participant can choose **Mark as Paid** and confirm the settlement. Settlement operations adjust balances separately from the original expense totals.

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
