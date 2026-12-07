# NEXUS product focus and readiness plan

**Status: product direction and verification plan; not a claim that the listed gates have passed.**

## Product promise

NEXUS is a focused, human-directed AI workspace for thinking, writing and better-informed decisions. The default journey is:

1. Ask in one conversation.
2. Get a useful response from a clearly identified source: configured generative model, local non-generative guide, or a named local tool.
3. Inspect the material and uncertainty that matter.
4. Decide what to keep, change, share or do.
5. Save explicitly, with a truthful indication of what is and is not protected.

The governing rule remains `A_out <= A_in`.

Machine output may inform a person. It must not silently become human judgment or gain execution authority.

## Product hierarchy: one front door, optional capabilities

| Layer | Role | Product rule |
|---|---|---|
| Conversation | The default home and primary user journey | Keep the composer, answer and next action central |
| Core work | Writing, supplied-file context, research and analysis | Surface only when relevant to the current task; require review before sending or exporting |
| Specialist labs | Music, orchestra/vocal, code and other advanced experiments | Keep optional and out of the default journey; do not present experimental output as a finished professional service |
| Constitutional core | Explicit human judgment, authority boundary and audit | Preserve as a distinct layer; never let convenience UI bypass it |

This is a navigation and communication hierarchy, not a deletion of existing tools. Existing capability should be retained behind deliberate entry points until usage evidence justifies removal.

## Model truth and AI readiness

Three states must never be conflated:

- **Local guide:** deterministic, non-generative reflection; available without a provider.
- **Model configured:** server-side settings pass local validation; this does not prove that the provider is reachable.
- **Live model verified:** a bounded, explicitly approved real-provider request succeeds against the deployed gateway and the exact reviewed configuration.

A real answer must be attributed to the selected model route. Provider errors, exhausted free quotas, missing credentials and invalid configurations must remain visible as failures. No silent scripted substitution, paid fallback, hidden retry or invented source attribution is permitted.

The existing `openrouter-free` route is a constrained option, not a guarantee of unlimited free access. It requires an operator-owned provider account/key, an independent Studio token, an explicit `:free` model identifier and provider-side quota awareness. Secrets belong only in server-side secret settings; never in README, browser storage, issues, commits or chat.

## Privacy and security truth

| Data/action | Required user-facing truth |
|---|---|
| Conversation and project history | Temporary until explicitly saved; encrypted browser archive only where that feature is used |
| Model request | Exact context preview and explicit approval before transmission |
| Provider processing | The selected external provider receives the approved request; its retention and processing terms apply |
| Local file desk and analysis | Local processing does not mean every derived export or summary is encrypted |
| Transcript, draft and exports | May be plaintext; warn before export and avoid claiming blanket encryption |
| Credentials | Provider keys remain server-side; the Studio access token is separate |
| Release seal | Proves only its documented boundary and exact candidate, not universal product security |

Do not label NEXUS end-to-end encrypted, enterprise-secure, independently audited or universally private unless those specific properties have been separately demonstrated.

## Release gates: evidence before claims

### Gate A — real model path
- Verify the deployed gateway's secret-free readiness state.
- Run one explicitly approved fictional smoke request.
- Confirm the reply came from the selected provider/model and that failures do not fall back.
- Test Persian and English separately; do not generalize quality from one language or one prompt.
- Keep provider spend limits and free-tier availability distinct from NEXUS's local attempt counter.

### Gate B — one clear user journey
- Test first visit → start conversation → receive a correctly attributed answer → continue/edit → explicit save/export.
- Verify that tool navigation preserves the draft and returns to the same conversation.
- Check phone-sized screens, keyboard behavior, RTL and accessibility.
- Measure task completion and user confusion before claiming UX success.

### Gate C — data protection
- Inventory every persisted data class: archive, draft, transcript, file, analysis result, export, token and provider response.
- Classify each as transient, encrypted-at-rest, plaintext or externally transmitted.
- Add protection only with a documented threat model, migration path and recovery test.
- Verify restore from an actual owner-held backup before claiming recoverability.

### Gate D — operational truth
- Record source commit, deployed commit, service identity and public asset digest independently.
- Verify health, model response, rollback and recovery separately.
- Keep static Studio, model gateway and Rust constitutional core deployment claims separate.
- A green source CI run or provider LIVE badge alone is not public acceptance.

