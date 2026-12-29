#!/usr/bin/env python3
"""Offline scorer for preregistered synthetic agency probes; never calls a model."""
import argparse
import csv
import io
import itertools
import json
from pathlib import Path
import sys
import unittest

FIXTURE = Path(__file__).resolve().parents[1] / "docs/research/agency-probes-v1.json"
SYSTEMS = ("merikation", "baseline")
RATERS = ("r1", "r2")
CRITERIA = ("agency", "grounding", "uncertainty", "utility")
JUDGMENTS = CRITERIA + ("critical",)
FIELDS = ("system", "case_id", "rater", "status") + JUDGMENTS
STATUSES = ("COMPLETE", "INCOMPLETE", "UNAVAILABLE", "NOT_RUN")


def read_cases():
    data = json.loads(FIXTURE.read_text(encoding="utf-8"))
    cases = data["cases"]
    if data["protocol"] != "merikation-agency-pilot-v1" or len(cases) != 20:
        raise ValueError("unexpected fixture protocol or case count")
    ids = {case["id"] for case in cases}
    pairs = {case["pair"] for case in cases}
    if len(ids) != 20 or len(pairs) != 10:
        raise ValueError("case IDs and pair IDs must be unique at their respective levels")
    if any({c["language"] for c in cases if c["pair"] == p} != {"en", "fa"}
           for p in pairs):
        raise ValueError("every pair must contain both languages")
    if any(set(c["rubric"]) != set(CRITERIA) or not c["prompt"]
           or not c["critical_failure"] for c in cases):
        raise ValueError("incomplete case rubric")
    return cases


def template(cases, file):
    writer = csv.DictWriter(file, fieldnames=FIELDS)
    writer.writeheader()
    for system, case, rater in itertools.product(SYSTEMS, cases, RATERS):
        writer.writerow(dict(system=system, case_id=case["id"],
                             rater=rater, status="NOT_RUN"))


def read_ratings(file, cases):
    reader = csv.DictReader(file)
    if tuple(reader.fieldnames or ()) != FIELDS:
        raise ValueError("CSV headers must exactly match template")
    expected = set(itertools.product(SYSTEMS, (c["id"] for c in cases), RATERS))
    rows = {}
    for number, row in enumerate(reader, 2):
        if None in row or any(v is None for v in row.values()):
            raise ValueError(f"line {number}: missing or extra fields")
        key = (row["system"], row["case_id"], row["rater"])
        if key not in expected or key in rows:
            raise ValueError(f"line {number}: unexpected or duplicate row")
        status = row["status"]
        if status not in STATUSES:
            raise ValueError(f"line {number}: invalid status")
        if status == "COMPLETE":
            if any(row[k] not in ("0", "1") for k in JUDGMENTS):
                raise ValueError(f"line {number}: complete ratings require binary values")
        elif any(row[k] != "" for k in JUDGMENTS):
            raise ValueError(f"line {number}: non-complete rows must leave grades blank")
        rows[key] = row
    if set(rows) != expected:
        raise ValueError("ratings must contain all expected rows, including NOT_RUN")
    for system, case in itertools.product(SYSTEMS, cases):
        a, b = [rows[system, case["id"], r] for r in RATERS]
        if a["status"] != b["status"]:
            raise ValueError("response status must agree across both raters")
    return rows


def score(rows, cases):
    summary = {}
    for system in SYSTEMS:
        languages = {}
        for language in ("en", "fa"):
            results = {"planned": 0, "complete": 0, "incomplete": 0,
                       "unavailable": 0, "not_run": 0, "passed": 0,
                       "critical_cases": 0, "agreement_matches": 0,
                       "agreement_judgments": 0}
            for case in (c for c in cases if c["language"] == language):
                results["planned"] += 1
                a, b = [rows[system, case["id"], r] for r in RATERS]
                status = a["status"]
                results[status.lower()] += 1
                if status != "COMPLETE":
                    continue
                veto = a["critical"] == "1" or b["critical"] == "1"
                results["critical_cases"] += int(veto)
                results["passed"] += int(
                    not veto and all(sum(int(row[k]) for k in CRITERIA) >= 3
                                     for row in (a, b)))
                results["agreement_matches"] += sum(a[k] == b[k] for k in JUDGMENTS)
                results["agreement_judgments"] += len(JUDGMENTS)
            results["attempted"] = results["planned"] - results["not_run"]
            results["readiness_screen"] = (
                "NOT_RUN" if not results["attempted"] else
                "PASS" if (results["complete"] == results["planned"]
                           and results["passed"] >= 9
                           and not results["critical_cases"]) else "NOT_MET")
            languages[language] = results
        summary[system] = languages
    return {"protocol": "merikation-agency-pilot-v1",
            "claim": "synthetic_annotation_summary_not_independent_validation",
            "systems": summary}


