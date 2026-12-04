# NEXUS Cognitive Simulator — dependency counterfactuals v1

The Tesla-inspired pre-execution idea is implemented as a bounded structural
simulation, not a physical or predictive model. It reuses the authenticated
workflow review and validates exactly the same dependency graph.

## Contract

POST /studio/api/workflow/simulate with the operator bearer credential and JSON:

```json
{
  "plan": {
    "goal": "Review a release",
    "steps": [
      {"id":"build","tool":"code","description":"Review build"},
      {"id":"publish","tool":"connector","description":"Review release","depends_on":["build"]}
    ]
  },
  "scenarios": [
    {"id":"build-fails","assumed_failed_steps":["build"]}
  ]
}
```

For each declared scenario, the engine walks the validated topological order
and marks each step as assumed_failed, dependency_blocked, or
structurally_unaffected. Transitive failures propagate; overlapping failures
are not double counted. The latter category is NOT a finding of safety,
readiness, success, or permission to proceed. Each step retains the original
review boundary. No inferred failure probabilities or real-world forecasts.

The response binds the exact plan and assumptions to SHA-256 digests, reports
explicit non-execution and non-verification flags, and is not an approval
receipt. Reversibility remains unverified; an operator must independently
check rollback procedures and actual effects before action.

Bounds: 12 steps, 12 scenarios, 32768 input bytes, 10-second body admission,
strict schema, valid unique IDs and acyclic dependencies. Authentication
precedes body processing. Errors are fixed messages, with no arbitrary input
reflected. No persistence, provider inference, network dispatch or tool calls
are made by this simulator.

This first version exposes an authenticated backend API; no public UI or
automatic invocation from the model is introduced. Existing workflow review
response format and authorization boundaries remain unchanged.

## Verification

Run the offline tests:
```sh
uv run --project nexus-cloud --frozen pytest nexus-cloud/tests/test_workflow_simulation.py nexus-cloud/tests/test_studio_workflow.py
```

Passing tests establish deterministic structural behavior, not real action
reversibility, provider quality, or production readiness.
