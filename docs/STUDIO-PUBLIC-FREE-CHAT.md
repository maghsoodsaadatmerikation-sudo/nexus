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

GET /studio-api/public/status returns configuration identity and local remaining
attempts only. POST /studio-api/public/respond accepts the existing explicitly
consented text-only completion schema, with at most 8192 request bytes,
9 alternating messages, 512 output tokens, and a separate one-concurrent-request
limiter. Eight provider attempts per process are allowed, charged before dispatch
and never refunded. The operator model budget is separate. No per-user identity,
persistent global quota, or anti-bot service is provided; Origin can be spoofed
outside browsers. Restarts and multiple workers reset/multiply the process limit.
A separate provider-side hard quota is required before public activation.
No auto-retry, fallback to paid models, or credential exposure is permitted.

The client still requires a public-mode integration and separate explicit review
before sending content. No environment changes, provider inference, deployment,
or paid resources are part of this candidate. Validate CI and provider controls
before enabling; leave the route disabled when these cannot be verified.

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
