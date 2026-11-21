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

One inventory contains zero or more products. The planned local JSON representation is
an object with a `products` array of product objects; IDs MUST be unique. This is a
storage representation, not an additional API contract. Persisted contents are validated
on read; malformed or unreadable existing files are errors, never silently replaced with
empty inventory. An absent file represents an empty inventory until the first successful
mutation.

## State transitions and derived view

- **Register**: Add a valid product only if its ID is absent.
- **Increase**: Add an integer from 1 to 1,000,000 only if the result is at most 1,000,000.
- **Decrease**: Subtract an integer from 1 to 1,000,000 only if stock remains nonnegative.
- **Low stock**: Include the product exactly when `quantity <= reorderThreshold`.
- **List**: Order both full and low-stock results by ascending ASCII ID code point.
- **Failure**: Invalid operations do not change file existence or bytes. A reported
  persistence failure leaves the complete old or new state, never a partial update;
  after recovery, read the live state before retrying.

All state-dependent operations are serialized within one process. Successful updates
survive a normal restart. Crash and power-loss durability are outside scope.
