"""Small public-chat adapters to the existing, non-executing review pipeline.

Only explicitly headed declarations count. Never put free text in policy, infer
a status from model prose, reuse another chat, or create an execution path.
"""
from __future__ import annotations

import re
from time import time

from cognitive_orchestrator import OrchestrationRequest, orchestrate
from exact_arithmetic import unwrap_public_browser_request
from studio_workflow import Plan, plan_digest

HEADINGS = {
    "plan review": "plan", "بررسی برنامه": "plan",
    "revision review": "revision", "بررسی نسخه‌ها": "revision",
    "correction review": "pairs", "بررسی اصلاح‌ها": "pairs",
}
TAGS = {
    "مرحله": "step", "اگر متوقف شود": "what if", "زمان گزارش": "observed",
    "انجام شده": "done", "در حال انجام": "running", "ناموفق": "failed",
    "در انتظار": "pending", "لغو شده": "cancelled",
    "باشد": "include", "نباشد": "exclude", "نسخه": "draft",
    "قبل": "before", "بعد": "after",
}
STATUS = {"done": "succeeded", "running": "running", "failed": "failed",
          "pending": "pending", "cancelled": "cancelled"}
DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩يك", "01234567890123456789یک")


def review_language(raw: str) -> str:
    lang = re.match(r"Answer language \(BCP 47\): ([a-zA-Z0-9-]+)\.", raw)
    if lang:
        return lang[1].lower().split("-")[0]
    return "fa" if unwrap_public_browser_request(raw, max_length=4096).strip().startswith("بررسی") else "en"


def _run(title: str, now: int, **components) -> dict:
    proposal = OrchestrationRequest.model_validate(dict(
        request_text=title,
        coordination=dict(task="analysis", timing="staged" if "simulation" in components else "now",
                          effect="local_compute"),
        **components,
    ))
    return orchestrate(proposal, (), now_epoch=now)


def _plan(rows, say, now):
    steps, statuses, failed, observed = {}, [], None, None
    for tag, value in rows:
        value = value.translate(DIGITS)
        if tag == "step":
            name, arrow, deps = value.partition("<-")
            name = name.strip()
            parents = deps.split()
            if (name in steps or not re.fullmatch(r"\w{1,24}", name) or (arrow and not parents)
                    or len(steps) >= 6 or failed is not None or statuses or observed is not None):
                raise ValueError
            steps[name] = parents
        elif tag == "what if" and failed is None:
            failed = value.split()
        elif tag == "observed" and observed is None and re.fullmatch("[0-9]{1,10}", value):
            observed = int(value)
        elif tag in STATUS:
            statuses.extend((name, STATUS[tag]) for name in value.split())
        else:
            raise ValueError
    if not failed or bool(statuses) != (observed is not None):
        raise ValueError
    ids = {n: f"s{i}" for i, n in enumerate(steps, 1)}
    names = {v: k for k, v in ids.items()}
    plan = Plan.model_validate(dict(goal="Review user-declared dependencies", steps=[
        dict(id=ids[n], description=n, tool="human_review", depends_on=[ids[p] for p in parents])
        for n, parents in steps.items()
    ]))
    components = {"simulation": dict(plan=plan, scenarios=[
        dict(id="case1", assumed_failed_steps=[ids[n] for n in failed])])}
    if statuses:
        # Bind inline self-reports to this exact plan only. No run is fetched.
        components["execution"] = dict(
            project_id="inline", run_id="declared", plan=plan, plan_sha256=plan_digest(plan),
            observed_at_epoch=observed,
            observations=[dict(step_id=ids[n], status=status) for n, status in statuses])
    report = _run("What if a prerequisite fails?", now, **components)
    case = report["simulation"]["scenarios"][0]
    policy = ["Steps numbered s1 onward. Hypothetical only. No tools or execution. "
              "Separate the assumption from any supplied observations."]
    lines = [say("Hypothetical interruption", "فرض توقف یک یا چند مرحله")]

    def show(items):
        return say(", ", "، ").join(names[i] for i in items) or say("none", "هیچ‌کدام")

    for key, label in [
        ("assumed_failed_steps", say("Assumed stopped", "توقف فرضی")),
        ("dependency_blocked_steps", say("Blocked by that assumption", "متوقف در این فرض")),
        ("structurally_unaffected_steps", say("Outside this dependency", "خارج از این وابستگی")),
    ]:
        policy.append(key + "=" + (",".join(case[key]) or "none"))
        lines.append(label + " · " + show(case[key]))
    snapshot = report["execution"]
    if snapshot:
        conflicts = [r["step_id"] for r in snapshot["items"] if r["disposition"] == "inconsistent_report"]
        missing = [r["step_id"] for r in snapshot["items"] if r["disposition"] == "missing_observation"]
        policy.append(f"Unverified reports. Stale={snapshot['stale']} "
                      f"Inconsistent={','.join(conflicts) or 'none'} Missing={','.join(missing) or 'none'}")
        lines.append(say("User reports with unresolved prerequisites", "گزارش پیشرفت با پیش‌نیاز حل‌نشده") +
                     " · " + show(conflicts))
        if missing:
            lines.append(say("No report", "بدون گزارش") + " · " + show(missing))
        if snapshot["stale"]:
            lines.append(say("More than five minutes old. Refresh the reports first.",
                             "بیش از پنج دقیقه گذشته است. اول وضعیت‌ها را به‌روز کن."))
    policy.append("Give one reversible next check. Priority=" + report["next_review"])
    lines.append(say("No step was run or independently verified.", "هیچ مرحله‌ای اجرا یا مستقلاً تأیید نشد."))
    return "\n".join(policy), lines


