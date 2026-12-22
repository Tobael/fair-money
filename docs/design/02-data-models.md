# Protocol-v2 data models

Consider the trip expense from the [user guide](../flows/03-adding-expense.md). The payer and other participants have stable IDs, the amount uses integer minor units, and the expense becomes a signed operation. These models let independently stored histories converge while preserving the relationships between participants, expenses, and corrections. The normative schema and interoperability fixtures are in the [protocol specification](../protocol/v2/README.md).

Protocol-v2 persistence stores only validated signed operations. `GroupServiceV2` validates a complete local/remote operation union before persistence and derives `GroupStateV2` on demand; projected group state is not an authoritative stored record.

```ts
type GroupId = string;
type OperationId = string;
type ParticipantId = string;
type CapabilityId = string;
type PublicKey = string;
type Signature = string;

interface SignedOperation<T extends OperationPayload> {
  protocolVersion: 2;
  signatureSuite?: 'ml-dsa-65';
  operationId: OperationId;
  groupId: GroupId;
  parents: OperationId[];
  lamportClock: number;
  createdAt: number;
  actorPublicKey: PublicKey;
  payload: T;
  signature: Signature;
}
```

`operationId` is the hash of canonical unsigned content. `parents` describe the known frontier and allow concurrent branches.

## Participants

```ts
interface ParticipantSlot {
  participantId: ParticipantId;
  displayName: string;
  status: 'unclaimed' | 'claimed' | 'disabled';
  claimedRootPublicKey?: PublicKey;
}
```

Balances and expenses reference `ParticipantId`, never identity keys.

## Claim capabilities

```ts
interface ClaimCapability {
  capabilityId: CapabilityId;
  scope: 'targeted' | 'any-unclaimed-slot' | 'any-unclaimed-slot-reusable';
  participantId?: ParticipantId;
  displayExpiresAt?: number;
  secretCommitment: string;
  proofPublicKey?: string;
  confirmationRequired?: true;
  status: 'active' | 'consumed' | 'revoked';
}
```

The encrypted link carries secret material. Historical single-use capabilities commit to a 32-byte random secret disclosed in the claim. New targeted and reusable open capabilities commit to a signing seed and include its corresponding ML-DSA-65 public key. Each new claimant signs a proof bound to the exact issue, group, slot and root identity. New requests require creator confirmation. Reusable capabilities remain active until revocation or a signed key rotation. `displayExpiresAt` is advisory. Deterministic invalidation uses a signed revocation.

## Expenses

```ts
interface ExpenseData {
  description: string;
  amountMinorUnits: number;
  currency: string;
  paidBy: ParticipantId;
  splits: Record<ParticipantId, number>;
  category?: string;
  expenseDate?: string;
  importedPayment?: true;
}
```

Amounts are positive safe integers in minor units. Splits are non-negative and sum exactly to the amount.

## Operations

| Operation | Purpose |
|---|---|
| `GroupCreated` | Establish group metadata and creator slot |
| `ParticipantSlotCreated` | Add an unclaimed participant |
| `ParticipantSlotRenamed` | Change participant display name |
| `ClaimCapabilityIssued` | Issue a targeted or open invitation with its signed usage rules |
| `ClaimCapabilityRevoked` | Revoke an active capability, including a reusable link after claims |
| `ParticipantSlotClaimed` | Request a slot using a bound proof |
| `ParticipantSlotClaimConfirmed` | Creator approves the precise request |
| `ParticipantSlotRestored` | Creator reopens a disabled slot without the previous identity binding |
| `ParticipantSlotReset` | Auditable administrative reassignment |
| `ParticipantSlotDisabled` | Remove future participation without rewriting history |
| `ExpenseCreated` | Add an expense |
| `ExpenseCorrected` | Replace effective expense data |
| `ExpenseVoided` | Tombstone an expense |
| `SettlementVoided` | Active device of the original payer voids its own payment record |
| `SettlementCreated` | Record a settlement transfer |
| `DeviceAuthorized` | Add a device key for an identity |
| `DeviceRevoked` | Revoke a device key |
| `HistoryMerged` | Meet the 32-parent bound without changing domain state |
| `SecurityPolicyActivated` | Anchor a retained legacy authorization history |
| `SettlementDisputed` | Recipient disputes a payment |
| `GroupKeyDistribution` | Individually wrapped new group/relay key material |
| `GroupKeyRotated` | Signed epoch and namespace transition |

## Derived state

Group state is a projection and is never synchronized as authority. Cached projections may be discarded and rebuilt from validated operations.

The TypeScript v2 implementation exposes a complete derived state containing group metadata, participant slots, claim capabilities, devices, effective expenses, settlements, per-currency balances, and the current DAG frontier. Resetting a slot invalidates capabilities issued before that reset; revoked device keys cannot be enrolled again. The [cryptographic flows](03-crypto-flows.md) protect the operations that produce this state.
