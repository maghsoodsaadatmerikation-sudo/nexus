# Isolated public free-chat candidate

This is a disabled-by-default backend candidate, not an enabled public service.
It does not replace the operator-token endpoints or give access to tools,
private archives, connectors, or administrative diagnostics.

An operator would need to explicitly set NEXUS_PUBLIC_FREE_CHAT=1,
NEXUS_PUBLIC_FREE_MODEL_ID to a supported explicit vendor/model:free identifier,
and NEXUS_PUBLIC_FREE_MODEL_API_KEY to a dedicated provider credential with
provider-side zero-spend and quota controls. The configured Studio origin must
be the official HTTPS static site. The route rejects shared private-model keys,
paid model IDs, arbitrary endpoints, nonstandard modes, other slots and streaming.
The existing OpenRouter free adapter requests zero maximum prices and no fallback.
Provider availability and enforcement are not established by this code.
Each public reply must also report the exact configured model and numeric zero
request cost. Missing or inconsistent receipts return HTTP 502 without exposing
the upstream answer, refunding the attempt, retrying, or changing models. This
is a post-request integrity check, not proof of account-wide billing safety or
a substitute for provider-side hard limits.

GET /studio-api/public/status returns configuration identity, local remaining
attempts and a retry delay when the worker budget is exhausted. POST /studio-api/public/respond accepts the existing explicitly
consented text-only completion schema, with at most 8192 request bytes,
9 alternating messages, 512 output tokens, and a separate concurrency
limiter. Only the paced in-memory profile permits four public requests at once in this candidate. This is a local concurrency ceiling, not a measured provider throughput improvement. The daily attempt cap, burst cap, timeout, receipt checks, and zero-price rules remain unchanged.
Other profiles run one. Up to two additional requests may wait for three
seconds. Overflow returns 429 without consuming an attempt. A receipt fault
blocks queued requests but cannot recall an already dispatched request. By default each worker allows eight attempts per rolling 24 hours.
For a dedicated zero-spend pilot with provider-side limits, setting
`NEXUS_PUBLIC_FREE_WINDOW=8h` at startup allows eight attempts per rolling
eight hours (at most 24 attempts per uninterrupted worker over 24 hours).
The optional `5h` profile permits eight attempts per rolling five hours, up to
40 in any 24-hour interval on one uninterrupted worker. The configured
process-local route reports `local_window_seconds` on GET status. This value
does not measure upstream availability or remaining provider credits.
Each attempt, including a failure, counts before dispatch and expires separately.
The optional `paced` profile starts with eight shared attempts and replenishes
one every 1,728 seconds, up to eight. A separate rolling 86,400-second limit
allows at most 50 attempts per uninterrupted worker. Status reports the concurrency
limit in `local_parallel_limit`, both budget limits
and the refill period. When both limits apply, the retry delay covers both.
Restarting a worker resets local counters. Provider limits remain independent.
Set the previous profile and restart to revert. Unrecognized settings retain the
eight-per-day default. Remove the setting and restart to
restore the default. The durable lifetime budget is unchanged. The status
counter reports shared local slots, never an individual provider allowance. When the local limit is reached, the
gateway returns HTTP 429 with Retry-After. A tab with an exhausted snapshot
checks availability when the user presses Send and preserves the draft until
they send again. The operator model budget is separate. No per-user identity,
persistent global quota, or anti-bot service is provided; Origin can be spoofed
outside browsers. Restarts and multiple workers reset/multiply the process limit.
A separate provider-side hard quota is required before public activation.
A valid upstream Retry-After delta of 1–3600 seconds on HTTP 429, 503 or 529 pauses new public admissions across the same worker even when optional heuristic cooldown is disabled. The status route reports the remaining pause. Requests blocked before admission do not consume the local attempt budget; already dispatched attempts still count. Late valid signals may extend, never shorten, the pause. Expiry does not trigger a retry. This is process-local and cannot guarantee provider availability or additional daily quota.
No auto-retry, fallback to paid models, or credential exposure is permitted.

The official Studio page checks public route configuration without sending chat
content. When configured and no operator token or on-device model is selected,
the existing composer offers online text chat. Send submits ordinary text directly to the displayed OpenRouter route.
Use + to turn on review before every send for this session. Only earlier online turns
confirmed in the current tab and route can be included. Suspected secrets still
require separate confirmation. Public chat excludes files and project context.
A failed attempt keeps the draft and never automatically switches providers.

No environment changes, provider inference, deployment, or paid resources are
part of this candidate. Validate CI and provider controls before enabling.
Leave the route disabled when these cannot be verified.

## Read-only provider preflight

With the prospective configuration loaded in a private operator environment,
run `uv run --project nexus-cloud --frozen python nexus-cloud/public_free_readiness.py`
from the repository root. The command checks the dedicated key's current
OpenRouter metadata using [GET /api/v1/key](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-key).
It reports fixed status codes without printing the key, label, account ID, or
provider response. It sends a single metadata request and performs no inference.

