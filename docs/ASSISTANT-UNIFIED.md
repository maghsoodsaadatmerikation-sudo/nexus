# Unified assistant release candidate

This branch consolidates PRs #538–#549 without requiring sequential merges.
The prior cumulative head 4635761d585f2dac0a4a5fb96e930bb8b6357b46
passed 85 assistant Rust tests, four synthetic model-adapter Python tests
and three CLI sequence tests in GitHub Actions run 46590943235.
These results do not certify this new release candidate.

## Run locally

From the repository root with the locked Rust dependencies available:

```sh
cargo test --locked --lib assistant_
cargo run --locked --example assistant_local_demo
python3 scripts/test-assistant-unified.py
cargo test --locked
```

The example bridge accepts a bounded JSON request on stdin. The proposal and
host-selected inputs are separate. A proposal alone does not run tools.

```sh
cargo run --locked --example assistant_model_bridge <<'JSON'
{"user_text":"Analyze and report","proposal":"{\"kind\":\"workflow\",\"steps\":[{\"intent\":\"analyze_data\",\"depends_on\":[]},{\"intent\":\"document_export\",\"depends_on\":[0]}]}","sequence":[{"kind":"numbers","step":0,"values":[10,20,30]},{"kind":"report_from","step":1,"source":0,"title":"Report"}]}
JSON
```

The result contains actual local outputs, dependency states and completion
counts. Artifacts are byte arrays in the JSON response; the caller must
explicitly choose whether and where to save them.

## Release gates

- Exact-head comparison against main and successful cumulative acceptance,
  including the full core suite and browser/static packaging checks.
- Review actual capabilities and privacy boundaries; no model proposal is
  authorization for an external action.
- Do not claim a live public feature until its actual UI and transport are
  integrated, deployed, and verified.
- Keep the previous stacked PRs available for review until this candidate
  is merged; do not merge both independently.

The Rust assistant core is not yet connected to the public Studio composer.
The optional Ollama bridge requires an already installed model and a local
compatible host; the browser device model is separate. Real model quality,
physical Android operation and live public deployment remain unverified.
There are no new paid dependencies.

## Local browser workspace (Stage 22)

After building the Rust example with dependencies available, start:

```sh
cargo build --locked --example assistant_model_bridge
python3 scripts/assistant-live.py
```

Open http://127.0.0.1:8765/ in a browser on the same host. English is
the default; Persian/RTL is available. The chat composer accepts explicit
commands such as `Report: 10, 20, 30`, `Analyze: 1, 2, 3`,
`Document: Your text`, and `Read: Your text`, with Persian equivalents.
Results are computed by the Rust assistant, and HTML files can be downloaded
on explicit user action. No model or cloud service is called.

The server binds only to loopback, rejects unexpected Host/Origin,
does not expose arbitrary files, does not log requests and uses bounded
inputs and subprocess timeouts. This is a local development interface,
not a hardened production gateway. Local processes on the same machine
are not isolated from each other. Clear removes the visible transcript;
it is not secure memory erasure and does not cancel an in-flight computation.

Run `python3 scripts/test-assistant-live.py` after building the example.
The test exercises actual loopback HTTP and Rust output, not a physical
Android device or browser DOM interaction. The public Studio remains
unchanged; do not expose this development server to the internet.

## Optional conversational model (Stage 23)

The local browser supports a small, deterministic English/Persian grammar,
for example `Calculate the mean of 10, 20, 30` and
`از ۱۰، ۲۰، ۳۰ گزارش بساز`. It validates the entire numeric input.
Unrecognized requests can be routed to an optional installed Ollama model:

```sh
python3 scripts/assistant-live.py --model YOUR_INSTALLED_MODEL
```

This is disabled by default. Configure the Ollama daemon for local-only
operation and enforce network isolation independently before enabling it.
Loopback does not establish that the daemon will never use a network.
No automatic model download or cloud fallback is implemented by this script.
Model answers are labeled drafts; model-proposed workflows are validated
by Rust and displayed without running any tool. The current model request
contains only the current message, not conversation history. The tests
use synthetic model responses, not evidence of live inference quality.

## Conversation continuity (Stage 24)

The local browser keeps up to eight complete recent user/assistant pairs
in tab memory, within 16 KiB total UTF-8 content and 4 KiB per message.
It sends this bounded context with the next request. Clear resets it;
failed requests or oversized turns reset context. No artifact bytes,
persistent storage, cross-tab history or server-side conversation store
are introduced.

A follow-up such as `از همین داده‌ها گزارش بساز` after a supported
numeric request recomputes from the immediately previous user message.
It never treats an earlier assistant message as evidence of calculation.
The optional model receives prior messages as untrusted user/assistant
context, with no tool execution authority. No durable project memory or
general cross-session continuation is implied. Model quality and Android
operation still require live testing.

## Encrypted project continuation (Stage 25)

The local chat's collapsed Project backup panel explicitly exports a
named project, notes (up to 2,000 characters) and the bounded recent
conversation context using the existing Studio archive schema and
WebCrypto AES-256-GCM/PBKDF2 implementation. No new automatic storage,
server-side archive or cloud service is introduced. Use a passphrase
of at least 12 characters. Keep the downloaded file and passphrase
separately. Each export derives a new key with a fresh random salt.

