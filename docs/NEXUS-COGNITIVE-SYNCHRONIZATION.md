# NEXUS Cognitive Synchronization Engine v1

The existing authenticated cognitive orchestrator accepts an optional execution
snapshot. It binds a declared project/run, complete reviewed plan, exact plan
SHA-256, observation timestamp and up to twelve step-status observations.
The plan digest is recomputed from the validated plan. If a counterfactual
simulation is also supplied, both must refer to the same exact plan.

Missing or duplicated observations are not silently interpreted as success.
Unknown step IDs, duplicate observations, future timestamps and mismatched
plan digests reject the proposal. Missing prerequisites propagate through
reported running/succeeded steps, which are flagged as inconsistent rather
than accepted as completed. Independent steps remain separately reviewable.

Snapshot age is compared with the server clock. The default freshness window
is 300 seconds, configurable in the proposal within 1–3600 seconds. A stale
snapshot cannot qualify for all-steps-reported-success. These timestamps and
statuses are caller declarations, not authenticated provider observations;
freshness and consistency do not establish truth or completion.

The unified review preserves separation of hypothetical simulation, literal
revision checks, experiential review and declared execution observations.
A snapshot digest is included in the unified receipt. Review priorities
place evidence conflicts and timing constraints ahead of stale snapshots,
inconsistent execution reports and regression review. Missing execution
snapshots are null, not successful results. No raw plan text is returned by
the snapshot component. IDs and digests are not anonymization or proof of
authorship.

This change carries the experience review from #623 onto current main, which
includes merged #624. It uses the existing authentication, request limit,
route snapshot and time observation. No execution, scheduling, external status
polling, new provider call, persistent storage, memory retrieval or automatic
policy modification is introduced. Actual runtime evidence and project-memory
integration remain separate work.

Offline verification:
```sh
uv run --project nexus-cloud --frozen pytest nexus-cloud/tests/test_cognitive_synchronization.py nexus-cloud/tests/test_experiential_review.py nexus-cloud/tests/test_cognitive_orchestrator.py
```
Fresh combined CI and separately verified production deployment are required.
