# MERIKATION AI · Investment readiness review
28 December 2026 · Public pilot · Founder: Maryam Najafi, MD

## Proposed market test

Start with adult course providers. A learner may prefer a live class yet only have time for a recording. Give both options scores for benefit, feasibility and reversibility. Change one weight, then find the smallest score change that would reverse the ranking. The result is explainable without a model call. [Reproduce the sample](https://merikation-ai.onrender.com/start/#en).

The learner uses the tool. A program director is a potential buyer only if it saves staff time or helps learners explain tradeoffs. A spreadsheet can reproduce the arithmetic. Test whether a guided multilingual exercise works better than the director’s current worksheet. A defensible advantage would require repeated use, facilitator adoption and evidence of better task completion. No exclusivity or proprietary foundation model claim.

## Proposed experiment and decision rules

1. Ask five unrelated program leads how they handled the last course-format decision. Ask for the existing worksheet and staff time without any learner records. If fewer than two can identify a recurring problem, review the use case before building a paid tier.
2. With consent, compare a worksheet and the pilot in alternating order using two balanced fictional scenarios. Target ten learners per initial language (EN, FA). Record completion without coaching, correct explanation of a changed result, time, optional helpfulness and any mistaken privacy expectation. Separate withdrawals from attempts. Stop for wrong scores or unintended disclosure. This is exploratory usability evidence.
3. Invite participating leads to try a second session. Request a concrete price response for a proposed facilitator package with configurable exercises and onboarding. Record offers, acceptances, signed pilots and cash separately. Avoid building team administration before repeat demand.
4. Ask at day seven about actual reuse. Keep invitations, replies, self-reported reuse and verified repeat sessions separate. Use aggregate counts with permission. The optional local date measures elapsed UTC calendar days from opt-in. It can reset, one person can generate many codes, and email reveals the sender. Never infer unique users or cohort retention from these codes.

| Measure | Numerator | Denominator | Evidence required |
| --- | --- | --- | --- |
| Activation | Unaided personal comparison completed | Observed starters | Moderated task sheet |
| Understanding | Correct explanation of a reversal | Participants attempting explanation | Fixed rubric |
| Helpfulness | Positive responses | All valid responses | One response per session, include nonresponse count |
| Reported reuse | Respondents reporting a second use | Follow-up respondents | Also report respondents / eligible participants |
| Buyer conversion | Distinct paying organizations | Organizations receiving a defined offer | Cleared payment record, held privately |

## Economics to verify

Build a bottom-up estimate for one reachable segment. Count eligible providers from a dated source, remove duplicates, then multiply by measured paid adoption and annual net price. Keep the reachable customer list, contract terms and invoices private. No market size, recurring revenue or valuation is established by this review.

For each price test use one currency and one monthly period. Contribution per organization = net collected revenue less variable inference, infrastructure, processing and support costs. Include retries and labor. Break-even organizations = fixed monthly costs divided by positive monthly contribution, rounded up. If contribution is zero or negative there is no finite break-even at that price. Model loss of free capacity, double usage and slower support separately. A free deployment does not establish sustainable margins.

## Evidence still needed before broad distribution or financing

| Area | Finding and next proof | Responsible role |
| --- | --- | --- |
| Discovery | Sitemap markup and page loads do not show search visibility. Obtain dated search console coverage and clicks by language. | Growth |
| Language | Seven interfaces. Obtain independent fluent review of the exercise, privacy text and first chat per promoted language. | Product |
| Reliability | Verify deployed revisions, rollback, cold starts, capacity and actual response quality separately. Record p50/p95 and unsuccessful attempts with sample size. [Release checklist](https://github.com/maghsoodsaadatmerikation-sudo/nexus/issues/707) | Engineering |
| Recovery | Validate owner-device recovery and independent restore on an authorized isolated environment before promising durable workspaces. [Recovery issue](https://github.com/maghsoodsaadatmerikation-sudo/nexus/issues/70) | Engineering |
| Data | Map hosting logs, optional local scores, opt-in day, emailed reports, chat routing and provider retention. Confirm deletion and access procedures, actual policies, age scope and regional review before expanding. Never invite sensitive content. | Founder and privacy reviewer |
| Rights | No standard root LICENSE, LICENSE.md, LICENSE.txt or COPYING located on main during review. Inventory contributors, assignments, dependency and asset terms, brand clearance and model-provider commercial permissions. Founder to decide licensing after rights review. | Founder and counsel |
| Corporate | Privately verify entity, ownership, cap table, contracts, bank and payment eligibility for intended jurisdictions. No private records in public Git. | Founder and counsel |
| Financing | Prepare runway, funding amount, milestone budget and contingency using documented costs. Do not present an arbitrary round size. | Founder |
| Evidence | Record real interviews and failures alongside successes. Keep consent records and raw material private. [Adoption checklist](https://github.com/maghsoodsaadatmerikation-sudo/nexus/issues/767) | Research |

## Demo verification

Run `python scripts/check-pilot-consent.py` with Playwright and Chromium. It intercepts all requests and mocks the chat destination. Failure to remove an opt-in day now shows a retry notice and excludes the interval from new feedback while pending in that page. If deletion is blocked the stored day can survive reload. A new tab preserves the comparison during chat handoff, subject to browser settings and tab eviction. These checks do not certify legal compliance, native device behavior or provider availability.
