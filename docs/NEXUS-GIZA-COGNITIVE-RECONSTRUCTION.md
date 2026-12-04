# GIZA Cognitive Reconstruction V1

This optional review extends cognitive integrity with a bounded comparison of
two explicitly supplied evidence sets against the same reviewed claim graph.
Supply `reconstruction.previous_evidence` (up to 36 Evidence records), together
with the existing `integrity` graph and current coordination evidence. Both
sets are caller declarations, not authenticated historical snapshots.

The current dependency graph is reviewed once by integrity. Reconstruction
validates baseline evidence with the existing coordination rules and compares
the exact per-claim sets of evidence ID, source-family label and stance.
Reordering records does not count as change; additions, removals, reassigned
source labels, ID changes and stance changes do. Even a change that leaves
the aggregate supporting/ opposing classification unchanged is tracked.
The report propagates changed origins through the existing topological
order, deduplicating convergent dependencies. Changed claims and their
descendants become review candidates; independent branches are merely
outside the declared change scope, not proven valid or safe to reuse.
Remaining unresolved origins are retained even when a claim is outside the
change scope. The existing conflict, timing, execution and regression
priorities take precedence over targeted reconstruction advice.

The existing full request receipt binds both evidence sets and the graph;
the report digest binds the selective review output. No raw user request
text is included in this report. Use non-sensitive identifiers. Graph
changes, evidence authenticity, actual textual or semantic changes inside
an unchanged declaration, and logical entailment are not assessed. The
caller must supply a new graph review when the graph changes.

No automatic answer reuse, rewriting, inference, persistence, execution,
cost reduction or factual verification is claimed. This is a review plan
for targeted human or separately authorized model revision, not a model
runner. Existing body-size and count limits remain unchanged.

Fourteen synthetic test cases cover evidence change kinds, unchanged
reordering, multiple changed origins, malformed baseline, conflict priority,
receipt binding and authenticated route. Fresh integrated and frozen cloud
CI is required before merge. Production activation is separate.
