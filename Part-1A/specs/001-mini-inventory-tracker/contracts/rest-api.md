# REST Contract: Part 1A Mini Inventory Tracker

The authoritative contract is the **Observable API Contract** in [spec.md](../spec.md).
This document is an implementation and verification reference; it does not extend it.

All response bodies are JSON. Product objects contain exactly `id`, `name`, `quantity`,
and `reorderThreshold`, subject to [data-model.md](../data-model.md).

| Method and path | Request body | Success |
|---|---|---|
| `POST /products` | `{"id":"A-1","name":"Tea","quantity":0,"reorderThreshold":0}` | `201`, created product |
| `GET /products/{id}` | No required body | `200`, product |
| `GET /products` | No required body | `200`, array of products |
| `POST /products/{id}/increase` | `{"quantity":3}` | `200`, updated product |
| `POST /products/{id}/decrease` | `{"quantity":3}` | `200`, updated product |
| `GET /low-stock` | No required body | `200`, array of qualifying products |

Mutation bodies are objects with exactly the specified fields and use
`Content-Type: application/json`, optionally with parameters. Empty lists are `[]`.
Both lists use the same ascending ASCII identifier order.

Errors use `{"error":{"code":"CODE","message":"description"}}`; the message is
nonempty, deterministic, and client-safe.

| Status | Code | Condition |
|---|---|---|
| 400 | `INVALID_INPUT` | Malformed JSON, invalid ID, field/type/value errors, or quantity overflow |
| 404 | `PRODUCT_NOT_FOUND` | Product does not exist |
| 409 | `DUPLICATE_PRODUCT` | ID already exists |
| 409 | `INSUFFICIENT_STOCK` | Decrease exceeds available stock |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Mutation content type missing or unsupported |
| 500 | `STORAGE_ERROR` | Inventory cannot be read, validated, or written |

Mutation precedence is media type, JSON parsing, field/ID validation, inventory access,
existence or duplicate check, then business rules. Retrieval validates the ID before
inventory access and existence checks. Errors MUST NOT disclose internal filesystem
details, paths, stack traces, or other implementation details.

Invalid or rejected mutations leave inventory file existence and bytes unchanged.
Persistence failures before replacement begins leave existing bytes unchanged, or leave
an absent file absent. A replacement error or uncertain outcome returns `500 STORAGE_ERROR`,
never success. Successful mutations are acknowledged only after persistence; under ordinary
successful persistence, acknowledged updates survive a normal restart provided no later
uncertain replacement failure has compromised the file.

After an uncertain replacement failure, the file is not guaranteed to contain the complete
old or new state and may be invalid or partial. Before serving subsequent inventory requests,
the application MUST reopen persisted inventory and validate JSON syntax and inventory schema.
Unexpectedly missing, unreadable, malformed, or schema-invalid inventory produces
`500 STORAGE_ERROR`, not empty inventory. Syntax and schema validation cannot establish
logical completeness: schema-valid but logically incomplete inventory may remain undetected
and be served. Previously acknowledged data may not be recoverable after a later uncertain
replacement failure. After storage recovers, inspect the observable persisted state before
deciding whether to retry.

A missing file represents empty inventory when there is no evidence of prior persisted
inventory. In the current instance, a file known to have existed or been successfully
replaced is unexpectedly missing if absent. After restart, a fresh process without
persistent evidence cannot distinguish first use from unexpected deletion; both are
treated as empty.
