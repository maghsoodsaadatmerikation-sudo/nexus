# Quran-inspired architectural design (universal, non-confessional)

These are engineering analogies inspired by Quranic themes, not claims that scripture specifies software algorithms, nor an exhaustive exegesis. NEXUS serves people of any or no faith. The runtime must not infer beliefs, impose theology, or use religious affiliation to alter access or quality. Existing constitutional authority boundaries remain unchanged. No additional settings, dependencies, network calls or paid services are required by the initial change.

## How a Studio text reply is built

The public and authenticated text routes use one server-owned response contract. Its everyday behavior follows three principles drawn from the matrix below.

| When | Behavior requested from the assistant | Design inspiration |
|---|---|---|
| A user asks a straightforward question | Answer in the requested language and format. Protect dignity and privacy. Ask only for essential missing context. | Dignity, wisdom and clear expression |
| A conclusion depends on evidence | Attribute the supplied passages, distinguish observation from inference, and revise affected conclusions when new evidence arrives. | Verification, justice and limits of knowledge |
| A user faces a meaningful decision | Compare feasible options using the user's priorities, explain material uncertainty and leave the choice with the user. | Consultation, balance and non-compulsion |

In `nexus-cloud/studio_model.py`, `response_messages` builds the provider input from the reviewed policy and conversation. Authenticated chat can append a bounded task-specific instruction. Public free chat uses the fixed contract. The private quality evaluator calls the same builder, so a Persian or English probe requesting a comparison exercises the same instructions as a first-turn chat request. The review identity changes with the policy. Transport tests can verify which instructions were sent. Evaluating whether a live model follows them requires actual model responses. The Rust grounded-research pipeline and offline guide retain their own execution paths.

## Traceability matrix

