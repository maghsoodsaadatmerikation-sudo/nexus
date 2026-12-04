# NEXUS Spiral Engine — bounded answer revision review v1

The authenticated endpoint POST /studio/api/answer/review compares up to
three caller-supplied answer candidates against up to twelve exact literal
contains/excludes criteria. It never requests additional model completions,
rewrites an answer, executes actions or stores text.

The first candidate is the baseline. A revision is considered a strict
improvement only when it resolves at least one currently failed criterion
and introduces no new failed criterion. Review stops at regression, plateau,
all literal checks satisfied, or candidate limit. Later unreviewed candidate
IDs are reported explicitly. A deterministic digest binds the complete input
including unreviewed candidates. Raw texts and literals are not echoed;
the operator controls the nonsensitive IDs. Authentication precedes bounded
body admission (65536 bytes, ten seconds).

Exact substring checks are intentionally narrow and case-sensitive. They do
not establish semantic correctness, evidence authenticity, factual accuracy,
contradiction-free natural language, or overall quality. A model could game
literal checks. No automatic application or independent verification is
claimed. Criteria must be reviewed by a human; no arbitrary regex or code is
executed. Conflicting exact literals and duplicate IDs are rejected, but
not all logical incompatibilities between different literals are detectable.

This is a backend review contract; no chat UI integration, autonomous
revision generation, provider calls or production rollout is included.
The existing single-call model self-critique remains unchanged.

Offline verification:
```sh
uv run --project nexus-cloud --frozen pytest nexus-cloud/tests/test_spiral_review.py
```
