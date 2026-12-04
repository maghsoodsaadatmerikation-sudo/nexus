# GIZA Adaptive Homeostasis V1

Optional local circuit-breaking admission based on observed upstream capacity
signals, extending the operational tomography implementation. Disabled unless
the server operator sets NEXUS_MODEL_ADAPTIVE_COOLDOWN=1. This change does not
set any environment variables.

Two upstream HTTP 429/503/529 responses for the same fixed route slot within
60 seconds (inclusive) start a 30-second local cooldown. Private buffered and
streaming traffic share the selected private slot; public free traffic is a
separate slot. The rule counts capacity signals even if a success intervenes;
it is intentionally not an estimated failure probability. Non-capacity errors
and local budget/capacity rejections do not trigger it. Late failures during a
cooldown do not extend it. A new reviewed request after expiry can proceed
under the existing limits. No background probe, automatic resend, alternate
model, queue, refund, increased limit or additional inference is introduced.

Admission checks occur after authentication/origin, content and configuration
review, before reserving an attempt or dispatching a provider request. A
request blocked by the cooldown returns HTTP 503 with bounded Retry-After
and no-store, without reserving quota. It is counted separately from a
provider-phase start. Already-admitted requests can still run: the cooldown
check and asynchronous budget reservation are not an atomic distributed
transaction. The fixed rule does not override existing upstream Retry-After
headers on actual provider failures. Expiry is local eligibility, not proof
that the provider recovered.

The authenticated operator tomography snapshot shows the optional local
cooldown state and activation counts. Public status remains configuration
and quota metadata, not a provider health claim. No prompts, responses,
keys, exact event times or provider identities enter the snapshot. Fixed
slot state is in-memory, resets on restart and does not coordinate across
workers; a changed model within a slot may inherit a short cooldown.

Self-critique: thresholds are conservative engineering defaults, not
learned optima or measured energy savings. No public activation, provider
call or spending is authorized by this change. Synthetic tests cover
default-off behavior, exact time boundaries, no quota use during cooldown,
buffered/streaming/public paths and isolation. Fresh combined CI is required
before merging and separate deployment evidence before claiming live use.
