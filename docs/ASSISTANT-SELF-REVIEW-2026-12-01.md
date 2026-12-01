# Bounded self-review in NEXUS

The server now requests a final answer self-check within the existing model response, not a second model call. The policy covers missed requirements, contradictory statements, arithmetic/units, unsupported claims and fabricated actions. Because policy text participates in the configuration fingerprint, a changed server policy requires a fresh configuration review. This is a behavioral instruction, not a measured improvement in live inference or independent verification.

The Rust review protocol also prevents model-labelled contradictions from being treated as nonblocking. Existing maximum revision count, source allowlist, and host-controlled revision authorization remain unchanged. The Rust review session is still separate from the public Studio composer; this patch does not add an autonomous execution/revision loop.

Offline verification: `cargo test --locked --lib assistant_review` and `uv run --frozen --project nexus-cloud pytest -q nexus-cloud/tests/test_studio_model.py`. The existing transport tests bind the exact current server policy and invalidate stale reviews. No provider calls, additional paid resources, or deployment occur during this patch.
