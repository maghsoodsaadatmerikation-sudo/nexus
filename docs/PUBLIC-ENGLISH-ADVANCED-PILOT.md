# Advanced English public pilot — Super VL answer budget

## Live evidence (2026-12-21)
Existing free service nexus-studio-connections, commit
81b84a44d0816d0c15ce0101e51ecb6e9966be67, live deploy dep-dckdhnegekts738vqn80,
model nvidia/nemotron-3.5-super-vl:free, provider-default reasoning.
The prior three short probes were all complete and passed narrow checks.
A new fixed fictional academic-writing probe returned HTTP 502
`answer_budget_exhausted` after 12.26 seconds; no accepted complete response.
The request budget decreased from 5 to 4. The professional and literary
probes were deliberately not sent. No retries, new key or paid fallback.

The provider category indicates answer exhaustion; the gateway does not expose
raw token usage, so reasoning consumption is a plausible explanation, not a
directly measured token breakdown. OpenRouter documents shared completion
budgets and lower reasoning effort; NVIDIA describes reasoning as on by default
and controllable. Catalog checks for the exact free model returned zero pricing.

References:
- https://openrouter.ai/nvidia/nemotron-3.5-super-vl:free
- https://openrouter.ai/docs/guides/best-practices/reasoning-tokens

## Scoped candidate correction
For this exact free Super VL model only, request `reasoning.effort=low`
and `exclude=true` to retain internal reasoning while leaving more of the
unchanged 512-token completion cap for final prose. No increase to maximum
price, local quota, input/output caps, provider fallback, or key permissions.
Add a configuration fingerprint suffix so the old review identity is rejected
before any dispatch. Lightning and other adapters are unchanged.
The new setting is a request to the provider, not a proven hard reservation;
only live tests can establish compatibility and quality.
Local selected mocked route/contract cases passed (51 cases, including 6 new);
these exercise integration logic, not actual language fluency.

## Fixed synthetic prompts and review rubric
Evaluate only after an authorized release with fresh exact configuration
identity, zero-price catalog, accepted receipts, and sufficient available local
quota. No retries; stop on invalid/incomplete answer or unverified receipt.
Preserve at least two local admissions. Do not retain real user conversations.

**Academic (first, failed pre-change):**
Rewrite the following fictional research notes as a polished 75–100-word academic results-and-interpretation paragraph. Use no heading. Preserve all counts and the distinction between association and causation. Do not invent p-values, significance, citations, or mechanisms. Notes: 72 participants chose their own group. 18 of 36 participants using a journal and 9 of 36 not using a journal reported better sleep. Assignment was not randomized. Self-selection may affect the comparison. The data cannot establish that journaling caused better sleep.

Review: 75–100 words, 72 participants, 18/36 and 9/36 in correct groups,
self-selection and nonrandom assignment, no causal or statistical claims.
Check fluid academic register and grammar manually, not just keywords.

**Professional:**
Draft only the body of a concise, courteous email in 55–85 words. Ask whether the deadline of 12 January can be extended to 15 January. Offer to send the outline by 12 January. Do not imply the extension has already been approved, invent an excuse, or promise final delivery before confirmation. Use natural professional English; no placeholders, subject line, greeting, or signature.

Review: both dates and actual commitments, politely asks rather than assumes,
no invented reason, correct constraints, natural tone.

**Literary:**
Write a 65–85-word first-person microfiction about leaving a childhood home. Use one concrete sensory detail and avoid sentimental clichés, supernatural elements, and a title. Do not explain the story afterward. The final sentence must be exactly: I left the light on.

Review: coherent narrative, concrete sensory detail, natural English,
no cliché or extraneous commentary, exact ending and word count.
Subjective literary quality requires human review.

Recheck at least the previous exact arithmetic question if the new reasoning
profile is deployed: seven boxes of twelve pencils, nineteen removed; return
the integer only (65). Do not equate any finite set of probes with native-level
writing or independent validation. No deployment until CI and authorization.

## Live regression after low effort (#802)

