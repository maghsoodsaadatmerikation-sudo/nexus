"""Count voluntary MERIKATION codes locally. Pipe one code per line, never emails.
Example: python3 scripts/pilot-codes.py < /private/path/codes.txt
Counts are reports, not people. Repeated submissions cannot be deduplicated.
"""
from collections import Counter
import json
import sys

LANGUAGES = "en fa ar de fr es nl".split()
MODEL = ("skip", "pass", "fail", "unavailable")
FORMATS = {
    "start-v2": {
        "task": ("skip", "first", "repeat", "stuck"),
        "rating": ("useful", "unhelpful"),
        "visit": ("skip", "day0", "day1-6", "day7", "day8-29"),
    },
    "review-v1": {
        "schedule": MODEL,
        "clarification": MODEL,
        "local_privacy": ("skip", "pass", "fail"),
    },
}


def aggregate(lines):
    reports = {}
    rejected = 0
    for raw in lines:
        if not raw.strip():
            continue
        parts = raw.strip().split(" / ")
        if len(parts) != 6 or parts[0] != "MERIKATION":
            rejected += 1
            continue
        _, form, lang, *values = parts
        fields = FORMATS.get(form)
        if (not fields or lang not in LANGUAGES or values == ["skip"] * 3
                or any(v not in options for v, options in zip(values, fields.values()))):
            rejected += 1
            continue
        group = reports.setdefault(form, {}).setdefault(lang, {
            "reports": 0, **{key: Counter() for key in fields}})
        group["reports"] += 1
        for key, value in zip(fields, values):
            group[key][value] += 1
    return {"by_form_and_language": reports, "rejected": rejected,
            "unit": "voluntary reports; no unique user or retention inference"}


if __name__ == "__main__":
    print(json.dumps(aggregate(sys.stdin), indent=2, sort_keys=True))
