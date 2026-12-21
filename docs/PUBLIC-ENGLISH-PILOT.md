# MERIKATION public English-first quality pilot

## Scope and evidence

The owner reported a public Persian answer with unrelated words in multiple scripts on 2026-12-21, and prioritized professional English for the next release. The public free route now defaults to English even for other-language input, with explicit language/translation requests treated as best-effort. Intentional names, quotations and code remain intact. Private multilingual routing is unchanged.

This is single-call prompt/policy engineering, not training, independent editing or a claim of native-level English. The exact free NVIDIA model, direct-answer setting, request/output bounds, zero-price routing and key separation are unchanged. The model's free endpoint is unsuitable for confidential or personal data.

## Live baseline (before English-first policy)

Diagnostic PR #796, GitHub Actions run 50749610286, job 156603275532, exact live commit 3839c990c43ceb9ae8200e0082b7dffd0d57ca2a. Each of three nonpersonal synthetic requests returned HTTP 200, complete, accepted zero-cost receipt, and Latin-script-only letters. Narrow checks:

| Probe | Result | Latency |
| --- | --- | --- |
| Grammar-only copyedit of a fictional report | Pass | 0.66 s |
| Exact integer arithmetic format | Fail | 0.46 s |
| Conceptual distinction between prayer, choices and empirical evidence | Fail | 1.11 s |

A narrow failure is not proof of mathematical or philosophical inaccuracy; raw answers were not retained or independently evaluated. A latency observation is not a service-level guarantee.

## Acceptance and next steps

1. Re-run the same three fixed synthetic prompts and narrow checks on the exact new configuration after deployment; do not change the rubric between baseline and follow-up. Stop on transport, receipt or cooldown failure. No paid fallback, no automatic replay and no actual user messages.
2. Before claiming broader quality, collect a separate English benchmark of editing, formal correspondence, creative writing, factual grounding, reasoning, multi-turn context and code, with explicit expected constraints and independent human review of naturalness, accuracy and relevance. Report failed and skipped cases as well as successes.
3. Do not equate transport success, a script check or one model-generated self-check with verified semantic quality. If the free model still fails, evaluate eligible genuinely zero-price alternatives in an isolated, owner-authorized experiment rather than routing paid traffic or silently changing the public model.
4. Remain an experimental public demo until quality, privacy, reliability and real user evidence support a wider release. Other languages require their own native-speaker acceptance checks.