`FREE_TIER_KEY_REPORTED` confirms the reported free-tier and non-management
flags. Remaining free requests, account-wide billing controls and actual model
availability still require separate verification. The command does not change
model settings or enable the public route.

## Private one-message provider probe

With the dedicated OpenRouter key and the explicit free model set in the
private operator environment, verify that its workspace has no linked upstream
provider keys (BYOK). Use a key that reports a zero credit limit and zero
remaining credit limit. The public route can stay disabled.

```sh
uv run --project nexus-cloud --frozen python nexus-cloud/public_free_readiness.py --probe-no-byok
```

The flag confirms the absence of linked upstream keys and opts in to one fixed
Persian sample with the same 512-output-token ceiling as public Studio. After a
successful metadata check it uses the Studio provider adapter with a zero-price
filter and fallback disabled. The probe passes when it receives a complete
text answer with mostly Arabic-script letters, Persian cues, and a topic word
from the fixed prompt's expected benefits. OpenRouter must report numeric zero
for the request's cost. This is a basic check for one prompt.

The report describes rate limits, transport errors, and budget exhaustion.
For HTTP rejections it records the numeric status and any bounded retry delay,
in seconds. It records confirmed zero cost independently of answer validity.
The probe does not expose a route, retry a failed attempt, print the response
or upstream errors, or verify account-wide billing, future requests, general
Persian quality, provider quota, or end-to-end browser delivery.

After the workflow is on the default branch, the same private probe can be run
in GitHub Actions from a phone. In the repository's `nexus-free-chat-probe`
environment, set the dedicated key as the secret `NEXUS_PUBLIC_FREE_MODEL_API_KEY`.
Use **NEXUS Private Free Chat Probe** from `main` and enter the exact free model
ID. The key is available only to the sample step, and there is no automatic
trigger or deployment. Use the fixed status in the run log as the result.


## Opt-in deployed-server key preflight

On a private operator-managed server, set
`NEXUS_PUBLIC_FREE_STARTUP_PREFLIGHT=1` and explicitly keep
`NEXUS_PUBLIC_FREE_CHAT=0`. At process startup, the gateway makes at most
one bounded GET to the fixed OpenRouter key metadata endpoint, and emits
only a fixed `NEXUS_PUBLIC_KEY_PREFLIGHT` status in its operator logs.
Missing or shared credentials, invalid model IDs, disabled preflight and
non-disabled public routes never trigger this request. The public route
remains disabled; the check never submits a prompt, mutates configuration
or exposes a key. A restart repeats the opt-in check; set the flag back to
`0` after diagnosis.

`FREE_TIER_KEY_REPORTED` in this startup check means the provider reported
a free-tier non-management key with both credit limits numerically zero.
It does not verify BYOK configuration, remaining free requests, account-wide
billing controls, actual model responses, or permission to activate public chat.
Startup diagnostics distinguish local configuration blockers, in this order:
- `DEDICATED_KEY_MISSING`: set the dedicated secret in the operator environment.
- `DEDICATED_KEY_REUSES_OPERATOR_KEY`: use a separate credential, never an operator key.
- `DEDICATED_MODEL_ID_MISSING`: specify an explicit supported free model ID.
- `DEDICATED_MODEL_ID_INVALID`: correct the bounded vendor/model:free identifier.

These statuses make no outbound request and do not authorize activation. The
private CLI retains its existing general unconfigured status for compatibility.
Other fixed statuses identify rejected keys, unverified zero limits or
unavailable/invalid metadata. No secret values, model ID, provider response body
or exception text should be included in the startup diagnostic. This does not
establish actual provider readiness or change the public HTTP response.


## Dedicated credential check without inference

After the metadata-only workflow is merged into main, open
[NEXUS Private Free Key Check](https://github.com/maghsoodsaadatmerikation-sudo/nexus/actions/workflows/studio-free-key-check.yml).
Run it on main with the exact prospective free model ID and the existing
dedicated secret in the `nexus-free-chat-probe` environment. Alternatively,
in a trusted private shell with the dedicated configuration already loaded:

```sh
uv run --project nexus-cloud --frozen python nexus-cloud/public_free_readiness.py --dedicated-metadata-only
```

The check reports precise local configuration failures without making an
HTTP request, or sends one bounded metadata GET to OpenRouter to check
reported free-tier, non-management and exact zero credit limits.
It cannot submit any model prompt, activate public chat, or change account
settings. It is separate from the sample workflow and requires no
no-BYOK inference confirmation. The selected ID is syntax-checked only;
this does not establish model availability, quality, actual zero-cost
generation, remaining free requests, absence of BYOK, or account-wide quota.
The isolated workflow cannot compare the credential against operator keys
held only in a different environment, so the owner must still ensure
the key is dedicated. Never paste the secret into chat or logs.
