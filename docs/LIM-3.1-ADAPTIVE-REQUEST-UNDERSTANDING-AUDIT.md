# LIM-3.1 Adaptive request understanding — implementation audit

Date: 2026-12-06
Scope: trace explicit multilingual request cues through the real authenticated Studio chat path.

## Correction to the LIM-3 audit

The earlier LIM-3 note said natural-language task classification was not yet verified. That statement was too broad. The repository already contains a bounded deterministic request-understanding layer in `nexus-cloud/cognitive_resonance.py`, and `studio_model.py` invokes it for the latest user message on the authenticated private chat path.

This layer is not a general semantic classifier. It recognizes a reviewed set of explicit cues and adds a short static guidance suffix to the existing system policy.

## Verified capabilities

- Multilingual explicit cues for continuity, critique, analysis, creativity and hypothetical scenarios.
- Bounded inspection of user text; no arbitrary user text is copied into system guidance.
- A strict maximum guidance length and at most two ranked task profiles.
- Explicit brevity/depth requests and narrowly scoped feedback on a preceding answer.
- Prefix-only capability warnings for requests that need unavailable live lookup, external execution or private retrieval.
- One provider request remains the execution path; no second model call is made to classify the prompt.
- Public free chat retains its fixed policy and does not receive this adaptive suffix.
- The adaptive layer cannot select a provider, dispatch tools, grant permissions, change the output budget or claim an action occurred.

## LIM-3.1 regression improvement

Added integration coverage in `nexus-cloud/tests/test_studio_model.py` for Persian and German continuity/depth cues and English critique/creative cues. Each case exercises the authenticated `/studio-api/respond` path and asserts:

1. the expected bounded guidance reaches the provider system message;
2. the original user message remains unchanged;
3. no tools are added to the provider payload;
4. exactly one provider call is made;
5. the selected reviewed slot remains `primary`; and
6. the returned authority remains `none`.

These are synthetic offline tests. They do not measure semantic accuracy across all languages or establish model quality.

## Remaining gap

The deterministic guidance layer does not automatically choose a different provider slot. Route selection still requires an explicitly reviewed `model_slot` and matching configuration fingerprint. This is intentional until live quality, latency, cost and availability evidence can be collected without silently changing user intent or increasing spend.

## Decision

Reuse `cognitive_resonance.py`; do not create a second classifier or add a pre-routing model call. The smallest next step is to run the new integration cases and the full PR verification, then inspect whether a transparent, non-binding route suggestion belongs in the Studio UI.

## Safety and scope

No provider request was sent by this audit. No secret, environment variable, quota, service, deployment, persistent volume, public free-chat setting, or user data was changed. No automatic dispatch or failover was enabled.
