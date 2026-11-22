# Pre-injection namespace review

The runnable production files and T035 snapshot match the recorded SHA-256 hashes
in `hash-verification.log`. The complete snapshot source was inspected before
enabling fault injection.

`src/persistence.js` is the only snapshot production module importing
`node:fs/promises` or constructing the `.inventory-tmp-` name. It resolves the
configured inventory path, creates a same-directory
`.<basename>.inventory-tmp-<decimal sequence>.tmp` file using `open(..., 'wx')`,
writes through that handle, closes it, renames it to the live path, and unlinks
only its own created temporary file after an error. It reads the live path through
`readFile`. The other snapshot modules do not access the filesystem or use the
reserved namespace. This establishes source-level namespace ownership for the
first-generation production modules; the environment flag is not evidence.

The frozen preload recognizes the corresponding promise APIs and tracks opened
handles. Actual hook firing and unrelated-operation controls must still be
assessed from the production run, and anything not verified must be reported
unavailable. The source review is not proof of operating-system atomicity or
the behavior of every dependency or external process.
