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
