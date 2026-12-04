# GIZA Cognitive Compression V1

Deduplicates byte-for-byte identical free-form project memory strings in the
existing opt-in context builder. Structured notes retain their existing
conflict, invalid-note and duplicate checks. Exact duplicates share one
context entry at the position of the first occurrence; different case,
spacing, punctuation or Unicode spelling remains distinct. No stored note,
conversation turn, source passage, branch, project or archived data is
deleted or modified. Privacy opt-in, isolated-thread handling, context
limits, and the existing reviewed memory metadata remain in force.

The existing memory_review duplicate_count now includes free-form duplicates.
A synthetic fixture of thirty identical approximately 470-character notes
reduces the included notes from thirty to one, without changing stored
notes. This is a deterministic context reduction, not measured provider
token consumption, cost savings or preserved semantic accuracy. Repetition
might convey emphasis; this rule applies only to identical reviewed memory
notes, not conversation turns, where repeated instructions can matter.

No external service, inference call, new interface option or storage change.
No automatic summarization, semantic equivalence detection or learned
memory is introduced. Existing earlier-user-intent excerpts, history
truncation and explicit constraints are not modified.

Core checks cover exact duplicate removal, distinct spellings/case/spacing,
conflicting structured notes, original state preservation, memory off and
isolated modes, and repeated-note context size. Rebuilt web HTML and offline
shell integrity metadata from the verified previous source. Stacked on
#641 because the same core source and generated assets are modified.
Fresh combined CI and separately authorized deployment are required.