Exact main `60553c11efbbf0ace89a7fa24b7d1d2c80de8139`, Render deploy
`dep-dckdn9egekts7390bf90`, configuration ID
`108e9544fdfb48bc0d8f1151fe2bdc6c3c538ee06027442d9017abace1891efc`.
[Actions run 50791942691](https://github.com/maghsoodsaadatmerikation-sudo/nexus/actions/runs/50791942691)
(job 156744082852) verified exact free model catalog, status and configuration.
The first fixed academic prompt again failed: HTTP 502 /
`answer_budget_exhausted`, 8.15 s, no accepted complete response.
Stopped after one call, eight to seven local attempts. No retry, fallback,
raw answer or new credential. Low effort did not resolve the observed bug.

## Candidate direct visible-answer correction

The same exact free Super VL route now requests `reasoning.effort=none` and
`exclude=true` to avoid spending the unchanged 512-token completion cap on
hidden reasoning. OpenRouter documents that effort none disables reasoning
where supported, and exclusion alone does not reserve output tokens. The
model's catalog description indicates optional reasoning. The actual free
endpoint's compliance is still unproven. This is a scoped compatibility
change, not a model change, not an increase to token or request limits, and
not a guarantee of correct reasoning. Earlier Lightning direct mode answered
an arithmetic prompt incorrectly, so the exact arithmetic regression is
mandatory before calling the candidate successful.

Both historical Super VL configurations (provider-default and low effort)
are explicitly rejected with 409 before reserving quota or contacting the
provider. The new fingerprint is `reasoning:direct-answer-v2`; other models,
private route, policy, key, zero-price guards, quota, and fallback rules stay
unchanged. Local actual FastAPI TestClient with mocked HTTP transport passed
both Super VL stale-ID rejection and accepted response, Lightning compatibility,
and five adapter/model combinations at 32/128/512 tokens. No network inference
during these local checks. Exact-head CI and authorized live deployment and
bounded comparison remain required. Do not autonomously retry or increase
budget if the direct profile fails.

## Academic fidelity failure breakdown (direct-answer live profile)

After #803, [run 50793633503](https://github.com/maghsoodsaadatmerikation-sudo/nexus/actions/runs/50793633503)
reported four complete HTTP 200 replies, 3/4 narrow content passes; the academic
check failed. The owner authorized one repeat of that fixed synthetic question,
not further automatic retries. [Diagnostic #805, run 50797555651](https://github.com/maghsoodsaadatmerikation-sudo/nexus/actions/runs/50797555651)
on deployed commit `43cbd403c341a050e2e6b3b153c2e36620c971b6` verified exact direct-answer-v2 identity and
zero-priced catalog. One accepted, complete HTTP 200 answer in 2.18 s;
8 to 7 local attempts. The previous narrow rubric failed specifically because
the response was **62 whitespace-counted words** (required 75–100).
All four numeral flags, both fraction-pair cues, self-selection literal/cue,
nonrandom and causation-caution cues, and journal/comparison cues were present.
No statistical-claim literal was detected. No raw text recorded, so actual
group attribution, factual accuracy, grammar and semantic quality remain
unverified; these cues cannot prove them.

### Candidate length and research fidelity policy

The public single-call system contract explicitly prioritizes user-requested
word counts and ranges over default brevity, targets mid-range and silently
checks word count without padding. Preserve group counts, denominators,
assignment and limitations; distinguish association from causation and never
invent statistics, significance, citations or mechanisms. Remove the generic
instruction to explain a mechanism even when the request forbids invented
mechanisms. Keep exact short-answer formats, editing fidelity, budget and
psyche safeguards. The resulting public policy remains shorter than half the
private policy; no change to private policy, model ID, reasoning mode, 512-token
limit, key, quota, provider fallback or cost guards. The changed policy hash
invalidates the formerly live review identity before quota or dispatch.

Local actual FastAPI TestClient with mocked HTTP transport: 14 selected
contract scenarios passed (three new length/research/short-number cases,
previous English and direct-answer checks), plus five psyche-policy unittest
cases passed. These checks verify dispatch and preservation, not actual word
count compliance by the model. Require exact-head CI and authorized live
verification. Re-test the earlier fixed academic prompt with the same
75–100-word rubric and the arithmetic exact integer; do not infer general
academic quality or clinical adequacy from narrow checks. No autonomous
retry, new key, paid routing or increase in resource ceilings.


## Deterministic prose word-count receipt (candidate after #806)

The authorized #807 follow-up reported a complete academic answer of just 52
whitespace-counted words against 75–100. The separate exact-arithmetic check
returned 65 as requested. Prompt-only midpoint guidance did not resolve that
word-length failure; do not treat it as a pass.

This candidate recognizes only explicit leading English prose word bounds
(or exact counts) within 1–512, including the known public browser wrapper.
It appends numeric-only single-call guidance and checks the accepted response
on the gateway with whitespace splitting. A host-derived response field
`word_count_check` gives the requested bounds, actual count, and status
(within, below, above, or incomplete). No rewriting, padding, retry, extra
provider request, token/price increase, or private-route change. The public
review identity changes. The browser removes conflicting default brevity and
shows an ephemeral, localized mismatch note below the unchanged answer;
truncated responses retain their existing incomplete indicator. The receipt
is not an academic-quality guarantee, does not verify semantics, and is not
a general multilingual word-count classifier. No raw live reply is retained.

Local unit and mocked FastAPI checks passed (five unit groups and 19 selected
contract scenarios); JS syntax checks passed. The local Chromium executable
was unavailable, so the added mock mobile browser regression requires CI.
Rebuilt bundled HTML and offline package identity; require the full exact-head
CI, then separately approved publication to existing free gateway and site.
At most the approved synthetic live checks, no autonomous retries.

First exact-head run caught a stale exact-string expectation in the mandatory
synthetic gateway-browser test. Update that expectation to the explicit word
count/format guidance, exercise both mismatch and in-range receipts in that
same mandatory narrow/wide mock test, and clear ephemeral word-check metadata
when private state is cleared. No provider traffic in that regression.


## Source-count fidelity after #808 live verification

[Diagnostic #809, run 50803345110](https://github.com/maghsoodsaadatmerikation-sudo/nexus/actions/runs/50803345110)
used the authorized two fixed prompts on the exact promoted public site and
gateway commit `3d5ec27e3ab964a268ee87497d3f6447f63184c0`. Catalog zero-price,
static bytes, reviewed configuration, response receipts and completion passed.
Academic: 66 whitespace words versus 75–100, correct below-minimum metadata;
total-participant numeral 72 and the literal 18-of-36 pair cue absent;
other narrow self-selection, nonrandom and causal-caution cues present.
The academic rubric still failed; literal cues do not establish attribution
or semantic fidelity. Arithmetic returned exactly 65. Two POSTs, no replay
or paid fallback, local attempts 8 to 6. No raw live model answer logged.

### Candidate bounded integer-source checklist

For an explicit English research rewrite asking to retain counts, with a
separate plain `Notes:` marker, extract only a bounded set of unsigned integer
literals and explicit count-of-denominator pairs. The instruction's word
target is excluded from that inventory. Skip ambiguous source markers,
decimal, signed, percentage, date-like or otherwise unsupported formats,
oversized sources, and other intents rather than claim partial coverage.
Add only numeric literals plus fixed checklist wording to the same existing
model call; preserve group attribution and limitations. No arbitrary source
text is promoted to the system message. No model/key/budget change, padding,
invented content or retries. Existing research caution and exact-answer
format rules remain authoritative.

For an accepted public response, `research_count_check` gives only counts of
expected and present distinct numeral/pair cues and a lexical status; no
literal inventory, raw answer, factual guarantee, or semantic review is
reported in that metadata. A complete reply with missing cues displays a
single localized note (combined with word-count mismatch if applicable).
The original reply is untouched. Malformed metadata, within-cue responses,
and truncation do not trigger this warning; private-state clear removes
ephemeral warning IDs. A cue hit is not proof of correct group attribution,
unit, statistical validity or absence of inventions. Numbers written solely
in words or less explicit denominator syntax may not match the lexical check.
Other languages/complex quantitative formats remain best effort.

Local five existing and five new helper test groups and 18 selected mocked
FastAPI/route and private isolation scenarios passed. JS and mandatory-browser
witness syntax checked; actual real-browser and full adapter regression
require exact-head CI. Rebuilt deterministic public shell/worker identity.
Require separate owner approval for deployment and any later live prompts.

First candidate CI caught the existing public HTML size gate: 575,300 bytes
exceeded the strict 575,000-byte limit. Consolidate ephemeral warning state
in the existing per-turn map and shorten the warning, retaining validation,
combined display, and private clear. Rebuilt index: 574,761 bytes; no size
limit increase or test weakening. Re-run the exact-head suite.
