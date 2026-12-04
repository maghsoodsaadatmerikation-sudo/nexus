# NEXUS Cognitive Coherence v1

The existing browser context builder now retains a bounded selection of omitted
user turns from the active conversation when the normal context window is
trimmed. It prioritizes the initial and most recent omitted user turns, the
latest omitted explicit goal and constraint headings (selected English and
Persian headings), then lexical matches to the current request. At most five
distinct excerpts are included. Duplicate normalized text is suppressed.

Each excerpt has a turn number and a selection reason. Long turns use separate
verbatim head and tail fragments (360 and 240 Unicode code points), with an
explicit partial flag. This prevents a fabricated sentence at the join and
retains some end-of-message constraints. The context labels these historical
declarations as incomplete and untrusted, not verified facts or a summary.
Newer explicit requests override conflicting earlier ones; a past report is
not proof that work was performed.

No model call, persistent memory, new permission or cross-project recall is
added. The existing active-conversation, temporary, isolated, history-disabled
and on-device restrictions on omitted-intent retrieval remain. Ordinary
context and optional context size limits remain in force. An excerpt can still
be excluded by the existing packing budget. The heuristic is not semantic
understanding, comprehensive constraint tracking, or verified project state.

The generated standalone and public Studio bundles and offline service-worker
integrity values are updated alongside the source.

Verification: node scripts/test-studio-core.mjs; python scripts/build-studio.py
--check; python scripts/build-studio-static.py --check. Fresh CI is required
before merging. Real long-conversation model quality and production deployment
remain unverified.
