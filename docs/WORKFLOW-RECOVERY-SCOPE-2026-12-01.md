# Workflow recovery and receipt scope

An interrupted action can have side effects even without a completion receipt. Cancellation is reconciled before any retry review. A failed child step with unresolved prerequisites is inconsistent rather than retry-ready. Independent queued steps retain their own review frontier. Unified workflow review rejects current and prior evidence whose project, workflow, run or exact plan identifiers differ from the declared scope, including missing workflow identifiers. Scope consistency is not authentication; this module remains advisory and does not execute tools, grant permission or prove completion.

Regression: `node scripts/test-studio-workflow-review.mjs`. No new provider requests, service, permission or paid resource is introduced. Public Studio integration of the orchestration core remains separate.
