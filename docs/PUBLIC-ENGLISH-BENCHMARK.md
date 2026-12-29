# Isolated English pilot evaluation

## Evidence and limits

On the deployed English-first configuration at main `81b84a44d0816d0c15ce0101e51ecb6e9966be67`,
the original three narrow probes produced 2/3 passes. The arithmetic-only diagnostic
([run 50752008340](https://github.com/maghsoodsaadatmerikation-sudo/nexus/actions/runs/50752008340))
returned HTTP 200 in 0.74 s, accepted the receipt, produced one integer with clean script,
but did not produce the expected value. This distinguishes a reasoning/value failure
from a formatting failure. It does not measure general mathematical competence.

The standalone benchmark includes the existing three core probes and three additional
reasoning/grounding probes. Automated checks are deliberately narrow, not proof of
native-level writing, truth, safety, or independent semantic quality.
The philosophical cue check in particular can accept contradictory answers.
The canned fixture and mock tests exercise the evaluator, not a live model.

## Reproduce locally without credentials

From `nexus-cloud` with its existing dependencies installed:

```sh
python public_english_benchmark.py --self-test
python -m unittest discover -s tests -p test_public_english_benchmark.py -v
```

## Explicitly authorized isolated live comparison

Never modify the public service model, its budget, or its deployed environment
to run this test. Never paste, export to logs, or commit a provider credential.
Use an authorized isolated environment with an already securely provisioned
dedicated key. It is not assumed to be available in CI or on the public host.

Only after explicit permission for the finite calls, from that isolated process:

```sh
NEXUS_PUBLIC_FREE_CHAT=0 NEXUS_ENGLISH_BENCHMARK_CONSENT=YES \
  python public_english_benchmark.py --live \
  --model nvidia/nemotron-3.5-lightning:free --suite core
```

Compare the exact same suite and token cap with one approved candidate:
`nvidia/nemotron-3.5-super-vl:free` (requested reasoning effort none) or
`z-ai/glm-5.3:free` (requested reasoning effort low).
The alternate suite is `reasoning`. Each execution allows at most three
synthetic calls, no retries. Model availability and supported reasoning settings
must be established live; model names are not quality recommendations.
Different native reasoning modes may affect output lengths and comparisons.

The evaluator verifies current catalog pricing, zero-limit key metadata,
zero max-price routing without provider fallback, exact model identity, and
a numeric zero-cost receipt. It stops upon transport, receipt or incomplete
answer errors; a failed check of a complete answer remains a failed check.
Provider-reported price and receipt cannot establish all possible external
account arrangements; confirm the account/key budget separately.
No raw provider answer or credential is printed. The benchmark has no background
worker, automatic activation, or new public endpoint.

Do not infer candidate quality from offline fixtures. Collect bounded identical
probes, report unavailability explicitly, and obtain independent human evaluation
of natural English and semantic accuracy on a larger suite before any publication
quality claim. A model change needs separate consent, preflight, and release validation.
