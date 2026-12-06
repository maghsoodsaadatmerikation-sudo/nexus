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
