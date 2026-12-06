# NEXUS Less-is-More Architecture Protocol

Status: **ACTIVE DESIGN BASELINE / IMPLEMENTATION IN PHASED GATES**

Protocol ID: `NEXUS-LIM-01`

Core rule: **Maximum capability. Minimum friction.**

Less is More means removing unnecessary complexity from the user experience and implementation while preserving capability, security, recoverability, observability, and truthful status. It does not mean deleting safeguards, hiding meaningful controls, weakening evidence requirements, or replacing verified components with untested abstractions.

## 1. Non-negotiable invariants

1. Preserve the constitutional authority invariant: `A_out <= A_in`.
2. A model, tool result, retrieved document, test, attestation, or runtime identity observation cannot grant authority.
3. Keep the public chat disabled unless its explicit release gates are satisfied. Preserve `NEXUS_PUBLIC_FREE_CHAT=0` until that gate is independently passed.
4. Keep local guidance available when the free online route is unavailable; preserve user drafts during rechecks and failures.
5. Never expose secrets in logs, artifacts, diagnostics, or generated reports.
6. Never delete or consolidate production services, workflows, modules, branches, data, or recovery controls solely to reduce counts.
7. Do not mark deployment, backup, restore, live-model operation, or runtime conformance as verified without direct evidence.

## 2. User-facing architecture

The default experience remains one central conversation surface. NEXUS should infer the task and select the smallest sufficient capability path. Advanced controls appear only when they materially help the user understand, authorize, or inspect an operation.

- One primary conversation entry point.
- Natural-language task routing; no mandatory tool selection.
- Progressive disclosure for advanced controls.
- Concise answers by default; deeper evidence and reasoning when the task requires them.
- Preserve user work across retries, quota failures, and interrupted operations.
- Never hide consequential actions, permission requests, uncertainty, or failure states.

## 3. Internal architecture

Use shared infrastructure where it removes real duplication, but retain explicit module ownership and security boundaries.

Conceptual flow:

`Understand -> Plan -> Authorize -> Execute -> Verify -> Report`

- **Understand:** normalize intent, language, context, and constraints.
- **Plan:** choose the smallest sufficient route and identify dependencies.
- **Authorize:** enforce user-granted capability and policy independently of model output.
- **Execute:** call only the selected, permitted adapter or tool.
- **Verify:** validate outputs, side effects, provenance, and completion state.
- **Report:** distinguish completed, partial, blocked, failed, and unverified outcomes.

This is a conceptual flow, not a requirement to create six new services or duplicate existing modules. Prefer existing implementations and stable interfaces. Each capability must have one clear owner; cross-module dependencies must be explicit and testable.

## 4. Operational economy

Before adding a service, dependency, workflow, abstraction, or user-facing control, record:

- the concrete problem it solves;
- why an existing component cannot solve it;
- the measurable benefit;
- its operational, security, and recovery cost;
- its owner and removal/rollback path.

Reject additions that have no measurable benefit or duplicate an existing responsibility. Consolidation is permitted only after dependency, usage, data, rollback, and ownership checks.

## 5. Phased implementation gates

### LIM-0 — Baseline and safety
- Record the exact main commit and deployment identity.
- Inventory workflows, modules, services, dependencies, and user-facing entry points.
- Identify duplicate responsibilities without deleting anything.
- Confirm recovery limitations and retain the existing recovery safeguards.
- Keep production mutation out of read-only audits.

### LIM-1 — Runtime identity reconciliation
- Investigate the existing v1.9 runtime drift failure before any architecture cleanup.
- Compare the expected source-tree digest with the observed digest and trace the deployed artifact to its source.
- Do not change the expected digest merely to make the watcher green.
- Do not deploy, roll back, or promote as part of a read-only observation.
- Require explicit operator approval and a separately verified release path for any production correction.

