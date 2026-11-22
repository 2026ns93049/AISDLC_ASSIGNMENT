# Mini Inventory Tracker

Single-instance Node.js 24 and Express REST API with local JSON persistence.
Install dependencies with `npm ci`, then run `npm start`. The default address is
`127.0.0.1:3000` and the default inventory file is `inventory.json` in the
working directory. Set `PORT` and `INVENTORY_FILE` to change them; the inventory
directory must already exist. See the [REST contract](specs/001-mini-inventory-tracker/contracts/rest-api.md)
for operations and validation.

Run application tests with `npm test` and static checks with `npm run lint`.
The independent harness has a separate authorization gate documented in
[the harness reference](evidence/harness-reference.md).

Updates use an exclusively created same-directory temporary file and replacement,
and state-dependent operations are serialized within one process. A replacement
error is reported as `STORAGE_ERROR`; the file can be invalid, partial, or
schema-valid but logically incomplete, and subsequent requests reopen and validate
it. Previously acknowledged data may not be recoverable after later uncertainty.
No crash, power-loss, universal atomic-replacement, or multi-instance guarantee is
made. See [filesystem verification](evidence/filesystem-verification.md).

The approved contract has no request-size limit; large JSON requests can consume
substantial memory. Run this unauthenticated service only in a trusted environment.
