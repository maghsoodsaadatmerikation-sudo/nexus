# NEXUS Unified Cognitive Orchestrator v1

The authenticated endpoint POST /studio/api/cognitive/orchestrate combines
the adaptive resonance planner, nine-principle coordination review,
optional workflow counterfactual simulation and optional answer revision review.
It reuses the existing implementations rather than duplicating their rules.

Required JSON fields are request_text (up to 24,000 characters) and
coordination (the existing CoordinationRequest schema). Optional simulation
and revisions use SimulationRequest and SpiralRequest respectively.
The aggregate input is limited to 65,536 bytes with a ten-second body deadline.
The operator credential is checked before body admission. One server-owned
model catalog capability snapshot and one server clock observation are used.

The response reports bounded profiles/depth, declared evidence conflicts,
regression candidates, route compatibility, temporal review, conditional
dependency failures, and literal revision findings. Review priorities are
deterministic: evidence conflict, time window, regression, other unresolved
conditions, manual final review. An absent optional component is null, not
a passing result. Invalid supplied components reject the entire proposal.
The receipt digest binds the complete input, ruleset, evaluated time, route
capabilities and optional component digests; it is not a signature, approval
or proof of an authentic source.

The proposal remains caller-declared. Neither the resonance cues nor the
declared task label verify actual intent. Hypothetical failures are not actual
failures; literal checks are not semantic quality. IDs must be nonsensitive.
The raw request text and candidate text are not echoed. No model call,
automatic execution, scheduling, persistence or cross-request cache is added.
Existing endpoints and chat transport remain available. The chat policy
includes complementary perspectives and the updated resonance ruleset;
normal configuration re-review is required when the policy fingerprint changes.
The orchestrator is not automatically invoked by chat and has no new UI.

This branch carries the exact reviewed resonance V2 changes from #618 and
coordination implementation from #621 onto a main branch that already contains
the simulation (#619) and spiral review (#620). The shared route catalog helper
avoids duplicate routing rules. A fresh combined CI run is required; passing
tests of individual branches alone do not prove integration.

Run:
```sh
uv run --project nexus-cloud --frozen pytest nexus-cloud/tests/test_cognitive_orchestrator.py nexus-cloud/tests/test_cognitive_coordination.py nexus-cloud/tests/test_cognitive_resonance.py nexus-cloud/tests/test_workflow_simulation.py nexus-cloud/tests/test_spiral_review.py
```

Actual model quality, production readiness, automatic memory retrieval,
durable experience learning and browser integration remain separate gates.