### LIM-2 — Routing and module consolidation
- Map each user task to its current route, modules, adapters, and external dependencies.
- Reuse the existing Studio module graph as the source of truth; do not introduce a competing manifest.
- Identify repeated logic and consolidate only when tests prove behavior and ownership remain clear.
- Keep optional capabilities isolated so their failure does not disable core chat.

### LIM-3 — Least-authority execution
- Make permission checks independent of model-generated plans.
- Scope each adapter to the minimum required capability.
- Keep read-only, write, deployment, and destructive operations distinct.
- Require explicit user authorization for consequential external side effects.
- Preserve auditability and revocation behavior.

### LIM-4 — Progressive disclosure and response economy
- Keep the central chat as the default.
- Reveal controls only when useful or required for authorization.
- Keep the concise response as default while retaining evidence and detailed modes.
- Preserve accessibility, multilingual behavior, and mobile usability.

### LIM-5 — Verification and controlled rollout
- Run targeted tests, full required checks, independent rebuild, and relevant browser/device tests.
- Verify the live deployment separately from source-level CI.
- Preserve a rollback route and recovery quarantine behavior.
- Roll out only through the existing explicit release gates.
- Report precisely what was tested and what remains unverified.

## 6. Acceptance criteria

A change is accepted only when all applicable criteria hold:

- no loss of existing user-visible capability;
- no expansion of authority;
- no new secret exposure;
- no regression in draft preservation, offline/local guidance, or multilingual behavior;
- no hidden destructive or external side effect;
- module ownership and dependencies remain explicit;
- tests cover both success and failure paths;
- operational complexity is reduced or a measurable capability is added;
- rollback and recovery behavior remain intact.

## 7. Current observed baseline (2026-12-06)

- Repository: `maghsoodsaadatmerikation-sudo/nexus`.
- Main baseline inspected: `669fea000732e2e33e94776b085d08c462eefaa1`.
- Existing Studio module ownership manifest: `scripts/studio_module_graph.py`; it already declares module order, providers, eager dependencies, and deferred dependencies. This protocol must extend that source of truth, not create another one.
- Existing runtime drift watcher: `.github/workflows/v1.9-runtime-drift.yml`.
- Latest inspected drift observation: workflow run `47682066487` returned HTTP 200 and the expected schema/authority marker, but observed digest `2c50a584954da25fb82c03db40eaaf7d93f6e5f2e7ff136eede1ac9445f13883` did not match configured expected digest `d66021fc1e8c276df2c673d26b05f2de58ef4c81589261cb41aefa1ad047f1c7`. This is a real unresolved conformance discrepancy, not a cosmetic CI failure.
- The same observation passed the public Stage D authentication-boundary check.
- Full-data recovery documentation states that the recovery mechanism is development/unsealed and requires an independently held recovery archive and explicit restore procedure. Do not describe backup/recovery as production-verified.
- Public free chat remains disabled pending its explicit gates.

## 8. First implementation decision

The first engineering task after this baseline is **runtime identity reconciliation (LIM-1)**. Do not start by deleting modules or workflows. The observed digest mismatch must be explained first; otherwise a cleanup could obscure a deployment/source discrepancy.

No production deployment, rollback, release tag, secret change, authority change, data deletion, or service deletion is authorized by this protocol document.

- Read-only Railway inspection of the existing **NEXUS Stage D** project (2026-12-06): the live `nexus-stage-d` service reports source commit `9abbc067aad3ebbb0956432cf6682d2ea70e2824`, while GitHub main is `669fea000732e2e33e94776b085d08c462eefaa1`; GitHub compare reports main is 578 commits ahead of that deployed source. The active deployment is `SLEEPING`, and the live health check is still `/`. A staged, uncommitted patch changes the health check to `/readyz` and repeats `sleepApplication=true`; it has not been applied.
- The same Railway project currently lists five services: `nexus-stage-d` and `nexus-stage-d-restore` are sleeping and have volumes; `stage-d-operator` is online; `nexus-stage-d-operator` and `stage-d-runner` are offline. A separate project named `nexus-stage-d` has no services. These are inventory facts only; they do not prove any service or volume is safe to delete.
- The Stage D service uses Railway's `RAILPACK` builder, whereas the repository's `render.yaml` describes a separate Render Docker deployment. Do not conflate these deployment targets or assume the Dockerfile is the currently deployed Railway build recipe.


