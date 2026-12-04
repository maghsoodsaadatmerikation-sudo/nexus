# NEXUS Cognitive Economy v1

The authenticated text gateway now supports an optional cumulative per-process
resource envelope, in addition to the existing request-attempt budget:

- NEXUS_MODEL_MAX_RESERVED_OUTPUT_TOKENS_PER_PROCESS: integer 0–33554432.
- NEXUS_MODEL_MAX_RESERVED_INPUT_BYTES_PER_PROCESS: integer 0–1073741824.

Unset dimensions have no additional cap. If both are unset, the existing
admission path is unchanged. An invalid configured value fails closed.
Zero is a valid disabling cap. The operator must explicitly configure these
limits; this change does not set production environment variables.

The output dimension counts requested maximum output tokens, not measured
usage. The input dimension counts ASCII-escaped compact JSON bytes of the
actual messages including the server policy, not provider tokenizer counts,
request body size, or exact network bytes. These are conservative local
reservation units; neither dimension establishes cost or provider usage.

The resource lock serializes admission against the existing attempt budget.
A request that would exceed either envelope is rejected before reserving an
attempt or contacting a provider. If the attempt reservation fails, no
resource units are committed. Admitted requests are not refunded on failure,
timeout or cancellation. The existing per-request output ceiling is unchanged:
no automatic shortening, retries, model switch or additional inference.

Counters are process-local and reset at restart; workers and hosts do not
share the resource envelope. The existing durable attempt counter remains
independent. Provider-side hard account limits remain essential. No global
currency ceiling or actual savings is claimed. The public free route retains
its separate policy and quota. Authenticated operator diagnostics expose
only aggregate counters when the envelope is explicitly configured, not
prompts, secrets, or individual request data.

Offline verification:
```sh
uv run --project nexus-cloud --frozen pytest nexus-cloud/tests/test_cognitive_economy.py nexus-cloud/tests/test_studio_model.py
```
Fresh CI, deployment verification and operator configuration are required.
