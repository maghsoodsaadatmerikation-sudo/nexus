# NEXUS adaptive cognitive core — Tesla-inspired engineering, v3

The analogy is architectural inspiration, not a physical theory of cognition.
The core is integrated into the authenticated model gateway after consent and
configuration validation; the isolated public free route retains fixed guidance.

| Principle | Implementation and boundary |
|---|---|
| Resonance | Ranked bounded deterministic task guidance from distinct explicit cues in the latest user message. Existing model_route_advice.py remains compatibility-only; no automatic route change. |
| Friction | At most two profiles, 480 guidance characters and a 4096-character scan; ordinary requests use unchanged per-request guidance. No additional inference, retries, tools or storage. |
| Spiral | Existing single-pass critique policy plus a specific critique profile; no unbounded loops or claim of independent verification. |
| Simulation | Hypothetical assumptions and falsifiability guidance; existing studio_workflow.py checks dependency structure and review boundaries, not future events. |
| Adaptive memory | Continuity guidance uses only already reviewed messages. Existing browser memory ranking remains consent-scoped. No new retrieval, long-term storage or cross-chat access. |
| Evolution | Offline regression fixtures for classification, bounds, privacy and a mocked single-provider-call integration test. Existing model-quality evaluation remains separate; no self-modifying deployment or training. |

The five profiles are simulation, critique, analysis, creative, continuity.
English, Persian and selected German, Spanish, French and Arabic cues are deliberately narrow; this is not general semantic classification or comprehensive language support. V2 ranks distinct cue matches rather than repetition and uses fixed rule order for ties. Explicit brief or deep cues select a depth hint; contradictory or absent cues use standard depth. Long input is scanned in separated bounded segments, never across an artificial joined gap. Depth and task profiles share the same 480-character guidance ceiling. This adjusts instructions, not model reasoning effort or token limits. The actual user request remains authoritative over advisory hints.
The ruleset fingerprint is bound to the reviewed policy identity, so new
rules require configuration re-review. No user text enters the system suffix.
Existing user messages, selected model, output token cap, authorization,
budget, credentials, response contract and execution permissions are unchanged.
The fixed policy fingerprint also changes public configuration identity;
no task-adaptive suffix or extra inference is added to that route.

Run from repository root:
```sh
uv run --project nexus-cloud --frozen pytest nexus-cloud/tests/test_cognitive_resonance.py nexus-cloud/tests/test_studio_model.py
```

These tests verify deterministic behavior and mock transport, not real provider
quality, actual cost savings or global readiness. Production activation and
independent model-quality comparisons remain separate gates.


## Cognitive plasticity v1

The authenticated gateway recognizes selected whole-turn direct corrections
only after a supplied user/assistant exchange. Six fixed response adjustment
categories cover brevity, depth, specificity, accuracy, directness and
creativity. Matching is deliberately narrow (up to 160 characters, normalized
whole utterance, optional trailing sentence punctuation), with selected English,
Persian, German, Spanish, French and Arabic cues. Quotes, mixed instructions
and unrelated prose do not trigger this dedicated rule. General resonance
matching continues unchanged for other requests.

The adjustment affects only the next reviewed request. The prior answer and
all user messages remain intact and untrusted; their text is not copied into
the policy suffix. No feedback is stored, inferred from other conversations
or treated as verified evidence. The supplied previous message roles indicate
context only, not authenticated authorship. This is not semantic learning or
a guarantee of better answers. Existing output cap, provider, credentials,
consent, permissions and one-call contract remain unchanged. The fixed public
free route does not use this adaptive feedback layer. The policy fingerprint
changes, requiring normal configuration re-review. Offline tests verify the
transport and deterministic classification, not actual model compliance.
