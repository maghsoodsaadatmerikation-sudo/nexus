# Using analysis in public Studio chat

Ordinary questions use a bounded planner. Try “Help me decide between these two offers” or “Why did sales drop? Explain in depth.” The planner supplies guidance to the configured model. It cannot guarantee that the model follows it.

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

These are server chat requests using the existing model allowance. They do not execute actions, authorize tools, verify real-world observations, persist new memory or add model calls. Operator simulations, execution snapshots and experience reviews require separate structured inputs.
