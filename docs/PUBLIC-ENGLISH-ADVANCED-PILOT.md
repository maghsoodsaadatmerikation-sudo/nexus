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
