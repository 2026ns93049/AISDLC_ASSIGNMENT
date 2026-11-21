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
| 500 | `STORAGE_ERROR` | Inventory cannot be read or written |

Mutation precedence is media type, JSON parsing, field/ID validation, inventory access,
existence or duplicate check, then business rules. Retrieval validates the ID before
inventory access and existence checks. Errors MUST NOT disclose internal filesystem
details. The complete old or new state may remain after a storage error; inspect state
after recovery before retrying.