def _writing(kind, rows, say, now):
    criteria, drafts, pairs = [], [], []
    before = None
    for tag, value in rows:
        if tag in ("include", "exclude") and not (drafts or pairs or before):
            criteria.append(dict(id=f"k{len(criteria)+1}", literal=value,
                                 kind="contains" if tag == "include" else "excludes"))
        elif kind == "revision" and tag == "draft":
            drafts.append(dict(id=f"d{len(drafts)+1}", text=value))
        elif kind == "pairs" and tag == "before" and before is None:
            before = value
        elif kind == "pairs" and tag == "after" and before:
            pairs.append(dict(scenario_id=f"p{len(pairs)+1}", before=dict(id="before", text=before),
                              after=dict(id="after", text=value)))
            before = None
        else:
            raise ValueError
    if before or (kind == "revision" and len(drafts) < 2):
        raise ValueError
    policy = "Literal checks only, no semantic ranking. Number criteria k1 onward. "
    lines = [say("Exact wording only", "فقط بررسی عین عبارت‌ها")]
    if kind == "pairs":
        review = _run("Review repeated corrections", now, experience=dict(
            correction_id="manual", criteria=criteria, pairs=pairs))["experience"]
        shared = review["shared_resolved_criteria"]
        count = f"{review['supporting_pair_count']}/{review['pair_count']}"
        policy += (f"Fully improved pairs={count}. Shared fixes={','.join(shared) or 'none'}. "
                   "No rule learned or applied. Explain the limit and suggest one check.")
        lines.append(say("Fully improved pairs", "جفت‌های کاملاً اصلاح‌شده") + " · " + count)
        if shared:
            lines.append(say("Shared fix for your review", "اصلاح مشترک برای بررسی شما") +
                         " · " + ", ".join(k[1:] for k in shared))
        else:
            lines.append(say("No consistent fix across all pairs.", "اصلاح مشترکی در همهٔ جفت‌ها پیدا نشد."))
        lines.append(say("No rule was saved or applied.", "هیچ قاعده‌ای ذخیره یا اعمال نشد."))
    else:
        review = _run("Review drafts", now, revisions=dict(
            criteria=criteria, candidates=drafts))["revisions"]
        best = review["best_observed_candidate_id"]
        remaining = review["remaining_failed_criteria"]
        skipped = review["unreviewed_candidate_ids"]
        stop = review["stop_reason"]
        policy += (f"Drafts d1 onward. Best reviewed draft={best}. Stop={stop}. "
                   f"Remaining={','.join(remaining) or 'none'}. Unreviewed={','.join(skipped) or 'none'}. "
                   "Explain the tradeoff and repair outstanding defects if possible.")
        lines.append(say("Retained draft", "نسخهٔ منتخب بر اساس شرط‌ها") + " · " + best[1:])
        if remaining:
            lines.append(say("Unmet conditions", "شرط‌های برآورده‌نشده") + " · " +
                         ", ".join(k[1:] for k in remaining))
        if stop == "regression":
            lines.append(say("Stopped at a new defect.", "با نقض یک شرط قبلی بررسی متوقف شد."))
        if stop == "no_progress":
            lines.append(say("Stopped when the next draft made no progress.", "نسخهٔ بعدی پیشرفتی نداشت."))
        if skipped:
            lines.append(say("Unchecked drafts", "نسخه‌های بررسی‌نشده") + " · " +
                         ", ".join(d[1:] for d in skipped))
    return policy, lines


def structured_review(raw: str) -> tuple[str, str]:
    if len(raw) > 4096:
        return "", ""
    lines = unwrap_public_browser_request(raw, max_length=4096).strip().splitlines()
    kind = HEADINGS.get(lines[0].strip().lower()) if lines else None
    if not kind:
        return "", ""
    lang = review_language(raw)
    fa = lang == "fa"

    def say(en, persian):
        return persian if fa else en

    try:
        if len(lines) > 31:
            raise ValueError
        rows = []
        for line in lines[1:]:
            tag, sep, value = line.partition(":")
            if not sep or not value.strip():
                raise ValueError
            tag = tag.strip().lower()
            rows.append((TAGS.get(tag, tag), value.strip()))
        now = int(time())
        policy, output = _plan(rows, say, now) if kind == "plan" else _writing(kind, rows, say, now)
    except (ValueError, KeyError):
        help_text = {
            "plan": "Use 1–6 distinct step: names, optional <- parents and one what if: list. "
                    "Reports need an observed: UTC epoch second. Check references, cycles and time.",
            "revision": "Ask for include: or exclude: lines followed by two or three draft: lines.",
            "pairs": "Ask for criteria and at least two distinct before: and after: pairs.",
        }[kind]
        return "Invalid review. No result or execution. " + help_text, ""
    if lang not in ("fa", "en"):
        return policy, ""
    title = say("MERIKATION check of supplied data", "بررسی مریکیشن بر اساس داده‌های شما")
    return policy, "\n".join([title, *output]) + say("\n\nModel interpretation\n", "\n\nتفسیر مدل\n")
