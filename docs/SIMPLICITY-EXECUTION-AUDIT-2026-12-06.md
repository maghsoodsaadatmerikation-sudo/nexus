# NEXUS Simplicity — S0.2 Execution Path Audit

**Snapshot:** 2026-12-06  
**Scope:** Read-only source trace from Studio composer through the model bridge.  
**Status:** Audit findings only; no runtime behavior, provider configuration, credentials, CI or deployment changed.

## 1. User entry and frontend dispatch

The default Studio composer is assembled by `web/studio-composer-ui.js`. It presents one visible primary action in focused mode, but that action intentionally dispatches several different intent classes:

1. Memory commands are staged as drafts for review in the project profile; they are not executed or saved automatically.
2. `/plan` enters the reviewed workflow path.
3. `/temporary` starts an isolated temporary conversation.
4. Recognized tool requests open a contextual capability chooser or a tool-specific review surface.
5. Model mode prepares a request, then either:
   - opens the exact-context review and requires a separate send action;
   - uses the explicit direct-chat grant if the user previously enabled it;
   - or, for the on-device model, invokes the existing device action.
6. Local-guide mode invokes the existing non-generative `guide` handler and does not call a model provider.

This is not one universal executor. It is an intent dispatcher with distinct authority and data boundaries. Do not flatten these branches into a generic tool runner.

## 2. Frontend request preparation and submission

The main Studio application in `web/studio-app.js` owns the conversation model, request construction, review state and network submission.

- `preparePublicChat` creates a text-only public-free request, disallows optional context features, checks message and byte bounds, and records the reviewed configuration identity.
- The private/gateway `prepare` path builds bounded conversation context, applies selected project context only when opted in, validates the selected model slot and stages an exact request preview.
- The review surface records the exact context and destination. The separate send handler is the boundary that performs the provider request.
- A separate explicit direct-chat grant changes the review interaction only for the authorized chat scope; it is not inferred from ordinary conversation text.
- On-device execution is a separate local path and must not be presented as a server-provider request.
- The local reflection guide remains a distinct non-generative path.

**Simplicity implication:** the UI has a single front door, but the code correctly retains several execution paths because their trust, cost, data and consent properties differ. The right next reduction is shared validation and typed route outcomes only where existing code proves duplication—not a universal execution engine.

## 3. Backend route map

The FastAPI adapter registers model routes through `nexus-cloud/studio_model.py`:

| Route | Purpose | Shared implementation |
| --- | --- | --- |
| `GET /studio-api/status` | Private model catalog/status | Dedicated status handler |
| `GET /studio-api/public/status` | Isolated public-free status | Dedicated status handler |
| `POST /studio-api/public/respond` | Buffered public-free response | `handle_response(public_free=True, stream=False)` |
| `POST /studio-api/respond` | Buffered configured private model | `handle_response(public_free=False, stream=False)` |
| `POST /studio-api/respond-stream` | Configured private streaming response | `handle_response(public_free=False, stream=True)` |

The three response endpoints already converge on one `handle_response` implementation. It selects a route-specific configuration and budget, then shares bounded body reading, strict schema validation, request-capacity control, configuration identity checks, explicit consent validation, provider payload construction, cooldown, budget reservation, upstream transport limits, response parsing and operational outcome recording.

**Finding:** do not create another model router or merge route definitions just to reduce line count. The central backend response handler is already the shared execution core. The public route deliberately has a separate configuration and budget boundary.

## 4. Confirmed safeguards in the shared backend

The inspected source establishes these constraints:

- Strict request schema rejects unknown fields; consent must be the literal boolean `true`.
- Model slot is restricted to primary, secondary or tertiary.
- Configuration identity is revalidated at send time; stale review is rejected.
- Public-free requests are restricted to primary slot, standard mode, bounded output/messages and alternating user/assistant roles.
- Private requests require a matching Studio bearer token.
- Capacity is acquired before body processing; request size and timeout are bounded.
- Provider credentials and endpoint are read from a validated server-side settings snapshot.
- Alternate slots do not inherit primary URL, key, workspace or streaming settings.
- Cooldown and local budget are checked before upstream transmission.
- A provider capacity failure is returned; the prompt is not replayed and another model is not silently selected.
- Upstream redirects are disabled; response size and format are bounded.
- The result is text-only and explicitly reports `authority: none`.

These are architectural invariants, not redundant complexity to remove.

## 5. Confirmed complexity and risk points

### A. Similar but non-identical frontend request builders

Public-free and private/gateway requests have separate preparation functions. Their overlap is real at the conceptual level (conversation selection, bounds, review state), but their policies differ materially: public-free is text-only and more constrained; private/gateway supports selected context, modes, streaming and model slots.

**Decision:** retain separate policy builders for now. Consider extracting only a small pure helper for shared message/byte-bound calculations after a line-by-line diff and existing test map prove exact duplication.

### B. Multiple frontend route outcomes

The composer routes guide, device, public-free, private gateway, direct chat, workflows and connected tools. This branching is user-intent and authority dependent, not automatically a defect.

**Decision:** do not centralize in a generic `execute()` function. If a change is justified later, introduce a small typed route decision result that reports the chosen path and why, without changing who can execute it.

### C. Documentation drift

Phase 42 and Phase 43 describe the earlier mobile focus/composer design; the newer Zen layer changes the current entry presentation. Existing documentation should be treated as historical phase records, not as the sole source of current runtime behavior.

**Decision:** keep phase history intact. Add a current architecture map that points to the current source modules and routes.

### D. Provider slots are a choice surface, not fallback

The optional secondary and tertiary slots are independently configured and explicitly selected. They must never become automatic failover or key inheritance.

**Decision:** preserve manual selection and independent credentials.

## 6. S0.2 decision

No safe runtime deletion or refactor is justified by this trace alone.

The strongest verified simplification already exists: three backend response routes share one guarded handler, and the Studio front door delegates to existing reviewed actions rather than duplicating their execution logic.

The next engineering action should be **test-to-path traceability**: map each route and each consent/cost boundary to its existing tests. Only then can we identify a missing test or a truly duplicated helper worth consolidating.

## 7. Required test-to-path matrix

| Boundary | Evidence required before changing it |
| --- | --- |
| Local guide never contacts a provider | Browser test asserting no model POST |
| Public-free route remains isolated | Route tests for dedicated key/configuration, text-only constraints and exact zero-price receipt |
| Private model send requires exact consent | Tests for missing/false consent and exact-context review |
| Configuration cannot change after review | Stale configuration ID returns conflict |
| Manual model-slot selection only | Slot tests prove independent credentials and no automatic fallback |
| Capacity and budget | Concurrent request, exhausted budget and interruption tests |
| Streaming | Disabled-stream rejection, bounded NDJSON and incomplete-stream tests |
| Provider errors | No replay, no silent route substitution, safe error mapping |
| Human authority | Model result remains non-authoritative and cannot invoke tools by itself |

## 8. Self-critique

A one-button interface can conceal a complicated dispatcher. That is acceptable only if the selected path is truthful, understandable and reviewable. The temptation to replace multiple paths with one generic executor would make the source look simpler while weakening the very boundaries that make NEXUS safe.

A second temptation is to refactor the public and private builders because they appear similar. Their data and cost policies differ; extracting them before proving identical logic risks policy leakage. The correct next step is test mapping, not code deletion.
