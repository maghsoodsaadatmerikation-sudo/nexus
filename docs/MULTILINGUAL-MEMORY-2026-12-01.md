# Multilingual memory matching

Improve the pure memory review helpers for Persian/Arabic orthographic variants. Match lexical terms across zero-width joiners; compare explicit fact/preference keys across Arabic/Persian yeh and kaf, optional marks and joiners. Preserve the original stored notes, values, English case sensitivity and human approval boundary. Distinct conflicting notes remain ambiguous rather than being auto-merged. Isolated sessions remain excluded. This is normalized lexical retrieval, not embedding generation, general semantic memory or automatic learning. The public composer does not yet wire all these review modules into its recall path.

Offline tests: `node scripts/test-studio-memory-review.mjs` and `node scripts/test-studio-memory-edits.mjs`. No network, model calls, storage changes or additional infrastructure.