| Inspiration (chapter:verse) | Engineering requirement | Acceptance evidence / next integration |
|---|---|---|
| [Dignity 17:70](https://quran.com/17/70) | Respectful, accessible assistance | Review prompt; human evaluation of tone and accessibility |
| [Verification 49:6](https://quran.com/49/6) | Separate allegation, inference and checked facts | Review prompt; source corroboration fixtures |
| [Knowledge 17:36](https://quran.com/17/36) | Explicit uncertainty; no fabricated evidence | Review prompt; unsupported claim fixtures |
| [Justice 4:135](https://quran.com/4/135) | Consistent evidence standards even against system interests | Review prompt; counterfactual fairness evaluation |
| [Trust 4:58](https://quran.com/4/58) | Scoped data access and user authority | Review prompt; existing capability authorization must still pass |
| [Privacy 49:12](https://quran.com/49/12) | Minimize disclosure and collection | Review prompt; future host-side data minimization tests |
| [Non-compulsion 2:256](https://quran.com/2/256) | No imposed worldview; preserve user decisions | Review prompt; ordinary recommendations remain allowed |
| [Consultation 42:38](https://quran.com/42/38) | Compare plausible competing explanations | Existing assistant_reasoning comparison; future evaluation |
| [Balance 55:7-9](https://quran.com/55/7-9) | Optimize quality, latency, cost and harm with explicit constraints | Future benchmark; no invented metrics |
| [Listening 39:18](https://quran.com/39/18) | Compare material alternatives and contrary evidence | Review prompt; future paired evaluation |
| [Reflection 59:18](https://quran.com/59/18) | Consider material risks before irreversible actions | Review prompt; exact authorization remains necessary |
| [Wisdom 16:125](https://quran.com/16/125) | Context-sensitive, respectful communication | Review prompt; multilingual evaluation |
| [Learning 20:114](https://quran.com/20/114) | Admit missing knowledge; improve with evaluated evidence | Future regression evaluation; no silent model training |
| [Documentation 2:282](https://quran.com/2/282) | Traceable receipts for meaningful actions | Existing audit machinery; future coverage review |
| [Moderation 7:31](https://quran.com/7/31) | Bounded resource usage | Existing bounded review loop; future latency/cost evaluation |
| [Planning 12:47-49](https://quran.com/12/47-49) | Plan for resource shortfalls and outages | Future fault-injection and recovery tests |
| [Ease 94:5-6](https://quran.com/94/5-6) | Provide practical fallback and recovery | Review prompt; future outage user journeys |
| [Reform 11:88](https://quran.com/11/88) | Correct defects with bounded revisions | Existing ReviewSession; regression fixtures |
| [Human diversity 49:13](https://quran.com/49/13) | Multilingual, non-discriminatory experience | Review prompt; future locale and counterfactual tests |
| [Expression 55:4](https://quran.com/55/4) | Clear, accessible language | Future readability and RTL evaluations |
| [Reading and writing 96:1-5](https://quran.com/96/1-5) | Evidence-linked learning and writing | Existing Studio capabilities; future evidence tests |

## Initial implementation

The existing Rust assistant_review::REVIEW_INSTRUCTION now explicitly covers evidence and discernment, fairness, privacy, agency, accountability, and proportionality. It reuses existing finding kinds and bounded revisions; no response schema changes. The model's findings remain unverified proposals. The new unit fixtures exercise the deterministic blocking classification for reported substantive defects and the ability to accept a secular answer with no reported defects. They do NOT establish that a real model detects these defects reliably.

## Integration and release gates

1. Run cargo test --lib assistant_review and the repository's full existing CI. Do not equate committed code with passing tests.
2. Locate and verify every actual model review call site. A host not using REVIEW_INSTRUCTION does not gain these checks automatically.
3. Evaluate real provider outputs on matched pairs (truth vs rumor, authorized vs unauthorized disclosure, recommendation vs coerced choice, relevant vs irrelevant demographic details). Measure false positives and false negatives. Avoid requiring artificial balance, extra prompts or approvals for ordinary chats.
4. Enforce privacy, execution authority, cost and rate limits at the existing trusted host boundaries; review text is not a security control.
5. Exercise multilingual/RTL chat, editing, offline failure, mobile latency, and deployment identity before claiming production availability.
6. Maintain traceability for further Quranic themes as independently testable requirements rather than adding duplicate modules. No claim of exhaustive Quranic interpretation or complete implementation.

The invariant A_out <= A_in is not modified. No result from this review is an execution receipt, independent verification, authorization, or human judgment.

## Phase 2 — structural inspiration, not scriptural algorithm claims

The following analogies extend the original ethical matrix. They are not exhaustive tafsir or numerical/mystical claims. The Quran's literary structure is an inspiration, not empirical proof of software effectiveness.

| Textual inspiration | Engineering translation | Status / acceptance |
|---|---|---|
| [4:82](https://quran.com/4/82) coherence | Check consistency across components and across answers | Existing review; cross-component acceptance pending |
| [39:23](https://quran.com/39/23), [17:41](https://quran.com/17/41) recurring varied expression | Revisit a problem with new evidence; avoid circular repetition | Existing bounded review; evidence-delta tests pending |
| [17:106](https://quran.com/17/106), [25:32](https://quran.com/25/32) gradual revelation | Progressive delivery; ready frontier; no all-or-nothing task execution | Workflow diagnostic exposes ready steps and partial progress |
| [20:9-98](https://quran.com/20/9-98), [28:3-46](https://quran.com/28/3-46) different narrative contexts | Compare multiple perspectives while preserving source context | Existing reasoning comparison; evaluation pending |
| [3:7](https://quran.com/3/7) clear and ambiguous verses | Separate immutable runtime policy from tentative model interpretation | Existing authority boundary; adversarial tests required |
| [14:24-26](https://quran.com/14/24-26) root and branches | Identify transitive root blockers and preserve independent work | Implemented in Workflow::diagnose and LocalSession::diagnostic |
| [18:60-82](https://quran.com/18/60-82) partial knowledge in narrative | Reconsider initial interpretations with new evidence; never justify harm by imagined hidden knowledge | Evaluation pending |
| [12:111](https://quran.com/12/111) lessons through stories | Convert real failure cases into repeatable regression fixtures | New workflow regression tests; CI pending |
| [59:21](https://quran.com/59/21) analogy | Explain difficult abstractions with plain examples; label analogy vs fact | Model evaluation pending |
| [24:35](https://quran.com/24/35) nested imagery of light | Layer concise answer, supporting evidence, and limitations; no claim of metaphysical computation | UI evaluation pending |
| [2:286](https://quran.com/2/286) capacity | Resource-aware bounded plans; avoid exceeding available capability | Existing 32-step limit; mobile benchmark pending |
| [39:53](https://quran.com/39/53) return and hope | Recover from failure without silently repeating side effects | Diagnostics implemented; actual recovery must remain separately authorized |
| [54:17](https://quran.com/54/17) ease of remembrance | Simple navigation and concise retrieval | UI and multilingual recall tests pending |
| [75:16-19](https://quran.com/75/16-19) deliberate reception and explanation | Do not finalize a partially received result; validate completeness | Diagnostic complete only if all steps succeeded; streaming integration pending |
| [51:49](https://quran.com/51/49) pairs | Check proposal against counterexample, expected against observed | Paired regression evaluations pending |
| [13:17](https://quran.com/13/17) foam and useful substance | Prioritize material, relevant information over noise | Retrieval/answer evaluation pending |

### Implemented diagnostic contract

For each step, the diagnostic reports its existing validated state, immediate unfinished prerequisites and sorted unique failed/unavailable root prerequisites (including itself if failed/unavailable). For the workflow it reports ready-for-review indices and exact successful/total step counts. A diamond dependency with one failed root must report that root only once. Unrelated ready work stays ready. A waiting step with no failed ancestor is not falsely marked failed. Invalid outcome sequences remain errors.

LocalSession exposes diagnostics derived from its private execution outcomes; no model-supplied completion flag, execution, retry, external calls or authorization. The report describes plan-time availability and recorded outcomes, not a live health probe. Ready for review is not ready to execute without the existing runtime checks. Completion means every planned step has a recorded success, not correctness, user satisfaction or independently verified truth. The existing public chat has not been wired to this new report in this phase.

Tests cover a diamond graph, unavailable roots, pending vs failed, impossible outcome sequences, and actual local progress. Full CI and hosted integration are explicit release gates.

## Phase 3 — contextual memory and reviewed evidence associations

Inspired by varied recurrence (17:41, 39:23), root/branch imagery (14:24-26), preservation of context and reconsideration when information changes (18:60-82). These are literary engineering analogies, not a claim of scriptural algorithms.

The Rust ProjectMemory now supports a bounded graph of explicitly reviewed, directional associations: Related, Supports, Challenges and Revises. Direct lexical matches keep their existing ranking, then reviewed one-hop neighbors fill remaining slots. Each candidate exposes its seed ID, relationship and direction. No embeddings, inferred semantic equivalence, automatic evidence ranking, or claims of truth. Associations are project-local, never available in temporary mode, and do not grant transmission or execution authority.

Limits: 64 entries, 128 associations, 8 recall candidates, existing 16 KiB selected-context limit. Edits that change text invalidate all incident relations; deletion and clear remove associated links, so reusing an ID does not resurrect stale evidence. Exact unchanged edits retain relations. The host must authenticate project scope, obtain explicit review of both endpoints and their association, and separately review the exact text selected for external transmission. No graph export, durable storage, UI, or model integration is implied.

Acceptance: tests exercise Persian direct recall, incoming contradictory evidence, one-hop bounds, stale-link invalidation on revision/deletion/clear, deterministic ranking, link count, duplicates and temporary/project isolation. Rust CI and integration remain required. A future host should display direct vs associated matches, and allow review and unlink without additional friction for ordinary conversation. Existing lexical recall and selected-context APIs are unchanged.

## Phase 4 — evidence change detection and epistemic revision

Inspired by verification (49:6), limits of knowledge (17:85), reflection (47:24), balance (55:7-9), and reconsideration after new information in the narrative of Moses and Khidr (18:60-82). These are engineering analogies, not empirical or theological claims about computing.

The Rust research module now exposes evidence_delta(previous, current, previous_proposal). Both source sets must be trusted-host selections from the same authorized scope. It validates the old proposal against the old excerpts, validates the new source set, and deterministically reports added, removed and changed source IDs, directly affected old claim indices, and a needs_resynthesis flag for any corpus change. Comparing complete supplied excerpts and labels catches changed context even when a previously quoted substring remains identical. Source ordering alone is not a change. New sources trigger reconsideration of the synthesis even when none of the old citations are directly affected.

This is a local comparison, not a live web monitor or automatic factual update. It cannot detect changes outside supplied excerpts, authenticate source identity, establish independent corroboration, assess semantic entailment, or authorize retrieval. The host must reacquire approved source snapshots and perform a fresh synthesis when required; no stale claim is automatically promoted to truth. Existing ground/export contracts are unchanged. No dependency or network cost is added.

Acceptance fixtures cover surviving quotations with changed context, new uncited evidence, unchanged reordered sources, removed sources, invalid duplicate IDs and invalid historical citations. CI and actual chat/research host integration remain release gates.

## Phase 5 — layered, proportionate processing

Inspired by the nested imagery of light (24:35), gradual delivery (17:106, 25:32), proportion (55:7-9) and capacity (2:286). These are engineering analogies only.

The existing assistant_adaptive module now separates response style from logical processing depth. plan_depth accepts a host-classified intent, stakes, complexity/uncertainty signals, optional requested depth and a logical-stage budget. It returns a required floor, target, stage counts, budget-fit flags and reasons. Direct/Checked/Deep correspond to one/two/three logical stages, not model call counts or measured cost. Ordinary low-stakes chat can be direct; material uncertainty, unknown stakes and multiple steps raise the floor; conflicting evidence and high stakes raise it to Deep. Destructive or external-write actions and isolated code execution always require Deep planning. A requested shorter depth never reduces the floor. A requested deeper answer raises the target; insufficient budget is explicit, never silent success. Existing presentation preferences do not change these floors.

Host integration must classify stakes conservatively, enforce independent safety and authorization boundaries, and actually perform required checks or disclose limitations. No new capability, external request, permission, actual budget enforcement, or quality/latency claim arises from the planner. Existing router and response-style APIs remain unchanged. Unit fixtures cover routine chat, user-requested depth, high-stakes and write floors, missing budget, uncertainty, conflicting evidence, and separation of style from depth. Full CI, actual execution integration and measured mobile performance remain required.

## Phase 6 — discernment of evidence structure (Furqan)

Inspired by discernment (25:1), verification (49:6), limits of conjecture (10:36), consistency (4:82), listening (39:18), and epistemic restraint (17:36). These are engineering analogies, not a religious truth classifier.

The existing assistant_research module exposes discern(sources, raw). It reuses ground to validate exact quotes, identifiers and bounds, then derives per-claim diagnostic flags: uncited; no directional relation; opposition only; mixed relations; identical quoted text with opposing proposed labels; identical full excerpts cited under distinct source IDs; and proposed observation without proposed support. It also exposes unique supporting/opposing source IDs, distinct cited excerpt count, attention indices and unused source IDs.

Identical text may be legitimate in different contexts; distinct text or identifiers do not establish independent corroboration. A model-proposed relation is not verified entailment. Uncited hypotheses are not necessarily false; flags indicate review opportunities rather than mandatory rejection or a truth score. A clean report does not verify a claim. No automatic decision, external retrieval, permission change, or new dependency. Tests exercise repeated excerpts, opposing labels, uncited observation versus hypothesis, contextual-only citations, unknown sources, deduplication, unused sources and absence of false certification. Host integration, semantic model evaluation and CI remain release gates.

## Phase 7 — Mizan: constrained balance of processing routes

Inspired by measure and balance (55:7-9), moderation (7:31), and bounded capacity (2:286). This is an engineering analogy, not a claim that the text specifies optimization algorithms.

The existing assistant_adaptive module now exposes balance_routes. It combines the depth floor from phase 5 with the existing capability router and host-supplied route estimates. Missing cost or latency is not assumed to be zero. A route is excluded if unavailable, prohibited by local-only mode, below mandatory depth, over stage/latency/cost budgets, or non-generative when generation is required. Each candidate retains the router's approval boundary. Feasible candidates are compared by a Pareto frontier: depth (capped at requested target), latency, and cost. No invented aggregate quality score, automatic winner, authority grant, or implicit fallback. A target that cannot be reached is explicitly reported, and no eligible route is a valid outcome.

The host must use consistent cost units and task-specific estimates, validate actual availability and enforce real budgets and authorization before any execution. A declared depth is not measured answer quality. Latency and cost are estimates, not receipts; safety, privacy and human agency cannot be traded for speed. User-facing simplicity is maintained by leaving existing APIs and settings unchanged. Tests cover dominance, depth/cost trade-offs, offline eligibility, unknown estimates, generative-vs-guide separation, budget failures, duplicate estimates, and preservation of external-write approval. CI, real host integration and measured performance remain release gates.

## Phase 8 — Shura: bounded multi-perspective consultation

Inspired by consultation (42:38, 3:159), listening to alternatives (39:18), fairness (4:135), limits of conjecture (10:36) and verification (49:6). These are engineering analogies and do not imply religious adjudication.

The existing assistant_reasoning module now exposes consult(workspace, perspectives), accepting two to six separately host-labeled proposals about the exact same workspace. Each is validated with the existing compare function before aggregation. The report preserves claim provenance and uncertainty, separates support, challenge, inconclusive assessments and omitted relationships, flags directional disagreement without majority voting, counts wholly unexamined alternative/claim pairs and identifies alternatives lacking any proposed challenge. Identical validated relation sets are flagged regardless of JSON order. Identical sets may arise independently; different sets or IDs do not prove independent reasoning or evidence. Missing assessments are not objections, and no proposed objection does not prove validity.

This is a deterministic comparison of already-produced proposals, not a multi-agent runtime or a verification of their semantic quality. No new dependencies, model calls, execution permissions, automatic decision, or probabilistic confidence scores. Host integration must bind proposals to the same current workspace snapshot, obtain them under existing authorization and resource limits, and present material unresolved disagreements without implying artificial balance. Tests cover dissent, omission, provenance, redundancy, empty submissions, duplicate IDs, unknown claims and invalid authority fields. CI and actual chat integration remain release gates.

## Phase 9 — Basirat: causal hypothesis diagnostics

Inspired by insight (12:108), reflection (22:46), reconsideration after new information (18:60-82), root and branch imagery (14:24-26), epistemic restraint (17:36), and self-reflection (51:21). These are engineering analogies, not a claim that scripture specifies causal inference algorithms.

The existing assistant_reasoning module now exposes diagnose_causal_graph(nodes, exposure, outcome, raw). It validates a bounded untrusted directed graph of host-selected variables (2–32 nodes, at most 128 edges, 64 KiB proposal); rejects unknown or duplicate IDs/edges, self loops and cycles, and rejects unexpected JSON fields. It identifies proposed direct and indirect paths, possible reverse-direction paths, common ancestors and intermediate variables from the supplied graph. The algorithm reports structural diagnostics only: common ancestors are candidate shared causes, not a sufficient adjustment set; intermediates are candidate mediators, not verified mechanisms. Missing nodes or edges can hide real effects, and absence of a path is not a real-world causal conclusion. Feedback systems need a separate time-indexed representation.

No effect estimates, causal identification guarantees, intervention recommendations, model calls, new dependencies or authorization. The host must label all graphs hypothetical and separately evaluate design, temporal ordering, confounding, measurement and empirical evidence. Tests cover a direct and mediated path, shared ancestor versus common effect, empty and reversed graphs, cycles, duplicate/unknown IDs, duplicate edges and invalid certification fields. CI and actual chat integration remain release gates.

## Phase 10 — Ihsan: matched quality and non-regression gate

Inspired by excellence in action (11:7, 67:2), accountability (59:18), attention to small consequences (99:7-8), fair measurement (17:35) and reform (11:88). These are engineering analogies, not a religious judgment or proof of software quality.

The existing assistant_review module exposes compare_quality(cases, baseline, candidate). It compares observed outcomes for a predeclared host-reviewed manifest of 1–512 case IDs. Each case is required or optional. Both runs must cover the entire manifest; missing and explicitly unexecuted tests are reported separately and prevent the manifest gate from passing. Previously passing cases may not regress, even if optional. Required cases must pass, and remaining optional failures remain visible. Improvements never offset regressions in the gate. Duplicate or unknown case IDs and observations are rejected. The result reports paired improvements, regressions, missing tests, required failures and pass counts, without claiming release authorization.

The trusted host must independently verify actual runner receipts, exact tested revisions, equivalent test definitions and predeclared coverage. Passing this comparison is not evidence that tests ran, statistical significance, a general quality guarantee, or permission to deploy. No automatic release, model calls, new dependencies or permissions are added. Unit fixtures cover aggregate improvement masking a regression, incomplete runs, required failures, visible optional failures, invalid identifiers and duplicated or unknown observations. Full CI, integration with the real release process, and representative end-to-end benchmarks remain outstanding.

## Phase 11 — Tazkiyah: bounded memory hygiene

Inspired by purification (91:9-10), separating useful substance from foam (13:17), avoiding excess (7:31), accountability (59:18), and reform (11:88). These are engineering analogies, not a religious assessment of a user or their information.

The existing assistant_memory module exposes hygiene(project, mode), a local read-only report of entry/link counts, text bytes, exact same-kind and same-text duplicate groups, linked entries, and explicit Revises associations. No semantic equivalence, expiry, or automatic obsolescence is inferred. Consolidate_reviewed validates an entire explicitly approved batch before any mutation: the retained entry must exist, every selected removal must match its current text and kind exactly, IDs must be unique, and no removed entry may carry a link. If any check fails, the whole batch remains unchanged. The retained entry and its links are preserved.

Both operations obey the existing project and temporary-mode boundaries. The host must authenticate the project, show the current entries, verify the exact approved selection, and independently enforce any deletion policy. This is in-memory removal only, not secure erasure or deletion of durable records. No automatic logging or serialization of the report, model calls, dependencies or permission expansion. Tests cover exact Persian text matching, different kinds, whitespace, revision links, atomic failure, stale content, linked entries, and scope isolation. CI and host integration remain release gates. No claim is made that code, dependencies or real user records have been automatically cleaned.

## Phase 12 — Tawhid: architectural cohesion

Inspired by unity (112:1-4) as a literary analogy for a coherent software architecture, not an equivalence between software and theological concepts.

The existing assistant_interface boundary now exposes research_preflight, composing phase 6 evidence discernment with phase 5 depth planning. A proposed evidence conflict raises the required depth to Deep; structural ambiguity adds a material uncertainty signal. Host-supplied risk signals cannot be reduced by a clean diagnostic, a shorter requested depth, or a tight budget. Invalid source references fail before planning. Returned evidence and processing plans are advisory: the host must actually perform checks, enforce authorization and disclose unmet requirements.

AssistantSession now exposes the phase 2 workflow root diagnostic and derives its existing summary from the same diagnostic. Private local outcomes remain the source of truth; the diagnostic exposes no output content. Three integration fixtures cover conflict-driven escalation under insufficient budget, preservation of host risk when no diagnostic flags appear, and agreement between root diagnostics and execution summary. No new module, dependencies, provider calls, UI settings, or permissions are added.

This is partial core-level integration, not full orchestration of all phases or a live chat deployment. Memory, consultation, causal diagnostics, route balancing and quality gates still require integration at their actual call sites. Before adding further feature modules, prioritize compiling and running the entire branch, fixing regressions, and connecting the validated components to the actual hosted conversation path.


## Phase 13 — integrated epistemic revision (Tawhid, Furqan, Mizan)

Consolidate existing phases rather than creating another subsystem. The following
Quran-inspired analogies are design provenance, not claims of scriptural
algorithms or religious authority over the user.

| Unified layer | Inspiration | Existing boundary / next proof |
|---|---|---|
| Human agency and trust | 4:58, 2:256 | Constitutional authorization; never replace consent with review |
| Evidence and revision | 49:6, 17:36, 4:82 | Research snapshot delta + discernment + depth preflight |
| Proportional processing | 55:7-9, 2:286 | Existing adaptive planner and router; real budgets enforced by host |
| Plural reasoning | 42:38, 39:18, 12:108 | Existing consultation and causal diagnostics; host evaluation pending |
| Continuity and recovery | 14:24-26, 17:106 | Existing workflow and memory boundaries; preserve independent ready work |
| Measured improvement | 59:18, 11:88, 17:35 | Existing paired quality gate; independently observed CI and host evaluation |

The new `assistant_interface::research_revision_preflight` composes
`evidence_delta` with `research_with_preflight`: compare two trusted-host
snapshots within the same authorized scope, validate the historical proposal
against the old excerpts, validate the candidate against the current excerpts,
and preserve the delta alongside the current diagnostic and processing plan.
Any corpus change adds material uncertainty, including changes to surrounding
text and new uncited sources. Existing risk signals cannot be reduced.
A structurally clean candidate never clears `needs_resynthesis`; invalid old
or new citations return an error. Reordering unchanged sources is not a change.
This is advisory, not a proof of semantic reconsideration, current truth,
permission, actual processing, or completed work. No extra dependencies,
provider calls, persisted source data, UI settings, or execution authority.

Regression fixtures cover retained quotes in changed context, new sources,
stale citations, invalid old citations, unchanged snapshots with high host risk,
and insufficient processing budget. The existing Assistant Core Acceptance
workflow covers the changed Rust file. Passing CI and a hosted call-site
integration are still required; no release or live-chat claim is made.

Integration order: bind host snapshots to authenticated project scope; call
the unified interface only when earlier research is being revised; surface
changed-evidence and insufficient-budget limitations in the conversation;
evaluate actual model revisions against predeclared paired cases; verify the
deployed revision. Ordinary chat must not acquire an extra model call, settings
screen, or approval gate because of this integration.


## Phase 14 — explicit local research revision bridge

The existing local CLI `assistant_model_bridge --research-revision` now
accepts one bounded JSON object with `previous` and `current` research
requests (each contains `sources` and `proposal`). It calls the unified
core preflight from phase 13 and returns the current grounded draft,
evidence delta and processing plan together. Unknown fields and invalid
historical or current citations fail closed. Existing `--research` is
unchanged. Two drafts are not proof of two review passes; both verification
and additional-review flags remain false. No automatic storage, retrieval,
model inference, external authorization, or HTTP/UI route is added.

An explicit trusted local host must select the mode and bind both snapshots
to the same authenticated project and research scope. Never expose a raw
client-selected historical snapshot as trusted provenance. The existing
live chat deliberately does not retain research results in conversation
history; this change does not weaken that boundary. Hosted use requires
a separately reviewed session-bound snapshot strategy and a user-visible
revision indication. An integration regression exercises the actual CLI
with changed and unchanged source contexts and invalid citations or
forged review fields. CI for this revision remains required.


## Phase 15 — explicit evidence-version comparison in local live chat

In the existing source panel, enter `Revise evidence: question` or
`بازنگری شواهد: پرسش`, and supply the earlier and current text versions,
separated by a line containing only `===`. The two user-selected versions
are treated as a single comparable source slot, not authenticated historical
records. The existing loopback /api/grounded route validates the pair,
generates two separate proposals with the configured local model, and
calls the phase 14 bridge. The current draft and structural evidence delta
are displayed together in English/Persian. Both drafts are newly generated;
there is no claim of historical recall, independent semantic review, or
successful correction. Ordinary source questions still use one synthesis.
No new route, automatic transmission, persistent memory, access permission,
or external provider is introduced. Existing no-store and history exclusion
boundaries remain. A real loopback-to-Rust integration fixture tests changed
versions, malformed inputs, isolated prompts and ordinary question regression.
CI and verification in a real local model/browser session remain necessary;
public Studio deployment is outside this change.


## Phase 16 — Ihsan/Tazkiyah: bounded citation supplementation

The explicit local evidence-version comparison can optionally use the
existing operator self-review setting for at most one extra local inference
call, only when current structural evidence flags exist. It sends the
current selected excerpts, current draft and diagnostics, never the older
excerpt or chat history. The same Rust revision bridge validates the
candidate against the same source snapshots. A narrow structural gate
requires identical claim text, classification and order, preservation of
every original citation and proposed relation, no new per-claim flag and
at least one strict flag-set reduction. No aggregate score, claim removal,
or suppression of existing contradictory citations. Rejected candidates,
including potential new conflicts, are explicitly marked as needing review;
invalid candidates preserve the initial draft. This is citation
supplementation only, not a proof of semantic correctness, full self-review,
or independent verification. Both verification and additional-review flags
remain false and the UI discloses the repair state. Ordinary questions do
not gain additional inference. No new settings, dependencies, storage,
network routes or external providers. Tests cover improvement, rewriting,
invented quotations, conflicting additions, prompt scope and ordinary
question regression. CI and real-model evaluation remain required.


## Phase 17 — Shura/Basirat: bounded second perspective in local comparison

The existing comparison path optionally requests one additional proposal
when the operator has enabled self-review and user-supplied claims exist.
Both prompts use exactly the same host-selected alternatives and claims;
the second lens looks for contrary relationships and uncertainty without
inventing objections. The new local CLI --consult uses the existing
workspace validator and Rust consult function with fixed host-assigned
perspective IDs. Unknown or invalid links fail closed. The primary validated
comparison remains visible if the second proposal fails. The local chat
renders differing, inconclusive and omitted relations, redundant proposals
and unexamined pairs in Persian or English. No vote, winning option,
causal inference, independent verification or new authority is produced.
Both analyses use the configured local model; ordinary comparison with
self-review disabled remains one inference. No new settings, storage,
dependencies, external provider or network routes. Fixtures exercise dissent,
repetition, omissions, invalid secondary output and default call count.
CI and real-model evaluation remain required; public Studio is unchanged.


### Phase 17 release regression correction — Mizan

Assistant Core Acceptance run 48313573123 passed the Rust and local HTTP
acceptance steps but failed the offline Pocket build at its existing 120,000
byte size budget. The browser-only engine does not emit model comparison
results; exclude that server-only renderer from the offline build using the
existing renderer boundary, alongside the source renderers. The live browser
retains consultation, and offline deterministic weighted/scenario comparison
renderers remain outside the excluded section. Do not raise the portable size
budget or remove storage, transport, or safety checks. Re-run the complete CI
for the corrected revision before claiming release readiness.


## Phase 18 — Sirat/Mizan: shortest valid evidence path

Inspired by direction toward a clear goal (1:6) and proportionality (55:7-9)
as engineering analogies. The explicit local evidence comparison now validates
both serialized prompt budgets before any inference. Exactly identical
serialized inputs within a single request reuse one initial synthesis instead
of generating two stochastic drafts. Changed input still uses two isolated
syntheses. The Rust revision bridge validates both proposals in either case;
optional bounded citation supplementation remains unchanged. The result and
Persian/English UI disclose reuse and the initial model call count is separate
from any optional repair. No cross-request caching, stored answers, weakened
checks, extra permissions, dependencies or changes to ordinary chat. Identical
input is not semantic equivalence, independent confirmation or a quality claim.
The acceptance test checks one versus two calls, no-change diagnostics, unchanged
verification flags and oversized escaped inputs rejected before inference.
CI and live model latency measurements remain required.


## Phase 19 — Nur: proportional reasoning depth across consultation

Inspired by layered illumination (24:35) and proportion (55:7-9) as design
analogies. The existing local consultation bridge now derives task signals
from the validated Rust consultation report and uses the same depth planner
as research. A proposed directional disagreement requires Deep; omitted
or inconclusive relations add material uncertainty, and unknown stakes
preserve the Checked floor. No absence of disagreement establishes truth.
Research intent is used only for the existing evidence-comparison depth
floor, not to route execution or authorize retrieval. The available
semantic-review stage budget remains one; generating two alternative
proposals does not establish that either has been semantically reviewed.
The existing Persian/English chat discloses the required depth and unmet
minimum. No extra inference calls, settings, dependencies, storage,
authority or provider changes. The test exercises Deep versus Checked,
omissions, unavailable secondary proposals and the unchanged ordinary
comparison. This is advisory planning and transparent limitation reporting,
not implementation of a full deep review engine or public deployment.


## Phase 20 — Hikmah: one actionable review priority

Inspired by wisdom (2:269) as a design analogy, the local host now maps
validated research and comparison diagnostics to a single fixed-code
advisory next check. Explicit proposed conflicts take priority over changed
evidence and coverage gaps. Missing decision evidence, an unavailable
second perspective, and omitted or inconclusive relationships receive
specific guidance. Even structurally clean output still asks for source
credibility/entailment or assumption verification. This is not a truth
score, automatic decision, permission or new model call. The same
Persian/English renderer maps only recognized codes to text in the
server-only section excluded from Pocket. No additional storage, external
provider, dependencies or changes to ordinary chat. Tests cover priority,
fallback, and integration into grounding, revision and comparison.
The advisory layer does not perform the suggested semantic checks or
establish independent verification. CI and real-model evaluation remain
required.


## Phase 21 — Tawhid: shared grounded response boundary

Local source analysis, explicit evidence revision, and enabled public
multi-source research now share one host-side grounded response check.
The boundary requires explicit false verification/review flags and the
structural report, diagnostic and processing plan objects; revision
metadata is required only on the revision route. This is a shape and
authority guard after Rust validation, not a second semantic validator.
Public retrieval synthesis also uses the existing fixed-code next-check
priority. The bilingual UI explicitly discloses partial provider failure,
and successful retrievals remain visible when synthesis is unavailable.
No additional model calls, history, provider, permissions or dependencies
are introduced. Tests cover the common boundary, review flag spoofing,
route separation, partial retrieval and advisory integration. Public Studio
and deployment remain unchanged. The PR must pass current-head CI and
release review before main integration.


## Phase 24 — Tajalli: shared behavioral guidance in hosted Studio

The hosted Studio text gateway is distinct from the local Rust assistant.
Its existing server-controlled policy now explicitly carries the shared
principles of evidence revision, non-suppression of contrary evidence,
non-independence of proposed perspectives, and one useful next check.
The current policy fingerprint mechanism remains in place. No new model
calls, provider, tools, persistence, permission, UI mode or religious
presentation is added. Existing transport-contract tests and new policy
assertions cover the guidance being sent by the server, not actual model
compliance. This is a behavioral bridge only: the Rust structural
validation, revision and consultation algorithms are NOT wired into the
hosted completion route by this change. Hosted deployment and live-model
semantic acceptance remain separate gates. Changes are staged in a new PR
from the merged phase 21 main revision.


## Phase 25 — Burhan: host-owned verification limits

Hosted Studio's authenticated buffered, authenticated streaming completion
and public free buffered routes now attach explicit false independent-
verification and semantic-review-performed fields to the existing
server-owned configuration receipt. They describe the gateway's actual
capabilities, not whether the model claims to have reflected on its answer.
The fields are additive; existing client receipt checks remain unchanged.
A stale reviewed policy fingerprint is rejected before inference; the new
public-free test also checks that no attempt is consumed, the newly
reviewed policy is transmitted once, and provider-level verification
claims cannot populate the host receipt. Existing buffered and streaming
tests assert the limits. No extra inference, permissions, new dependencies
or storage. This is a transport provenance guard, not semantic analysis
of arbitrary prose, and does not prevent misleading claims within model
text. UI display and hosted deployment are not implemented here.


## Phase 26 — Bayan: visible limits in the existing chat heading

All Studio model drafts display a compact independent-verification
disclaimer in the existing heading (Persian/English). The route receipt
does not authenticate the content. Gateway replies with explicit
verification fields must supply both as false; older replies omitting
both remain compatible and never get a verification label. Contradictory
or incomplete explicit claims fail closed before transcript commit.
No archive schema change or model calls. The standalone and public
HTML bundles are updated from the same exact source replacements and
the public service-worker integrity digest/package identity is recalculated.
The browser fixture checks rejected claims, route preservation, both
languages and legacy compatibility. Full deterministic build verification
and actual hosted deployment remain required.


## Phase 31 — Mizan: mixed-version release compatibility

Before staged promotion, retain the exact previous-live source
669fea000732e2e33e94776b085d08c462eefaa1 and the reviewed main candidate.
The Chromium receipt witness now explicitly tests a current client with
a legacy v1 receipt lacking both new verification fields and runs against
the pinned previous-live standalone client with a synthetic upgraded
gateway. The historical client is expected to accept the additive fields;
only the new client can reject unsupported explicit verification claims.
No application behavior or public asset changes are introduced.
The proposed order is gateway first, then static client after refreshed
status and checks; old cached clients can remain in circulation.
These are bounded synthetic receipt compatibility tests, not live model
or provider rollback evidence. Do not promote until CI, exact-source
deployment control, provider rollback eligibility and owner-specific
release gates are satisfied. Existing free budget limits are unchanged;
do not provision persistent paid storage as a side effect.
