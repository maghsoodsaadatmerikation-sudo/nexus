# NEXUS Adaptive Cognitive Network v1

The unified cognitive orchestrator now shares the validation of one exact
workflow plan between the simulation and execution-snapshot review modules.
Both components must have identical validated plan structures, including
goal, step descriptions, identifiers, ordering, tools and dependencies.
A mismatch rejects the entire request. A supplied execution snapshot must
still carry the digest of that exact plan and pass its own freshness and
observation consistency checks.

Standalone simulation and snapshot review continue to validate their own
plans. Private internal helpers accept only the orchestrator's freshly
computed review along its controlled call path; no public request can
supply a precomputed review. The helpers also check structural equality.
There is no shared mutable cache or cross-request reuse.

The response adds a network summary: active and skipped components,
number of graph validations, and reuse count. Optional modules are activated
only when their corresponding validated inputs are supplied, as before.
When simulation and execution are both requested with the same plan, graph
validation runs once rather than twice. When neither is supplied, no graph
validation runs. The evidence boundaries of every subsystem remain unchanged.
A skipped component is not a successful review. Simulation and reported
execution results remain separate, not independent factual evidence.

Synthetic tests compare combined results with standalone results, count
validation calls, reject mismatched and cyclic plans, verify request-local
reuse and exercise optional component activation. The operation count is
not measured latency, cost savings, model quality or neural learning.
No inference call, new authority, tool execution, persistence, deployment
or automatic policy modification is introduced. This is a deterministic
software optimization inspired by coordinated cognitive systems, not a
biological neural network.

Run:
```sh
uv run --project nexus-cloud --frozen pytest nexus-cloud/tests/test_cognitive_synchronization.py nexus-cloud/tests/test_workflow_simulation.py nexus-cloud/tests/test_cognitive_orchestrator.py
```

Fresh combined CI and separately verified deployment are required.
