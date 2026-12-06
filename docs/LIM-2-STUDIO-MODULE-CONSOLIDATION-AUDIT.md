# LIM-2 Studio module consolidation audit

Date: 2026-12-06
Scope: source-level, read-only review of the existing Studio module graph.

## Evidence inspected

- `scripts/studio_module_graph.py`
- `scripts/test-studio-module-graph.py`
- `docs/STUDIO-MODULE-BOUNDARIES-2026-11-19.md`
- The PR verification workflow that runs the module graph suite and Studio build checks.

## Findings

1. The repository already has a single declared source of truth for Studio module order, source paths, global providers, eager dependencies, and deferred dependencies: `scripts/studio_module_graph.py`.
2. The current manifest declares 29 modules. Module source paths and global providers are checked for duplicates.
3. Eager dependencies must be provided earlier in the reviewed load order. Deferred dependencies must refer to an explicitly approved provider or the separately loaded `NexusDevice` bridge.
4. The validator rejects missing, duplicate, reordered, unreviewed, symlinked, aliased, escaped, or missing module sources, and rejects undeclared `Nexus*` coupling.
5. Existing tests include negative cases for graph ordering, duplicate slots, unknown dependencies, undeclared providers, path traversal, symlinks, and hard-link aliases.
6. The validator is explicitly lexical and conservative. It is not a full JavaScript AST or runtime dependency analysis.

## Decision

**No module merge or deletion is justified by the evidence reviewed.** The current graph already implements the main Less-is-More objective of a single ownership manifest and explicit dependency boundaries. Merging files merely to reduce the module count would increase coupling and weaken independent feature failure boundaries.

Do not create a second manifest, generic loader, dynamic import mechanism, or new service to represent this graph.

## Smallest useful next improvements

- Keep the existing manifest as the only source of truth.
- Extend validation only for a demonstrated gap; avoid duplicate graph tooling.
- Keep optional capabilities deferred and isolated.
- Require browser/runtime acceptance tests for behavior that the lexical scanner cannot prove.
- Measure actual bundle size, load time, and feature failure isolation before proposing any module consolidation.

## Acceptance

LIM-2 is accepted at the ownership/dependency-manifest level. Broader runtime performance and duplicate-behavior claims remain **unverified** and require separate evidence. No production service, deployment, secret, authority, user data, or recovery volume was modified.

## LIM-1 follow-up (2026-12-06)

The strict read-only source-digest forensics step completed successfully in PR verification after the script was changed to exit non-zero when the observed digest matches neither audited Git ref. This proves the observed digest matches one of the two audited references; the exact matching reference remains pending retrieval of the job output. No production mutation was performed.

The broader PR verification job is still running. This step-level success is not a full-suite pass and is not a deployment authorization.
