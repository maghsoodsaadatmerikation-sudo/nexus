# NEXUS Simplicity — S0 Read-only Inventory

**Snapshot date:** 2026-12-06  
**Status:** Evidence inventory only; no runtime or product behavior changed.  
**Source of truth:** Current `main` documentation and source files fetched for this review. Findings are limited to what those sources explicitly establish.

## 1. Product surfaces currently documented

| Surface | Purpose | Boundary that must remain explicit |
| --- | --- | --- |
| Public offline decision pilot | Browser-local epistemic workspace | Not a generative chatbot; no app network requests in core editing |
| NEXUS Studio / public static PWA | Chat-first workspace with projects, tools and optional model bridge | Static hosting does not itself provide a model; model sends are reviewed |
| Local Linux Studio launcher | Same-origin local gateway and Studio | Loopback-only supervised process; optional configured provider; separate from Rust core |
| Rust constitutional gateway | Authenticated request boundary and constitutional execution | Human authority remains explicit; transport authentication is not constitutional authority |
| Android / Termux distribution | Local phone-oriented package | Separate distribution and archive behavior; not automatically the same as the public hosted deployment |

**Finding:** NEXUS is not one deployable application with one runtime. It is a family of intentionally separated surfaces. Simplicity must unify the user's entry experience where safe, not collapse deployment, storage, trust or authority boundaries.

## 2. Studio interaction complexity

The Phase 42 UX record explicitly describes more than ten capabilities and 20+ actions on a long page. The mobile focus mode already addresses the main phone problem:

- Focused mobile Chat / Projects / Tools / Save navigation.
- A reversible full-layout view.
- Contextual tool chooser.
- First-project onboarding.
- Existing panels remain reachable; navigation does not mutate workspace state.

Phase 43 further reduces the mobile composer to one primary action selected between the visibly non-generative local guide and a reviewed AI model request. The model path still requires exact-context review and separate consent/send.

**Finding:** Mobile chat-first simplicity is already implemented in source. Rebuilding it would duplicate work. The remaining known asymmetry is that desktop full view deliberately retains the original multi-action layout. Do not remove it without a desktop-specific user journey and regression evidence.

## 3. Capability inventory from the Studio contract

The current Studio capability contract documents these distinct groups:

- Conversation/project library, search, branches and temporary sessions.
- Explicit encrypted browser save, import/export and editable project memory.
- File-grounded context, PDF text extraction and writing documents/version history.
- Model-assisted replies, local reflection guide, study mode and language controls.
- Public-source retrieval and provenance cards.
- Isolated local JavaScript execution and local charts/data analysis.
- Voice input/output and read-aloud.
- Reminders/calendar export.
- Music composition and orchestration labs, documented separately in the product README.
- Optional specialized data panels, each with its own consent and source boundaries.

**Finding:** This is a broad capability set, not evidence of duplicate implementations. Consolidate navigation and common interaction patterns first. Only classify implementations as duplicates after source-level comparison.

## 4. Model and execution boundaries

The local Studio contract documents optional provider configuration, explicit review before send, bounded request capacity, and separately keyed optional provider slots. It also documents an optional on-device model and a visibly non-generative local guide.

The private free-chat probe is isolated in its own manually dispatched workflow and Python module. It has a fixed sample prompt, a strict zero-cost receipt check, bounded output and timeout, and no public activation authority.

**Finding:** These are materially different execution paths with different trust and cost properties. A simplicity refactor must not silently merge them, introduce fallback, inherit credentials between slots, or make local guidance appear generative.

## 5. Confirmed opportunities vs. unproven hypotheses

### Confirmed opportunities

1. Preserve the existing mobile focused navigation and use it as the reference interaction model.
2. Keep the primary conversation action singular in focused mode.
3. Improve discoverability through contextual controls rather than exposing every advanced panel at once.
4. Clarify the distinction between local guide, on-device model, configured server model and Rust constitutional gateway.
5. Present unsaved, encrypted-saved and remote/deployed states distinctly; do not imply that one implies another.

### Not yet proven

- Duplicate backend capability implementations.
- Duplicate configuration sources for the same concern.
- Excessive frontend bundle or load cost attributable to repeated code.
- Whether desktop users benefit from the same focused navigation.
- Whether separate product surfaces can share a runtime safely.
- Whether a common capability registry would reduce complexity rather than add another abstraction.

These questions require source-level call graph, configuration and dependency inspection. No deletion or consolidation should be based on assumption.

## 6. S0 exit criteria

S0 is complete only after a source-level map identifies:

- Entry HTML/JS and generated-source relationships.
- Every model request and provider-selection path.
- Capability handlers and their existing permission/consent checks.
- Shared vs. duplicated state/configuration.
- Build and deployment pipelines for each product surface.
- Existing regression suites covering the paths proposed for change.

Until then, S1–S4 remain design targets, not implementation authorization.

## 7. Self-critique

The most tempting but incorrect shortcut would be to force every NEXUS surface into one application, one provider or one universal router. That would make the diagram look smaller while increasing coupling and obscuring consent, cost, data and authority boundaries.

The correct first reduction is user-facing: one clear front door with contextual access. Internal consolidation must follow measured duplication, not aesthetic preference.

## 8. Source-level structure inspected

A bounded source inspection confirms that the large Studio HTML is a generated distribution artifact, not the only editable source:

- `web/studio.html` is approximately 669 KB.
- `scripts/build-studio.py` composes the distribution from `web/studio-shell.html`, theme and reviewed module sources.
- `scripts/studio_module_graph.py` is explicitly the single source of truth for the ordered Studio JavaScript module list and validates providers, dependencies, markers and load order. It currently enumerates 28 module entries.
- The generated bundle must therefore not be edited or split manually. Any change must originate in the reviewed source modules and use the existing deterministic build.

The inspected `web/studio-focus-ui.js` contains a second, newer NEXUS Zen layer. Its source comment says the conversation is home on every screen; it creates a compact top bar, a conversation drawer, and an **Advanced workspace** escape hatch. This is newer than the Phase 42 documentation's statement that desktop defaults to the full layout. The current source and its tests are the authority; the older documentation should be reconciled before changing desktop navigation.

The inspected `nexus-cloud/main.py` is a transport adapter that registers separate Studio/model, vision, connections, workflow, spiral-review and cognitive-coordination/orchestration modules. It also keeps the Rust gateway as a separate non-authoritative upstream. The imports alone do not prove redundant logic. Consolidating these modules without call-graph and contract analysis would be unsafe.

**S0 result:** useful source boundaries are already present (generated Studio build graph, distinct adapter modules, explicit UI focus layer). The most immediate simplicity defect evidenced by this inspection is documentation drift between the Phase 42 description and the newer Zen source, not a proven need for a new router or a module rewrite.

## 9. Remaining S0 work

A complete code-level inventory still needs to trace all model send paths, provider selection and credential flow; inspect the route registration and capability handlers; map duplicated configuration and state; and match each proposed simplification to its existing tests. No runtime refactor is justified until that map is complete.

## 10. Self-critique update

The generated 669 KB artifact looks like a monolith when viewed alone, but treating it as the source would produce a false diagnosis. The existing module manifest already addresses that complexity. The Zen layer also means that a proposed "make desktop chat-first" change could duplicate an implementation already present. The next change should correct evidence and documentation drift before touching the interaction model.
