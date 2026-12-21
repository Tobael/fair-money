# Operation validation

Once an operation has been signed and encrypted, another device must verify it before using it in balances. Validation is deterministic and independent of arrival order. Causal authorization checks establish whether the signer was allowed to perform the action given the operation's known parents.

```mermaid
flowchart TD
    Input[Untrusted bytes] --> Envelope[Validate envelope schema]
    Envelope --> Decode[Decode canonical operation]
    Decode --> Hash[Verify operation ID]
    Hash --> Signature[Verify signature]
    Signature --> Parents[Resolve parents and causal context]
    Parents --> Authorization[Apply authorization rule]
    Authorization --> Payload[Validate typed payload]
    Payload --> Accept[Accept into operation set]
```

Failure at any stage rejects the operation without mutating the accepted set.

## Common rules

- Protocol version is supported.
- IDs, keys, clocks, timestamps, parents, and payload satisfy strict schemas.
- Operation ID matches canonical unsigned content.
- Signature is valid for the actor and group context.
- Parent IDs exist, except for the single group-creation root.
- The actor is authorized in the causal state represented by the parents.
- Unknown fields follow the versioning policy; they are not silently trusted.

## Authorization summary

| Operation | Required authority |
|---|---|
| Create/rename/disable slot | Group creator in protocol v2 |
| Issue/revoke claim | Group creator |
| Claim slot | Valid active targeted or generic capability plus claimant root signature |
| Reset claimed slot | Explicit creator reset policy; final policy decision pending |
| Create expense | Active claimed participant device |
| Correct/void expense | Active claimed participant device permitted by the group's signed edit policy |
| Record a settlement | Authorized device of the paying participant |
| Reopen disabled slot | Group creator, with a new invitation required to claim it |
| Void payment | Authorized device of the original paying identity on the same slot |
| Authorize device | Owning root identity |
| Revoke device | Owning root identity or another authorized owner device |

## Expense projection

- `ExpenseCorrected` references the original expense ID.
- The correction with the greatest `(lamportClock, operationId)` is effective.
- `ExpenseVoided` tombstones the stable original expense.
- Corrections never mutate or delete earlier operations.
- Balances use only effective, non-voided expense data.

## Set validation

Validation topologically orders operations by parents. Concurrent operations use documented deterministic tie-breaking only where projection semantics require it. Lamport clocks assist ordering but do not prove ancestry. See the [protocol authorization and projection rules](../protocol/v2/README.md#authorization) for the full definitions, then [synchronization](05-sync-protocol.md) for how devices exchange the validated operation set.