## 9. Simplicity architecture contract — NEXUS-SIMPLE-01

This section makes the simplicity principle an enforceable engineering contract. The target is not the smallest codebase or the fewest screens. The target is the least total complexity required to deliver the user's intended outcome safely.

### 9.1 Twelve design laws

1. **One core:** keep one authoritative conversation and orchestration path; do not create parallel chat runtimes for the same responsibility.
2. **Hidden complexity:** keep implementation detail behind stable interfaces; expose a detail only when it changes the user's decision, consent, or ability to recover.
3. **One entry, many capabilities:** accept natural-language intent at the central conversation surface; route internally to existing capability owners.
4. **Shortest valid path:** choose the least expensive valid execution path; do not add a model call, tool call, retry, or network hop without a demonstrated need.
5. **Proportional depth:** scale reasoning, output length, and verification to task risk and complexity; simple requests should not incur heavyweight workflows.
6. **Authority clarity:** understanding, planning, and suggesting are not authorization; preserve `A_out <= A_in` and explicit consent for consequential effects.
7. **Safe defaults:** choose conservative defaults that preserve user work and privacy; reveal advanced controls progressively rather than removing them.
8. **Single ownership:** each capability, state transition, and generated artifact has one canonical owner and a documented contract.
9. **Continuity:** reuse relevant user-approved context and preserve drafts across retries, quota failures, and interrupted operations without silently broadening retention.
10. **Graceful failure:** failures must be bounded, recoverable, and truthfully reported; never disguise a blocked or partial result as success.
11. **Inspectable state:** distinguish proposed, authorized, running, completed, partial, failed, and unverified states in the UI and audit trail.
12. **Evolution without bloat:** add, merge, or remove components only when measured evidence justifies the change and rollback/dependency checks pass.

### 9.2 Required decision record for every proposed addition

Before adding a new service, package, model call, route, workflow, screen, persistent store, or abstraction, record:

- user or operational problem and a reproducible example;
- existing component examined and why it is insufficient;
- smallest alternative considered, including doing nothing;
- expected benefit and how it will be measured;
- added latency, cost, resource, privacy, and failure surface;
- owner, interface, tests, observability, and rollback/removal path.

If the problem, owner, or measurable acceptance test is missing, the addition is not ready to implement.

### 9.3 Runtime and UX budgets

These are initial product guardrails, not claims about current measured performance:

- **Entry points:** one default chat entry point; advanced workflows may have deep links but must return to the same conversation context.
- **Model calls:** at most one model call for ordinary single-turn requests unless the user asks for multi-step research/creation or a risk policy requires additional verification. Any exception must be explicit in the plan and observable.
- **Tool calls:** no tool call when a direct answer is sufficient; parallel calls only for independent work with a measurable latency benefit.
- **User decisions:** ask only for missing information or consent that materially changes correctness, safety, cost, or external effects.
- **Default response:** concise and complete; expose deeper evidence on demand or when uncertainty/risk requires it.
- **Failure recovery:** preserve user input and drafts; do not auto-switch provider, spend credits, or repeat consequential actions after ambiguous failure.

Measure these budgets before tightening numerical thresholds. Do not invent baseline metrics.

### 9.4 Architecture enforcement and reuse

