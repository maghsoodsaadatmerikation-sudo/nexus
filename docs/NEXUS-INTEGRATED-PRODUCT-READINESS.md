# NEXUS integrated product readiness

The combined source workflow verifies both Studio build artifacts, browser
context and workflow/memory review unit tests, the complete frozen cloud
pytest suite, and the public-status witness's synthetic cases from one
exact checkout. It records SHA-256 for all 19 public assets and the tested
commit. A second job observes only the fixed public status endpoint, with
no credentials or inference. Its successful exit means the status contract
was observed, including a possible disabled state, not that chat works.

A source pass always emits HOLD_LIVE_PROVIDER_AND_PROMOTION_EVIDENCE.
No workflow step changes provider configuration, deploys or authorizes a
release. Real public Chromium acceptance, model response verification,
provider rollback eligibility and owner authorization remain separate.

## Candidate for the private free-model probe

OpenRouter lists `google/gemma-4-26b-a4b-it:free` as a free text-output
variant (reviewed 2026-12-04):
https://openrouter.ai/google/gemma-4-26b-a4b-it:free

This is a candidate, not an installed model or a confirmed available route.
The exact ID should be rechecked before a private probe. The public route
remains disabled until dedicated credential, zero-spend controls, absence
of BYOK, and provider-side hard quotas are verified. No automatic routing
or paid fallback is permitted.

A phone operator can use the existing private probe workflow with the
dedicated secret stored in the repository's nexus-free-chat-probe
environment and the exact reviewed ID. Never paste the credential in chat
or commit it. The operator must independently verify the no-BYOK condition
before opting in to the fixed one-message probe. Refer to
STUDIO-PUBLIC-FREE-CHAT.md for the complete safety contract.
