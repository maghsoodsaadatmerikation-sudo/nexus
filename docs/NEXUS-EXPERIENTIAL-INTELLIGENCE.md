# NEXUS Experiential Intelligence — repeated correction review v1

The existing authenticated cognitive orchestrator accepts an optional
`experience` proposal. It reuses Spiral Engine's deterministic literal
checks to compare two to six before/after answer pairs using one shared
set of at most twelve criteria.

A correction becomes a candidate for human review only when every pair
begins with a concrete failed check, ends with all supplied checks satisfied,
introduces no new failed check, and resolves at least one criterion shared
by all pairs. Duplicate scenario IDs, identical texts, and reuse of the
same exact text across either side of different examples are rejected.
A satisfied baseline is not evidence of improvement. Distinct text or
scenario labels do not establish independence; paraphrased or invented
examples can still fool this limited review.

The response contains the correction label, criterion IDs, bounded
per-scenario findings and proposed regression-fixture labels, not the
raw before/after texts. The experience digest is bound into the unified
orchestration receipt. It is not a signature, evidence of causality,
an anonymization mechanism, or authority to change code or policy.
The overall 65,536-byte request bound and existing authentication remain.

Synthetic regression examples live in the version-controlled offline
test suite. Real user chats are not automatically captured. No learning
job, persistence, provider request, automatic fixture generation, model
training, policy change, or execution is introduced. To promote a proposed
fixture, an operator must curate synthetic data and a meaningful criterion,
review the change, and run independent before/after tests. No automatic
promotion is permitted.

Run from repository root:
```sh
uv run --project nexus-cloud --frozen pytest nexus-cloud/tests/test_experiential_review.py nexus-cloud/tests/test_cognitive_orchestrator.py
```

This branch depends on #622. The main branch does not yet include it.
Fresh integration CI and separately verified deployment are required.
