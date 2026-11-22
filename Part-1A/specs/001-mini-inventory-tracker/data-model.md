# Data Model: Part 1A Mini Inventory Tracker

The approved [specification](./spec.md) controls all public behavior.

## Product

| Field | Type and constraints |
|---|---|
| `id` | Client-supplied string, 1-64 ASCII letters, digits, hyphens, or underscores; unique and case-sensitive. |
| `name` | String of 1-200 Unicode scalar values, at least one outside Unicode `White_Space`; preserve all characters, reject unpaired surrogates. |
| `quantity` | Integer from 0 to 1,000,000 inclusive. |
| `reorderThreshold` | Integer from 0 to 1,000,000 inclusive. |

## Inventory

One inventory contains zero or more products. Under FR-010, the persisted JSON root MUST
be an object containing exactly one property, `products`, which MUST be an array. Every
persisted product MUST be an object containing exactly `id`, `name`, `quantity`, and
`reorderThreshold`, subject to the Product constraints above; IDs MUST be unique.
Missing required properties or unknown additional properties at either level MUST make
the inventory schema-invalid. This is a storage representation, not an additional API contract.
Persisted contents are validated on read; unreadable, malformed, or schema-invalid files
produce `500 STORAGE_ERROR` for applicable inventory requests, subject to documented error
precedence, and are never silently replaced with empty inventory. A missing file represents
empty inventory when there is no evidence of prior persisted inventory. In the current
instance, a file known to have existed or been successfully replaced is unexpectedly
missing if absent and produces `STORAGE_ERROR`. After restart, a fresh process without
persistent evidence cannot distinguish first use from unexpected deletion; both are treated
as empty.

## State transitions and derived view

- **Register**: Add a valid product only if its ID is absent.
- **Increase**: Add an integer from 1 to 1,000,000 only if the result is at most 1,000,000.
- **Decrease**: Subtract an integer from 1 to 1,000,000 only if stock remains nonnegative.
- **Low stock**: Include the product exactly when `quantity <= reorderThreshold`.
- **List**: Order both full and low-stock results by ascending ASCII ID code point.
- **Failure**: Invalid or rejected operations do not change file existence or bytes.
  Persistence failures return `500 STORAGE_ERROR`. Failures before replacement begins leave
  existing bytes unchanged, or leave an absent file absent. A replacement error or uncertain
  outcome is never reported as success; the file is not guaranteed to contain the complete
  old or new state and may be invalid or partial. Before serving subsequent inventory
  requests, reopen the file and validate JSON syntax and inventory schema. Unexpectedly
  missing, unreadable, malformed, or schema-invalid inventory produces `STORAGE_ERROR`.
  After recovery, clients can retrieve the observable validated state before deciding whether
  to retry. Validation cannot prove logical completeness: schema-valid but logically
  incomplete inventory may remain undetected and be served after an uncertain replacement
  failure.

All state-dependent operations are serialized within one process, preventing concurrent
requests from losing acknowledged updates or violating inventory invariants. Successful
mutations are acknowledged only after persistence. Under ordinary successful persistence,
acknowledged updates survive a normal restart provided no later uncertain replacement
failure has compromised the file. Previously acknowledged data may not be recoverable
after a later uncertain replacement failure. Crash and power-loss recovery are not guaranteed.