Opening a supported snapshot replaces the active context only after
successful authenticated decryption and validation. The view and
context are restored, but prior model text and calculations are not
verified anew. Project notes are editable and are not sent to the
model automatically. Artifact bytes, full historical conversation
graphs, and general Studio projects are not imported into this local
interface. Clear removes the current view, context and form fields,
not files already downloaded. Files are user-managed; losing the
passphrase makes the archive inaccessible.

The Node acceptance suite exercises actual encryption/decryption,
wrong passwords, tampering and scope/size limits. Physical-device
browser and hosted public integration remain separate release gates.

## Relevance-filtered conversation context (Stage 26)

The loopback server selects at most three complete prior conversation
pairs, up to 8 KiB UTF-8 content, before calling the optional model.
Ranking uses deterministic lexical overlap, with user-authored text
weighted above assistant text, recency for tie-breaking, Persian
orthographic normalization and CJK character bigrams. Explicit
continuation phrases select the latest complete pair; unrelated
requests receive no prior context. Selected pairs retain chronological
order. The browser reports the selected and available pair counts.

This is lexical retrieval, not embedding-based semantic understanding.
The browser still sends its bounded context to the local loopback
server; project notes remain private and are not submitted. Selection
is heuristic, not a guarantee of relevance or privacy against a
network-enabled model daemon. Local numerical follow-ups retain
their existing deterministic recomputation path. No new dependency,
persistent storage, external provider or automatic tool execution is
introduced.

## Local plan orchestration (Stage 27)

Validated model previews now expose a local input form for five supported
workflow shapes: analysis, analysis followed by document export, literal
text reading, document export, and literal text reading followed by export.
The user supplies numbers or text in the form and runs the plan locally.
No model-provided tool arguments are accepted. The server independently
checks the entire graph against these fixed shapes and submits the
user-selected inputs to the existing Rust core, which validates
dependencies and output structure. Reports use the actual preceding result.

The new endpoint has the same loopback Host/Origin checks and request
limits. The browser invalidates older plan controls when a new message is
sent or context is reset, and does not present a plan as completed until
the real workflow reports all steps succeeded. No filesystem path read,
network fetch, external write, arbitrary code execution or autonomous
model self-review is added. Synthetic model tests exercise the proposed
plan -> real HTTP -> Rust -> document path. Actual model inference and
physical device/browser interactions remain unverified.

## Optional bounded self-review (Stage 28)

Run the local workspace with an installed, independently network-isolated
Ollama daemon and opt in using:

```sh
python3 scripts/assistant-live.py --model YOUR_INSTALLED_MODEL --self-review
```

For general model drafts, the same model critiques the original request
and draft using the existing Rust review contract. Rust validates the
findings and revision state, rejects unknown source IDs and repeated
answers, and treats false completion and source mismatches as blocking.
The host permits at most one revision and two critique calls, in addition
to the original draft generation. Review is disabled by default because
of additional latency and local resource use. It does not review or
execute proposed workflows or alter actual deterministic tool results.

The last fully reviewed draft is retained if a later review fails, with
an explicit interrupted or unavailable status. Remaining blocking findings
are disclosed when the review budget ends. There are no independent
evidence sources in this review path; even an empty findings list is not
proof of accuracy. Prior conversational context is not included in the
critique, so a context-dependent answer may be assessed incompletely.
The UI shows the review state and findings without claiming verification.
The acceptance tests use synthetic model responses with the real Rust
review gate; real model quality and physical Android remain unverified.

## Source-grounded conversation (Stage 29)

When an optional model is configured, the collapsed source panel in the
composer accepts a user-supplied excerpt and a question. The model
proposes claims and exact quotes using the existing Rust research contract.
The local bridge validates source identifiers, exact UTF-8 quote matches,
duplicate/ambiguous quotes and input bounds. Claims with no citations
remain explicitly labeled. A mismatched quote or invented source rejects
the proposed report rather than showing it as grounded.

The question is limited to 4 KiB and the excerpt to 10,000 UTF-8 bytes;
the combined encoded model input is capped at 16 KiB. No automatic
retrieval, external evidence authentication, entailment verification,
or automatic truth certification is provided. The source and response
are displayed temporarily but are excluded from conversational context
and its encrypted backup. Sending an excerpt clears previous conversation
context after success. No prior history is passed to the grounding model.
The configured model daemon must still be independently network-isolated.
The tests use synthetic model responses with the real Rust grounding gate.
Public integration, model quality and physical browser/device testing remain
unverified.

## Pocket offline edition (Stage 30)

Build a single HTML file without Python or a Rust server at runtime:

```sh
python3 scripts/build-assistant-pocket.py --output nexus-pocket.html
```

Open the file in a compatible browser. The reused chat interface runs a
separate deterministic JavaScript adapter for numerical summaries, HTML
documents, literal text and reports, including supported Persian/English
commands and report follow-ups. Its results are explicitly labeled as
browser execution, not Rust or model inference. It supports Persian and
Arabic decimal digits. The bundled scripts are hash-pinned by the page
policy; external network connections are disabled. The artifact has a
100,000-byte build ceiling. No installation, model weights, paid API,
or server is required for these limited tools. The existing public Studio
and local Rust server remain separate surfaces.

Encrypted project backup is available only in a compatible secure
browser context with WebCrypto. Some mobile file viewers disable scripts
or refuse downloads; a real Android acceptance test remains necessary.
No automatic persistence, generative model, external connector, app store
submission or new hosted deployment is provided by this edition.
Assistant CI builds and uploads the HTML artifact after the relevant
acceptance tests. A successful build alone does not establish physical
phone compatibility.
