"""Aggregate optional local pilot exports. No uploads, participant IDs or chat content."""
import json
import sys
from pathlib import Path
from collections import Counter

FIELDS = {
    "schema": ("merikation.pilot.v1",),
    "source": ("model", "guide"),
    "outcome": ("yes", "partial", "no"),
    "quality": ("good", "mixed", "poor"),
    "visit": ("first", "return", "skip"),
}


def read_record(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError
    with path.open("rb") as stream:
        raw = stream.read(1025)
    if len(raw) > 1024:
        raise ValueError
    pairs = json.loads(raw, object_pairs_hook=list)
    if not raw.lstrip().startswith(b"{") or len(pairs) != len(FIELDS):
        raise ValueError
    row = dict(pairs)
    if row.keys() != FIELDS.keys() or any(row[k] not in choices for k, choices in FIELDS.items()):
        raise ValueError
    return row


def summarize(paths):
    counts = {key: Counter() for key in ("source", "outcome", "quality", "visit")}
    invalid = 0
    by_visit = {k: Counter() for k in FIELDS["visit"]}
    for path in set(paths):
        try:
            row = read_record(path)
        except (ValueError, TypeError, OSError, RecursionError):
            invalid += 1
            continue
        by_visit[row["visit"]][row["quality"]] += 1
        for key in counts:
            counts[key][row[key]] += 1
    known = counts["visit"]["return"] + counts["visit"]["first"]
    def share(n, total):
        return round(n / total, 4) if total else None
    return dict(useful_share=share(counts["quality"]["good"], sum(counts["quality"].values())),
                self_reported_return_share=share(counts["visit"]["return"], known),
                answered_visit=known, quality_by_visit=by_visit,
                valid_files=sum(counts["source"].values()), invalid_files=invalid,
                unit="files, not unique participants", counts=counts)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit("Pass one or more local feedback JSON files.")
    print(json.dumps(summarize(map(Path, sys.argv[1:])), indent=2))
