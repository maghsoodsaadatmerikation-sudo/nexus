# NEXUS Interfaith Knowledge and Services

## Status

The first implementation stage is a read-only metadata catalogue exposed by:

- `GET /faith-api/v1/status`
- `GET /faith-api/v1/traditions`
- `GET /faith-api/v1/sources`

This stage does not retrieve scripture, does not call a religious API, does not issue religious rulings, and does not claim that any provider is connected. The API reports those limits explicitly. The catalogue is designed as a foundation for reviewed, source-specific adapters.

## Scope: traditions, not a single blended religion

The catalogue separates Islam, Christianity, Judaism, Hindu traditions, Buddhism, Sikhism, Jainism, the Bahá’í Faith, Zoroastrianism, Daoism, Confucian traditions, Shinto, and Indigenous/community-specific traditions. This list is a practical starting scope, not a claim that every religion, lineage, or community is represented.

Each tradition has distinct families, primary-text families, and handling rules. These entries are discovery metadata, not definitive statements of doctrine. Denominations, schools, canon boundaries, historical debates, and internal diversity must be represented explicitly rather than flattened.

## Source adapters and their current status

| Tradition | Candidate source | Current status | Integration gate |
|---|---|---|---|
| Islam | Quran Foundation Content APIs | Not connected | Register app; backend-only OAuth2 credentials; approved content scopes; preserve text and attribution |
| Christianity | API.Bible | Not connected | Account and exact translation license review; prefer eligible open-access editions for a no-cost path |
| Judaism | Sefaria API | Not connected | Read API is documented without credentials; review edition metadata and reuse terms |
| Hindu traditions | To be selected | Not connected | Identify institution/source by text, language, recension, rights and tradition |
| Buddhism | To be selected | Not connected | Identify canon/vehicle/lineage, source language, translator and rights |
| Sikhism | To be selected | Not connected | Preserve Gurmukhi and ang references; distinguish corpus and attribution |
| Jainism | To be selected | Not connected | Preserve Shvetambara/Digambara distinctions and text lineage |
| Bahá’í Faith | To be selected | Not connected | Prefer authorized texts/translations and distinguish institutional guidance |
| Zoroastrianism | To be selected | Not connected | Verify Avestan/Pahlavi editions and community permissions |
| Daoism / Confucian traditions | To be selected | Not connected | Preserve recension, historical context and commentary tradition |
| Shinto | To be selected | Not connected | Respect shrine/community provenance and local context |
| Indigenous traditions | Community-authorized sources only | Not connected | No scraping or exposure of restricted, ceremonial or community-controlled knowledge |

No provider is represented as connected merely because its documentation is listed.

## Required source record for every quotation or factual claim

Every future retrieved passage must carry a structured provenance record:

- tradition and, where relevant, denomination, school, lineage or community;
- work title and stable locator (chapter/verse/section/folio/ang/page);
- original language and script;
- edition, recension and translator;
- publisher/provider and canonical source URL;
- publication/version metadata and retrieval timestamp;
- license/rights status and permitted use;
- whether the item is primary text, translation, commentary, legal opinion, oral-history excerpt, academic analysis or modern devotional material;
- confidence/limitations and any known textual variants.

The UI must show this metadata near the passage. Search snippets and AI-generated paraphrases must never be presented as verbatim scripture.

## Epistemic and interpretation rules

1. Quote the primary text separately from translation and interpretation.
2. Never silently combine different canons, translations, sects, schools or historical periods.
3. For disputed claims, show the disagreement and attribute each position to its source.
4. Distinguish descriptive scholarship from a tradition's own theological account.
5. Never infer a user's religion from language, location, name or browsing behavior.
6. Ask which tradition or interpretive lens the user wants only when that distinction materially changes the answer; otherwise present clearly labeled alternatives.
7. Do not impersonate clergy, issue binding fatwas/halakhic rulings/canon-law decisions, or claim spiritual authority. Explain sources and refer users to qualified, accountable authorities for binding decisions.
8. Treat sacred and community-controlled knowledge with care. Do not scrape, reconstruct, or expose restricted oral, ceremonial or initiatory material.
9. Preserve original script and right-to-left rendering where relevant; do not silently transliterate or normalize away meaningful distinctions.
10. Keep citations, quotations and user questions out of provider training by default unless a separately reviewed data policy and user consent explicitly allow it.

## Privacy and technical boundaries

- Provider credentials remain in server-side environment variables or a dedicated secret store.
- Browser/mobile clients call NEXUS backend routes only; they never receive provider secrets.
- Read-only retrieval is the default. No posting, editing, contribution or account linking is enabled in the first stage.
- Each adapter must use a fixed allowlisted host, bounded timeouts/response sizes, strict response schemas, rate limits and no redirect following.
- Cache only where provider terms permit; record version and retrieval time; support invalidation and deletion.
- Do not send user conversation history to text providers. Send only the minimum query required for retrieval.
- Fail closed on missing credentials, unclear rights, unknown source identity, malformed metadata or unsupported language.
- No paid provider, model fallback or new recurring cost is introduced implicitly.

## Staged delivery

### Stage 1 — completed in this branch
- Add the tradition/source metadata catalogue.
- Expose read-only status, traditions and sources endpoints.
- Register the router in the FastAPI adapter.
- Add regression tests for coverage, honest readiness status and defensive copies.

### Stage 2 — source validation
- Confirm Quran Foundation app credentials and content scopes; do not ask users to paste secrets into chat.
- Review API.Bible account terms and each selected translation license. Do not assume the free tier permits all translations or monetized use.
- Verify Sefaria's exact text/version metadata and permitted reuse.
- Select candidate repositories or institutional APIs for other traditions only after source, rights, language coverage and community governance review.

### Stage 3 — read-only retrieval
- Implement one adapter at a time behind backend-only credentials.
- Normalize responses to the provenance record above without rewriting original text.
- Add contract tests with synthetic fixtures and provider-independent offline tests.
- Add live provider smoke tests only after explicit operator approval and a documented quota/cost ceiling.

### Stage 4 — search and comparative study
- Add source-filtered search, parallel translation comparison, commentary discovery and historical context.
- Label each result by tradition, canon, school, source type and edition.
- Never synthesize a universal "religion says" answer from incompatible sources.

### Stage 5 — user-facing experience
- Keep the main NEXUS chat as the single home. Faith research is invoked conversationally, not by adding a confusing tab maze.
- Offer optional filters only when the user asks for comparative or tradition-specific research.
- Display citations inline and provide a source-details view.
- Add user-controlled language and script preferences without inferring religious identity.

## Official documentation used for adapter selection

- Quran Foundation API reference: https://api-docs.quran.com/docs/api-reference/
- Quran Foundation backend OAuth2 quickstart: https://api-docs.quran.com/docs/quickstart/
- API.Bible documentation: https://docs.api.bible/
- API.Bible licensing guidance: https://care.api.bible/article/369-understanding-api-bible-licensing
- Sefaria API getting started: https://developers.sefaria.org/reference/getting-started
- Sefaria Texts v3: https://developers.sefaria.org/reference/get-v3-texts

Provider documentation can change. Re-check the current terms, endpoints and translation rights before enabling an adapter.
