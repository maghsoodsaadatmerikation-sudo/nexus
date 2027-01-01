# Using analysis in public Studio chat

Ordinary questions use a bounded planner. Try “Help me decide between these two offers” or “Why did sales drop? Explain in depth.” The planner supplies guidance to the configured model. It cannot guarantee that the model follows it.

## Start in chat

Open **+ → Check a claim, plan or draft** or type `/review` by itself. Pick a question and choose **Try an example**. Change one value and run the check again. In Persian, type **بررسی شواهد** or **بررسی برنامه** to go straight to that form.

The forms run in English and Persian on the device. Other interface languages use the English form. Results are temporary. Copy a result to keep it. Your existing message stays in the composer. For short one-line text you may choose to use your draft as the first version. Closing the form, switching languages or clearing private work discards its temporary inputs. Preparing Studio for offline use saves the app code separately.

With public online chat selected and an empty composer or an opening shortcut, **Insert inputs in chat** can prepare a message. Read it before sending. Only pressing Send submits those details through the ordinary chat provider and allowance. Use nonsensitive examples. Study mode and additional context have their own rules. A check never opens a connector, authorizes a step, trains a model or writes a decision.

| Question | Existing path | What to check next |
|---|---|---|
| Which option fits my priorities? | **+ → Compare choices offline** | Change a weight and inspect the turning point. You make the choice. |
| Can I rely on a claim? | **Claims and sources** | Give copies the same source name. Resolve conflicts and missing prerequisites. |
| What changes if I revise a source? | Recheck in the same form | Changed claims and their dependents appear in order. A changed graph starts a new review. |
| What if one step stops? | **What if a step stops?** | Inspect the blocked steps separately from reported progress. |
| Did the edit lose a requirement? | **Compare drafts** | Inspect literal regressions, unmet conditions and drafts skipped after a stop. |
| Did the same fix work twice? | **Check a repeated correction** | Require a shared repair across two distinct pairs before considering a rule. |
| Can I use a result in another tool? | **+ → Tools** | Select the existing writing, research, data, code or creative workspace. Review its inputs before any action. |

The examples below also work as explicit public chat messages. The computed section in supported languages precedes the model's interpretation.

## Check sources and dependencies

Send one message with this layout.

```text
Evidence review
Sales: +report +report -ledger
Profit: +audit <- Sales
Quality: ?
```

```text
بررسی شواهد
فروش: +گزارش +گزارش -دفتر
سود: +حسابرسی <- فروش
کیفیت: ?
```

A plus sign means support, a minus sign means opposition and a question mark before a source marks uncertainty. A question mark alone means no source was supplied. Use the same identifier for copies of one source. Here Sales has two declared origins in conflict. Profit has its own support but depends on unresolved Sales. Quality lacks evidence.

Use 1–6 claims with single-word labels of up to 24 letters, digits or underscores and at most six reports per row. Separate prerequisites with spaces after `<-`. Cycles and unknown references are invalid. Keep the request under 2,048 characters including the Studio wrapper.

To see what changes, resend the entire block in the next turn with `-ledger` replaced by `+ledger`. Sales and Profit need review. Quality remains outside the change and still lacks evidence. Only matching graphs on consecutive user turns are compared. No stored history is fetched.

The public server runs coordination, source grouping, dependency review and Giza diagnostics in memory. In English and Persian it separates the computed summary from model interpretation. Neither origin independence nor truth is verified. Free-form text does not establish a claim graph.

## Compare exact wording

```text
Revision review
include: delivery
exclude: guaranteed
draft: Expected soon
draft: Expected delivery tomorrow
```

Persian uses the heading `بررسی نسخه‌ها`, criteria `باشد:` and `نباشد:`, then `نسخه:` for each draft. Provide two or three one-line drafts. Matching is literal and case-sensitive. Spiral review stops on satisfaction, regression or no improvement. The model receives the best reviewed draft number and remaining constraints. This does not assess literary quality.

## Review a plan

```text
Plan review
step: Research
step: Draft <- Research
step: Publish <- Draft
step: Design
what if: Research
```

Draft and Publish depend on the assumed interruption. Design is outside that chain. This says nothing about the real progress of any step.

The form accepts up to six short names and turns spaces into underscores. Mark one or more hypothetical interruptions. Separately, report any known current statuses. The form timestamps those declarations at review time using the device clock. For a typed message use `observed: <UTC epoch seconds>` with one or more lists headed `done:`, `running:`, `failed:`, `pending:` or `cancelled:`. Reports older than five minutes are flagged on the server. Future timestamps, duplicate step reports, cycles and unknown steps invalidate a review. Inline reports are bound to the supplied plan only. No live run is retrieved.

## Check a repeated correction

```text
Correction review
include: delivery
exclude: guaranteed
before: Expected tomorrow
after: Expected delivery tomorrow
before: Expected Monday
after: Expected delivery Monday
```

Use distinct examples. This checks whether the same literal defect was resolved across all pairs, with every resulting text satisfying the criteria. It cannot establish causation or literary quality.

## Integration boundaries

The browser computes a bounded preview in `web/studio-review.js`. For an explicitly sent declaration, `studio_model.py` and `public_review.py` independently build typed inputs for `cognitive_orchestrator.py`. The chat path accepts no operator credentials, arbitrary tool identifiers, execution grants or external snapshots. Source grouping and prerequisite propagation, selective reconstruction, plan simulation and progress consistency, spiral revision and repeated examples feed one review at a time. Only generated identifiers and bounded findings enter the added policy. The original user message remains user input.

Archive controls, provider availability, budget, operator-only diagnostics, Rust authorization, release verification and independent recovery stay separate. A local preview or a successful chat test provides no evidence of a restored host, live model quality or real-world completion.

Run `node scripts/test-studio-core.mjs`, `python3 scripts/test-studio-browser.py` and the frozen cloud test suite. The browser test uses synthetic data at two widths with provider traffic intercepted.