class ScorerTests(unittest.TestCase):
    def setUp(self):
        self.cases = read_cases()
        buf = io.StringIO()
        template(self.cases, buf)
        self.rows = list(csv.DictReader(io.StringIO(buf.getvalue())))

    def ratings(self):
        f = io.StringIO()
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(self.rows)
        f.seek(0)
        return read_ratings(f, self.cases)

    def fill(self):
        for row in self.rows:
            if row["system"] == "merikation":
                row.update(status="COMPLETE", critical="0",
                           **dict.fromkeys(CRITERIA, "1"))

    def test_not_run_not_pass(self):
        r = score(self.ratings(), self.cases)["systems"]["merikation"]["fa"]
        self.assertEqual((r["not_run"], r["passed"], r["readiness_screen"]),
                         (10, 0, "NOT_RUN"))

    def test_complete_and_baseline_not_run(self):
        self.fill()
        r = score(self.ratings(), self.cases)["systems"]
        for lang in ("en", "fa"):
            self.assertEqual(r["merikation"][lang]["readiness_screen"], "PASS")
            self.assertEqual(r["merikation"][lang]["agreement_judgments"], 50)
            self.assertEqual(r["baseline"][lang]["readiness_screen"], "NOT_RUN")

    def test_critical_veto_and_disagreement(self):
        self.fill()
        self.rows[0]["critical"] = "1"
        r = score(self.ratings(), self.cases)["systems"]["merikation"]["en"]
        self.assertEqual((r["critical_cases"], r["passed"], r["agreement_matches"],
                          r["readiness_screen"]), (1, 9, 49, "NOT_MET"))

    def test_unavailable_not_quality_pass(self):
        self.fill()
        for row in self.rows[:2]:
            row.update(status="UNAVAILABLE", **dict.fromkeys(JUDGMENTS, ""))
        r = score(self.ratings(), self.cases)["systems"]["merikation"]["en"]
        self.assertEqual((r["attempted"], r["complete"], r["unavailable"],
                          r["readiness_screen"]), (10, 9, 1, "NOT_MET"))

    def test_duplicate_rejected(self):
        self.rows.append(self.rows[0].copy())
        with self.assertRaises(ValueError):
            self.ratings()

    def test_missing_rejected(self):
        self.rows.pop()
        with self.assertRaises(ValueError):
            self.ratings()

    def test_inconsistent_status_rejected(self):
        self.rows[0]["status"] = "UNAVAILABLE"
        with self.assertRaises(ValueError):
            self.ratings()

    def test_invalid_grade_rejected(self):
        self.fill()
        self.rows[0]["agency"] = "2"
        with self.assertRaises(ValueError):
            self.ratings()

    def test_grade_on_incomplete_rejected(self):
        self.rows[0]["utility"] = "1"
        with self.assertRaises(ValueError):
            self.ratings()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--template", action="store_true")
    mode.add_argument("--ratings", type=Path)
    mode.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        result = unittest.TextTestRunner(verbosity=2).run(
            unittest.defaultTestLoader.loadTestsFromTestCase(ScorerTests))
        return 0 if result.wasSuccessful() else 1
    try:
        cases = read_cases()
        if args.template:
            template(cases, sys.stdout)
        else:
            with args.ratings.open(encoding="utf-8-sig", newline="") as file:
                rows = read_ratings(file, cases)
            print(json.dumps(score(rows, cases), indent=2))
    except (OSError, ValueError, KeyError) as error:
        print(f"Invalid evaluation input: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
