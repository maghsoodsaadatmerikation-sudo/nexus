# NEXUS Simplicity Architecture

**Status:** Proposed architecture contract; review required before implementation.
**Scope:** Product experience, internal architecture, execution paths, operations and verification.
**Non-goal:** Removing useful capabilities, weakening security, changing constitutional authority, or enabling an unapproved provider.

## 1. Governing rule

> Maximum capability, minimum complexity.

NEXUS must absorb complexity internally instead of transferring it to the user. Simplicity is measured by fewer decisions, fewer duplicated paths, fewer hidden states and lower operational burden—not by reducing capability or hiding consequential behavior.

The constitutional invariant remains:

`A_out <= A_in`

Human judgment remains explicit. Machine analysis, source retrieval and tool execution do not acquire human authority through simplification.

## 2. One front door, many capabilities

The default experience is one chat-first entry point:

- One primary message composer.
- One coherent conversation history.
- One clear response surface.
- Capabilities appear contextually when relevant.
- Advanced controls remain discoverable but are not mandatory for ordinary use.

Projects, files, research, writing, code, audio and other tools remain capabilities behind this front door. They must not become competing home screens or force users to understand internal subsystem boundaries.

Progressive disclosure is mandatory: show the next useful control, not the entire control plane.

## 3. Internal capability contract

Every user-invocable capability should eventually conform to one small internal contract:

- `id`: stable capability identifier.
- `intent`: the task it can perform.
- `inputs`: required and optional inputs.
- `permissions`: data and authority required.
- `cost_class`: local, free external, paid external, or unknown.
- `network_effect`: none, read, or write.
- `consent`: whether explicit per-action approval is required.
- `executor`: the implementation that performs the task.
- `result`: a predictable result or typed failure.

The registry describes capabilities; it does not grant authority. Unknown cost, permissions or network effects fail closed.

Do not create a second plugin framework if an existing adapter can implement this contract. Migrate incrementally and preserve current public interfaces until compatibility is demonstrated.

## 4. A single explainable execution path

For each request:

1. Understand the user's stated intent.
2. Identify the minimum capability set.
3. Check permissions, data scope, cost and network effects.
4. Ask only for consent that is actually required.
5. Execute through the existing authorized adapter.
6. Return the result with provenance and a concise explanation.
7. Record only the audit information required by the existing contract.

Routing must be deterministic where possible. If multiple executors are equivalent, prefer the least privileged, lowest-cost, most local option that satisfies the request. Do not silently substitute a paid model, a different provider or a broader data scope.

A failed executor must produce a clear failure. Retries, fallback providers and alternate credentials are not implicit.

## 5. Complexity budgets

The following are acceptance targets for the default user journey:

| Measure | Target |
|---|---:|
| Primary actions to start a normal conversation | 1 |
| Mandatory setup choices for local/basic use | 0 |
| Simultaneously competing primary navigation systems | 1 |
| Hidden network or paid-provider fallback | 0 |
| Automatic submission of private files or drafts | 0 |
| Automatic human judgment or policy mutation | 0 |
| Duplicate implementations of the same capability | 0, after verified migration |
| Unexplained failure states | 0 |

A capability that cannot meet these budgets must justify its exception in its own contract.

## 6. Configuration and operational simplicity

- Keep one authoritative configuration source per concern.
- Separate safe defaults from secrets and deployment-specific values.
- Validate configuration once at startup and report actionable errors.
- Prefer existing locked dependencies and existing CI workflows.
- Keep local operation possible without a paid provider.
- Avoid adding a new service, database, queue, key or hosting dependency unless a measured requirement proves it necessary.
- Keep health, readiness and deployment identity distinct; do not make a green health check imply release evidence.
- Make diagnostics read-only by default and disclose any operation that can wake a service or incur cost.

## 7. Non-negotiable boundaries

This architecture does not authorize:

- Enabling public generative chat.
- BYOK or connecting additional provider keys.
- Paid fallback, automatic retries or provider substitution.
- Sending private workspace content, files or drafts without explicit user action.
- Expanding execution authority, policy authority or data access.
- Modifying production data or promoting an unverified deployment.
- Treating a synthetic test, source change or provider LIVE status as proof of production behavior.

The currently authorized free-chat probe remains exactly one private test request, with no BYOK, public chat, retries or paid fallback. This document does not expand that authorization.

## 8. Incremental implementation sequence

**S0 — Inventory (read-only):** map entry points, navigation, capability implementations, adapters, configuration sources, network calls and duplicate paths. Record evidence before proposing deletion.

**S1 — Experience consolidation:** define the single chat-first journey and progressive disclosure. Preserve all existing capabilities and provide a reversible path.

**S2 — Capability contracts:** introduce a thin registry or adapter interface only where the inventory proves it removes duplication. Do not build a parallel framework.

**S3 — Execution policy:** centralize permission, cost, consent and fallback checks. Fail closed on unknown values.

**S4 — Configuration and diagnostics:** consolidate duplicated configuration, error reporting and read-only diagnostics without adding infrastructure.

**S5 — Verification and migration:** add focused tests for each changed boundary, run existing regression suites, compare before/after behavior, and document any capability that remains intentionally separate.

Each stage is a separate reviewable change. No stage is automatically merged, sealed, deployed or promoted by this document.

## 9. Required evidence before claiming success

A stage may be marked complete only when its PR contains:

- A before/after inventory of the affected paths.
- Tests proving the user-visible journey and preserved capability behavior.
- Negative tests for permission, consent, cost and network boundaries.
- Evidence that `A_out <= A_in` remains intact.
- A duplication analysis showing what was actually removed or reused.
- An explicit statement of what was not tested.

A smaller diff is not automatically a simpler system. A change that merely moves complexity, hides controls, weakens observability or combines unrelated modules fails this standard.

## 10. Self-critique checklist

Before accepting a simplicity change, ask:

1. Did this remove a real decision or merely move it elsewhere?
2. Did it reduce duplicated logic without creating a universal abstraction?
3. Can the user still understand what will be sent, changed or charged?
4. Is the least-privileged path still the default?
5. Can a failure be diagnosed without exposing secrets or waking production?
6. Can the change be reverted without data loss?
7. Did we preserve all existing authority and consent boundaries?

If any answer is unknown, the stage remains incomplete.
