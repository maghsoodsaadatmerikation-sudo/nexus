# MERIKATION AI public pilot

## What was observed

On 14 December 2026 the public website returned a seven-line meeting change in Persian, English, Arabic, German, French, Spanish and Dutch. Each line preserved Tuesday → Thursday and 14:00. A German follow-up asking for a 45-minute delay returned Thursday 14:45. The receipt displayed nvidia/nemotron-3-ultra-550b-a55b:free. Two synthetic calls test one scenario. A production language claim still needs independent native review across tasks.

Repeat with a new conversation for each language. Check writing, comparison, ambiguous instructions, a correction and a negative constraint. Record language, model, date, completed attempts, failures, correct facts, language adherence and whether an unsupported claim appeared. Review each language separately. Never collect participant chats for these tests.

## Data handling and open review

Public chat passes submitted text and eligible recent turns through Render and OpenRouter to a model provider. Use the review switch before sending. Avoid personal, clinical or confidential material. Availability checks can contact the gateway without a chat message. Browser preferences, opted-in archives, local model caches, downloads and provider records have different lifetimes. Clearing browser data does not delete downloads or remote records. For privacy requests contact Maryam Najafi at maryamnajafi4991@gmail.com without including secrets or chat transcripts.

Before promoting in any territory, verify controller identity and address, lawful basis for each purpose, processors and sub-processors, applicable terms, retention and deletion at each hop, transfers, rights handling, complaint routes and age requirements. Verify account settings against [OpenRouter data collection](https://openrouter.ai/docs/guides/privacy/data-collection) and [provider logging](https://openrouter.ai/docs/guides/privacy/provider-logging). Document review against the [ICO transparency checklist](https://ico.org.uk/media/for-organisations/guide-to-the-general-data-protection-regulation-gdpr/individual-rights/right-to-be-informed-1-0.pdf) where applicable. These notes do not certify legal compliance.

## Feedback and return visits

Rate a task in the answer menu. Download the optional JSON and inspect it before sharing. Email exposes the sender address. Never include conversation or archive files. The operator runs `python3 scripts/pilot-feedback.py feedback/*.json` on voluntary exports outside the repository. Usefulness is good ratings divided by valid files. Return share excludes skipped answers. Repeat submissions can bias both. No cross-session identifiers are collected by this form. To measure seven-day retention independently, obtain consent for a separate cohort study and report verified returnees divided by enrolled participants, including nonresponses and withdrawals separately. Do not mix synthetic results with participant data.

## Recovery rehearsal

Download the offline reader and a separate encrypted Studio backup from Archive. Keep two independent copies away from the original browser and store the passphrase separately. Open the reader in a trusted browser with Web Crypto while disconnected. Test a synthetic backup first. Read the encrypted file, check sample project names and clear the viewer. The output is private JSON. For full restoration open a fresh Studio profile, import a copy and compare the project and conversation counts before switching. Test periodically after schema changes. The reader does not recover missing keys, unsaved drafts, deleted exports or server infrastructure.

## Branded domain cutover

Keep the existing origin working. After confirming control of a specific domain, add a verified custom hostname to the existing Render static site, configure the exact DNS record supplied by Render and check TLS. A branded redirect can preserve the original app origin. For a full origin change, coordinate the Studio origin allowlist, CORS, provider route checks, canonical and social links, manifest, worker scope and public tests. Test both old and new browser profiles and encrypted export/import before redirecting. A new hostname cannot read the previous origin's vault. Roll back by restoring the previous route and leaving the old origin accessible.
