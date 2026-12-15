# Independent capacity: Cloudflare Workers AI preflight

Private candidate only. Two manually dispatched Persian probes on 2026-12-15 returned SAMPLE_INCOMPLETE. A subsequent corrected Persian probe succeeded on 2026-12-15 (run 49510979561, revision 68d9d6b5cbb9f284fc8d9214512a7442956a2dbe): SYNTHETIC_ANSWER_ACCEPTED_COST_UNVERIFIED. This establishes only the narrow fixed-sample check, not general quality, billing, public deployment or usable daily capacity. Keep OpenRouter and its zero-cost receipt rules unchanged.

Official pricing (2026-12-14): https://developers.cloudflare.com/workers-ai/platform/pricing/ — Workers Free includes 10,000 Neurons/day. Workers Paid incurs overage charges. Gemma 4 26B A4B has published rates of 9,091 neurons per million input tokens and 27,273 per million output tokens. A hypothetical 1,000 input + 500 output token call uses about 22.73 neurons, or roughly 439 calls/day on an otherwise unused free allocation, ignoring rounding, extra usage, failures, availability and rate limits. This is a calculation, not an entitlement or measured throughput.

Model reference: https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/

## Owner setup, before any probe
- Use a confirmed Workers Free account; no paid plan, paid AI Gateway or prepaid credits.
- Confirm model access and current dashboard usage independently; this CLI cannot verify billing.
- Create a dedicated least-privilege Workers AI credential, scoped to the intended account. Never paste secrets into chat or public issues.
- In a private shell set NEXUS_CF_ACCOUNT_ID and NEXUS_CF_AI_TOKEN. Then manually run one fixed synthetic probe:
  `uv run --project nexus-cloud --frozen python nexus-cloud/cloudflare_free_probe.py --language fa --approval CONFIRMED_WORKERS_FREE_NO_PAID_GATEWAY`
- Repeat for en only after reviewing first result and usage. Output is a fixed status, never the secret or sample answer. No automatic retry or fallback.

## Public integration gates
Verify account billing, actual per-request usage, provider access, native-language response quality and privacy terms before enabling. The probe does not establish zero cost and cannot authorize public routing. Add explicit provider selection, destination disclosure, isolated budget and cooldown per provider, bounded context, abuse protection and live rollback before any public integration. Never forward a user prompt to a second provider without new consent. No automated provisioning or paid infrastructure.

## Phone-friendly private workflow
After the exact reviewed revision is merged to main, create the dedicated GitHub environment `nexus-cloudflare-free-probe` and restrict deployment branches to main. Add environment secrets `NEXUS_CF_ACCOUNT_ID` and `NEXUS_CF_AI_TOKEN`. Use the manual workflow [MERIKATION Private Cloudflare Free Probe](https://github.com/maghsoodsaadatmerikation-sudo/nexus/actions/workflows/cloudflare-free-probe.yml). Confirm Workers Free, available quota and no paid gateway before selecting the approval checkbox. Each manual run sends exactly one fixed sample in the selected language. A successful response is not a billing receipt; inspect actual usage on the provider dashboard. No public activation or deployment is performed.

## Follow-up to incomplete samples
The next manually approved sample uses a 512-token completion cap and requests `chat_template_kwargs.enable_thinking=false`, as documented for Gemma 4 by Cloudflare: https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/. This is a bounded diagnostic change, not proof that reasoning caused the previous failure. No automatic replay is introduced. Length, other finish reasons, empty text and invalid structures are reported separately without logging answers or secrets. The CLI exits nonzero unless the sample passes the narrow language/topic check. A successful exit still does not verify billing. Review the Workers Free quota before any new run; previous approval does not authorize repeated samples.

## Isolated candidate adapter (not routed)
The candidate accepts only one explicitly reviewed text and destination, after trusted operator checks of the free plan, available quota, privacy and approval. The existing public OpenRouter route and receipt checks are unchanged. No browser endpoint, automatic fallback, conversation history or attachments are connected. The isolated pilot has an eight-attempt lifetime cap (not eight per day) using a separately provisioned private durable host directory and cloudflare-pilot-attempts.counter; no automatic reset or refund. Authentication, billing or rate-limit responses suspend this pilot persistently. This conservative local cap is not a provider-side financial or cross-host guarantee. The eventual authenticated caller must bind consent to the exact submitted text and provider, create a dedicated HTTP client with trust_env=False and no retries, serialize pilot requests, verify provider-side free quota and privacy independently, and provide an explicit disable/rollback path. Do not provision storage or activate this adapter until all gates are independently reviewed. A candidate answer remains ANSWER_COST_UNVERIFIED and is never a public free receipt.