- Reuse `cognitive_resonance.py` for bounded request understanding; do not add a second classifier or a classifier model call.
- Reuse `model_route_advice.py` for advisory compatibility; it must not silently switch providers or grant authority.
- Reuse the existing Studio module graph in `scripts/studio_module_graph.py` as the sole module ownership manifest.
- Reuse `scripts/studio-maintenance.py` as the canonical generated-artifact audit/repair mechanism. Its repair mode must build in two independent clean worktrees, require byte-identical patches, restrict changes to the allowlisted generated paths, and apply only after the source checkout is confirmed clean.
- Keep the canonical source -> generated output relationship explicit. A source change is incomplete until every dependent generated artifact is rebuilt and checked.
- Do not add a second manifest, scheduler, route registry, or generated-file repair script for an existing responsibility.

### 9.5 Incremental implementation gates

**SIMPLE-0 — Baseline (read-only):**
- Capture current PR head and required CI state.
- Inventory entry points, model/tool call paths, duplicated responsibilities, generated artifacts, and existing module ownership.
- Record only measured counts and observed failures; do not infer performance from source code alone.

**SIMPLE-1 — Build integrity (current prerequisite):**
- Use the existing maintenance contract to inspect generated Studio outputs from a clean commit.
- Require two independent builds to produce byte-identical patches before repair.
- Keep repairs restricted to the existing generated-path allowlist.
- Run static package checks, browser acceptance, and the relevant PR verification after repair.
- Do not proceed to runtime/UX simplification while generated outputs are stale.

**SIMPLE-2 — Request-path economy:**
- Trace representative simple, complex, multilingual, and tool-required requests end to end.
- Count model calls, tool calls, retries, user decisions, and network hops.
- Remove only proven redundant work; preserve one-call behavior where already present.

**SIMPLE-3 — Progressive disclosure:**
- Audit the default chat for unnecessary controls, duplicate status, and repeated questions.
- Keep permission, cost, uncertainty, and destructive-action disclosures visible.
- Validate mobile, keyboard, screen-reader, and Persian/English behavior.

**SIMPLE-4 — Capability ownership:**
- Compare module graph ownership with runtime call sites and tests.
- Consolidate only exact duplicate responsibilities with equivalent behavior and rollback evidence.
- Do not delete dormant or production-linked components based on names or apparent similarity alone.

**SIMPLE-5 — Quality and recovery:**
- Validate empty, malformed, truncated, unsupported, and contradictory outputs.
- Reuse the existing response path; do not introduce a second model call merely to grade every answer.
- Add deterministic local checks where possible and report unverifiable model-quality claims as unverified.

**SIMPLE-6 — Controlled release:**
- Run the full required CI suite and independent generated-artifact rebuild.
- Keep deployment, public-chat enablement, secrets, authority, and production data outside this change unless separately approved.
- Report measured improvements and remaining gaps; no merge or deployment is implied.

### 9.6 Acceptance scorecard

A simplicity change is accepted only if evidence shows:

- no loss of existing user capability or accessibility;
- no expansion of authority or hidden external side effects;
- no new paid dependency or unapproved increase in model/tool calls;
- no increase in repeated user questions for already-known context;
- fewer redundant steps, calls, controls, or duplicated ownership — or a clearly measured capability benefit;
- generated artifacts reproducible from canonical sources;
- success and failure paths tested;
- rollback and user-work preservation intact.

A lower file count, shorter code, fewer modules, or a green single test is not by itself proof of simplicity.

### 9.7 Current execution position

The active implementation branch already contains a source change to `web/studio.html`. The static package is generated separately by `scripts/build-studio-static.py`; the public bundle includes `public/studio/index.html` and `public/studio/service-worker.js`. The canonical repair path is `scripts/studio-maintenance.py --repair --reproducible`, which is designed to rebuild the allowlisted outputs twice in clean worktrees and apply only a byte-identical patch.

The next implementation action is to run that canonical repair in a clean checkout of the exact PR head, then run static/browser/PR acceptance. Do not hand-edit generated files, copy snippets between bundles, or claim the package is repaired until those checks report success.
