# NEXUS Tesla-inspired cognitive coordination v2

The engineering analogy is inspiration, not a theory of physical or human
cognition. This version extends the reviewed single-call chat policy and adds
an authenticated, bounded, non-executing coordination endpoint.

| Principle | Operational implementation | Boundary |
|---|---|---|
| Polyphase | Task-specific analytic, creative, critical or direct lenses; complementary-perspective instructions in the existing chat policy | No independent model votes, no extra inference |
| Interference | Group declared evidence by claim and source family; retain disagreement and uncertainty | Families and observations are unverified, never probabilities or verified independence |
| Selective signal | Existing operator authentication, strict schema, separate review for every proposed effect, no dispatcher | A digest or review is never authorization |
| Resistance | Exact expected/observed comparison identifies regression candidates | No automatic code changes, test creation, training or verified observation |
| Homeostasis | Explicit non-authority, no automatic dispatch, learning, failover or spending authorization | Existing operational gates remain authoritative |
| Capacitor | Request-local memoization of identical pure comparisons, with reuse count | No cross-request memory, no measured cost reduction |
| Distributed mesh | Compatibility advice using the server's currently configured catalog and existing route recommender | No live provider health or billing check, no automatic fallback |
| Temporal | Review immediate, staged and externally conditioned tasks; compare explicit UTC time window to server clock | No scheduler, trigger monitor, or claim of task execution |
| Silence | Report unresolved evidence, regressions, exhausted/unknown budget, no progress, unavailable compatibility and timing constraints | Never authorizes more inference; not a new global enforcement mechanism |

POST /studio/api/cognitive/coordinate requires the existing operator bearer
credential. Example body:

```json
{
  "task": "complex",
  "timing": "staged",
  "effect": "local_compute",
  "claims": ["quality"],
  "evidence": [
    {"id":"e1","claim_id":"quality","source_family":"test-a","stance":"support"},
    {"id":"e2","claim_id":"quality","source_family":"test-b","stance":"oppose"}
  ],
  "regression_cases": [
    {"id":"case-a","expected":"pass","observed":"fail"}
  ],
  "budget_state": "unknown",
  "progress": "unchanged"
}
```

All inputs are explicitly declared by the caller, including family grouping,
expected/observed values, budget and progress. The server obtains only model
capabilities for route advice, not a credential or live health report.
Optional not_before_epoch and deadline_epoch are integer UTC seconds
through 2100, compared against the server clock. The endpoint does not schedule.

Limits: 12 claims, 36 evidence entries, 12 regression cases, 1000 characters
per comparison value, 65536 input bytes, ten seconds for body admission.
Duplicate IDs, unknown claims, invalid time windows, unknown fields and
out-of-bounds inputs are rejected. No raw evidence/comparison text is echoed.
The proposal digest and capability digest are private review identifiers,
not anonymization, provenance signatures or execution receipts. Keep input
identifiers nonsensitive. No persistent server cache is created.

The fixed chat policy now encourages appropriate complementary lenses and
explicit disagreement, without changing selected provider, output token limit,
tool permissions or number of requests. Its configuration fingerprint changes,
requiring normal configuration re-review. Public free chat retains a fixed
policy and its existing resource bounds. The endpoint is not exposed as a
model tool and is not automatically invoked by chat. Browser integration,
actual execution, durable cache, real model comparisons, independently
authenticated evidence and verified zero-cost operation are separate work.

## Self-review and verification

- Do not claim multiple prompts are independent sources.
- Do not count repeated records of a declared common origin twice.
- Never confuse a comparison mismatch with an authenticated failed test.
- Do not treat compatibility as provider availability or price.
- A cached comparison is scoped to one request and cannot cross identities.
- A time window is not a reservation, scheduler or external event observation.
- No favorable advisory result changes execution or model authorization.
- No actual reduction of compute or improvement of model reasoning has been
  measured. The memoization is a deliberately small safe starting point.

Run the frozen offline tests:
```sh
uv run --project nexus-cloud --frozen pytest nexus-cloud/tests/test_cognitive_coordination.py nexus-cloud/tests/test_studio_model.py
```