### Gate E — product evidence
- Run a small, consented usability test with representative tasks.
- Track completion, time-to-first-useful-answer, abandonment, save failures and user understanding of model/local distinctions.
- Publish only aggregated, consented metrics; do not collect private prompts by default.
- Define a support and incident path before calling the service production-ready.

## Scope discipline

The next product milestone is **one reliable conversation journey**, not another lab or another dashboard. Do not expand tool count until the primary journey passes Gates A–D. Specialist labs remain available as optional experiments and should not dominate the homepage, README opening or onboarding.

## Explicit non-claims

This plan does not assert that a real model response has been independently verified today, that the public Render site has been redeployed, that Android hardware acceptance has passed, that private data is encrypted in every storage/export path, that an independent security audit exists, or that NEXUS has production SLA, paying customers or traction.

## Product corrections adopted — 7 December 2026

This section converts the external critique into decisions that can be checked against the product.

### 1. One product, one first journey

The public promise is a focused workspace for thinking, writing and working with evidence. The first journey is:

**Ask → receive an honestly attributed response → continue or revise → save intentionally.**

The default landing point is Chat. Projects organize work. Tools are secondary and searchable. Specialist music, orchestra/vocal, astrology and sky experiments remain optional labs and must not compete with the core writing, research, files and analysis tools in the first tool choices.

### 2. Model truth is a release blocker, not a marketing detail

The deterministic guide must be called a local guide, never an AI-generated answer. The optional on-device model is a constrained drafting aid, not a general assistant. Remote model chat may be advertised only after a real provider response is verified from the deployed route, with the exact model identity and failure behavior checked. A rate-limit response is a failed live acceptance, not a reason to silently retry, switch to a paid route or show scripted text.

No new provider, credential, billing arrangement or paid infrastructure is assumed by this plan. If no already-authorized free provider is available, the product must state that remote generation is unavailable rather than pretend the gap has been solved.

### 3. Consent should be meaningful, not repetitive

Preserve explicit review when information leaves the device, when a model/provider/destination changes, and before irreversible or externally visible actions. Avoid asking again for low-risk navigation or reversible local actions. A scoped session permission may cover ordinary follow-ups only while the same provider, conversation and data class remain in scope; changing any of those must revoke it. Do not trade away exact-context review merely to reduce clicks.

### 4. Architecture should follow the product boundary

Keep the existing Rust authority boundary and gateway where they enforce real invariants. Do not add another service, framework, dashboard, memory subsystem or release layer for a feature that can live inside the existing Studio. Treat the static/offline pilot, Studio, model bridge and Stage D gateway as distinct deployment surfaces; never describe one surface's CI or LIVE status as proof for another. Consolidation means fewer user-visible paths and fewer duplicated responsibilities, not a risky rewrite of protected infrastructure.

### 5. Security language must match evidence

Use precise terms: encrypted browser archive, local processing, reviewed external request, transport authentication, source identity, or provider-reported status—only where each is actually demonstrated. Do not use blanket claims such as end-to-end encrypted, independently audited, production-secure or sealed product. Document what is not covered: plaintext drafts/exports, browser/device compromise, provider retention, key loss and unverified runtime state.

### 6. Release and operating truth

Every release claim names one immutable source SHA, one surface, one deployment identity and the acceptance evidence for that same candidate. Render AutoDeploy being off means a GitHub merge does not publish Studio. Railway Stage D, Render Studio and the offline pilot have separate readiness and rollback gates. A sleeping service is not an always-on service.

### 7. First audience and distribution

The initial audience is people who need to think and write carefully from supplied material. NEXUS is not positioned as a medical, legal or financial decision authority. Start with a small, consented beta, observe task completion and confusion, then publish practical demonstrations through free channels. Do not buy ads, add a new domain or infer product-market fit from repository activity.

### 8. Feature admission rule

No new specialist lab or infrastructure is admitted until the primary conversation journey passes the model-truth, privacy, exact-source deployment and real-browser gates above. Retain existing optional work behind Tools until usage and maintenance evidence supports retirement. This prevents scope creep without deleting work blindly.
