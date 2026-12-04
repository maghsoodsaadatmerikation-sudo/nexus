# GIZA Cognitive Integrity V1

Optional explicit claim dependency review in the existing authenticated
orchestrator. It addresses a structural blind spot: supporting reports for a
conclusion do not resolve missing, conflicting, uncertain or opposing reports
for its declared necessary prerequisites. It does not derive dependencies from
natural language or infer logical entailment.

Supply `integrity.dependencies` as a list of one to twelve entries
`{"claim_id":"conclusion","depends_on":["premise"]}`, with an entry for
every coordination claim including roots (empty dependencies). Duplicate,
unknown, missing and cyclic dependencies reject the entire proposal.
The server reuses the already computed evidence classification; no caller
can inject a precomputed report. Deterministic topological order follows
the coordination claim order for ties. Each item preserves its direct
evidence disposition and separately lists immediate unresolved prerequisites
and deduplicated transitive origin claims. Affected independent branches
are never invented. A supported conclusion may remain a review candidate
because its prerequisites are unresolved. Opposing reports are not proof
of falsity; missing evidence is not opposition.

The existing priority for conflicts, timing, stale execution, observation
inconsistency and regression is retained; otherwise inherited claim gaps
select review_claim_dependencies. Giza apex includes that next-review
decision. The report digest is included in the existing complete proposal
receipt. The complete proposal digest binds graph edges even when changing
an edge leaves the report unchanged. No raw request text is echoed by
this report. Use non-sensitive identifiers.

This is review-only and optional, not automatic natural-language reasoning,
a truth score, a semantic verifier or a dispatch gate. It does not modify
the model prompt, add provider calls, make a final judgment, change
permissions or claim successful execution. Absent integrity input is
not assessed. No data are persisted or shared across requests. Existing
body and count bounds apply.

Twelve synthetic cases cover transitive propagation, independent branches,
repaired declared evidence, graph errors, conflict priority, determinism,
receipt binding, optional operation and authenticated endpoint behavior.
Fresh frozen cloud and integrated product CI are needed before merge.
