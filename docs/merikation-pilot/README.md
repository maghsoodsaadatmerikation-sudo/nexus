# MERIKATION AI pilot materials

Open [MERIKATION-Global-Kit.html](MERIKATION-Global-Kit.html) locally in a modern browser. This file is outside the static publish directory. The controls are in Persian. Select one of seven languages and one of four prompts to get the corresponding draft and clean destination. The poster link opens the matching public preview. Copying a draft does not publish it.

| Audience | Task | Primary outcome to check |
| --- | --- | --- |
| Friends comparing priorities | Predict which criterion flips a 12–11 result | Can a visitor test a guess and explain why it works? |
| Students choosing a course | Compare a live workshop and a recording, then double the weight of benefit | Can the visitor explain the change and compare their own choices? |
| Freelancers | Choose a work reply, tone and output language | Can visitors edit a reply in a second language, copy it and return to it after comparing another tone? |
| Language learners | Copy the seven-evening speaking exercise | Can the visitor start tonight and repeat the same task on day seven? |

Keep the free local task usable even if online capacity is exhausted. Use only permitted distribution channels. Keep any platform counts separate from voluntary reports. A report can be duplicated. A report in the day-seven bucket only describes an opt-in browser date, and cannot measure a population retention rate. The reporting panel accepts the existing start-v2 and review-v1 formats. It does not collect withdrawals, sign-ups, impressions or unique users. Do not paste correspondence or identifying details into it.

## Work replies

The public tool at [Work replies](https://merikation-ai.onrender.com/replies/) offers six prepared texts per language. Links to the seven versions use the same language prefixes as the examples. The output language can differ from the interface language. A draft belongs to the current page and combination of situation, language and tone. Page links contain no draft or selection. The published examples need native-speaker review before describing them as independently validated.

## Maintenance

The Render static service publishes only `public/merikation-entry` from the brand branch. Its localised home and example pages are built from `scripts/entry`. Do not replace the restricted offline bundle with an online Studio build.

1. Edit `scripts/entry/copy.json`, `site.js`, `site.css` or `build.py`. For work replies, edit `replies.json`, `replies.js` or `replies.py`. Regenerate pages with `python3 scripts/entry/build.py`.
2. When card text changes, regenerate the 1200 × 630 previews using `python3 -B scripts/entry/cards.py` with Playwright, Chromium, Inter and Arabic type support available. Set CHROME to the browser executable if needed. Inspect RTL and long headings.
3. Run `node scripts/test-entry-replies.mjs`, `node scripts/test-brand-entry.mjs` and `python3 scripts/test-pilot-codes.py` at the repository root, and `python3 ../../scripts/test-merikation-entry.py` from the static publish directory. Test the kit separately with synthetic reports and check each locale and destination after route changes.
4. Keep the public site's quota disclosure, verification tag, current language mapping and reviewer access intact. Check the deployed sitemap and the Search Console property separately. A verified property or a working page is insufficient evidence of indexing or demand.
