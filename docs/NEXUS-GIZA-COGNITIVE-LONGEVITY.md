# GIZA Cognitive Longevity V1

Strengthens the existing portable encrypted Studio backup rather than adding
a second memory system. On explicit export, the browser applies the existing
retention and isolation rules, encrypts the normalized project state and
then reads back the exact serialized envelope with the same derived key.
The normal archive decoder validates AES-GCM authentication and the current
state schema, and export compares the recovered normalized state against
the intended state before returning the encrypted file.

A corrupted envelope or mismatched recovered state aborts export. Cancellation
or locking during readback also prevents returning the file. The active
encrypted browser archive is not modified; this is a readback of the
in-memory output, not proof of a later filesystem write or a second-device
restore. A real downloaded backup and its passphrase still need independent
retention and recovery testing. No new UI prompts, remote requests, provider
inference, external storage or recurring cost are introduced. One additional
local bounded AES-GCM decrypt and state validation is performed; no second
PBKDF2 derivation is needed.

The existing archive schema, encryption format, model receipt metadata,
project memories, saved sources, branch structure and document versions
remain compatible. Temporary and isolated threads and expired history remain
excluded under existing retention rules. This does not migrate unsupported
future schemas, capture unsaved form text, verify a device download, guarantee
restore on another browser or verify model quality.

Verification: existing core encryption tests plus a portable synthetic archive
with model receipt, reviewed memory and temporary thread, corruption injection,
authenticated wrong-content injection, cancellation and unchanged active
archive checks. Rebuilt generated Studio HTML and service-worker integrity
metadata from the exact previous embedded source. The previous shell digest,
byte length and package ID were verified before replacing them. Fresh CI,
browser acceptance and separate release authorization are required.
