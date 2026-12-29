# MERIKATION AI • Unified pilot

The brand build keeps comparison deep links and exposes the task launcher directly. Each candidate localized homepage prioritizes All tools, with optional chat secondary. Direct shortcuts expose comparison, editable replies, EN/FA premise checking, and the separate Studio data panel. The comparison remains accessible from its interactive example. Localized examples and reply pages also link directly to the same launcher. The launcher retains legacy links; no private content or campaign parameters are transferred. Use these paths only after confirming the deployed revision.

| Entry | English | فارسی |
| --- | --- | --- |
| All tools | /start/#en&task=home | /start/#fa&task=home |
| Compare | /start/#en&task=compare | /start/#fa&task=compare |
| Check a conclusion | /start/#en&task=logic | /start/#fa&task=logic |
| Edit a reply | /start/#en&task=write | /start/#fa&task=write |
| Filter numeric lines | /start/#en&task=figures | /start/#fa&task=figures |

[Global market readiness and publication gates](global-market-readiness.md).

### Demo for an adult education provider

Open the comparison. The recording leads by one. Double benefit and show the live option ahead by one. Open the explanation and omit benefit. Switch to the reply tool and ask for the first draft deadline in another language. Return to the comparison to verify the scores. Show the reasoning example separately using fictional input. Share only the clean task URL.

### Invitation draft

Would a different priority change your choice? Compare a live class with a recording, see what tips the balance, then draft a message in your own words. Try the browser pilot without an account. Online chat is optional and has shared limits.

### Boundaries

- Four local tools. The browser keeps in-tab drafts during task switching. A reload or closing the tab can lose edits. Existing score saving and return-day tracking are optional. Template replies are prepared examples. The figures filter finds up to 20 lines in 30,000 characters, with total matches. Rule parsing accepts controlled English or Persian, plus signed symbols. It does not validate real-world truth.
- The Studio links launch separate pages. They pass a fixed panel identifier or a chat language only. The destination handles its own interface language and permissions. External sources, voice, provider chat, files, downloads and device models each have separate limits. No automatic transfer of user input. Do not promise unlimited AI, clinical use, or offline availability of Studio links.
- Separate Studio work in #838 and #840 is outside this static-site integration. Do not market pending engine changes as deployed. The private English offline file is excluded from the public tree.
- The existing public challenge remains usable during rollout. Confirm actual mobile back navigation, clipboard fallback, language and demo access on the deployed host before wider promotion. Measure voluntary completions and follow-up separately, following international-pilot.md.

### Verification

Run the scripts below with Python, Playwright and Chromium from the repository root.

```sh
python scripts/check-launch-paths.py
python scripts/check-pilot-consent.py
python scripts/check-decision-reasons.py
python scripts/check-decision-sensitivity.py
python scripts/check-local-logic.py
python scripts/check-sentences.py
python scripts/check-task-hub.py
```

When updating public/merikation-entry/replies/ refresh the embedded templates and labels in start/index.html too. Keep generated landing pages and their source together. Review all links when the Studio panel IDs change.

### Search and switch demo for the international pilot

Start at /start/#en&task=home. Search for “reply work” and press Enter. Edit the example, use the tool selector to compare two choices, then switch back to the reply. The draft stays in the tab. Search for “تحلیل اکسل” in English or “CSV data” in Persian. Enter focuses a single external result for review. Only activate the link if you want to open Studio. No draft or search text travels with it.

**Short launch copy**

Make a decision and draft your reply in one tab. Try MERIKATION AI’s free browser pilot in seven interface languages. No account or chat quota needed for these two tools. [Try the comparison](https://merikation-ai.onrender.com/start/#en&task=compare).

**فارسی**

دو گزینه را مقایسه کن و همان‌جا جواب پیامت را بنویس. برای این دو کار در نسخهٔ آزمایشی مریکیشن، به حساب کاربری یا سهمیهٔ چت نیاز نداری. [مقایسه را امتحان کن](https://merikation-ai.onrender.com/start/#fa&task=compare).
