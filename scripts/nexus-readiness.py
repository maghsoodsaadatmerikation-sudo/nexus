#!/usr/bin/env python3
"""Fail-closed, read-only NEXUS operational readiness evaluator.

Consumes an owner-produced evidence JSON document. It never contacts providers,
reads secrets, mutates infrastructure, or treats CI success as production proof.
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

SCHEMA = "nexus.operational-readiness.v1"
MAX_AGE_HOURS = 24
REQUIRED_CHECKS = (
    "source_identity",
    "runtime_identity",
    "service_health",
    "storage_health",
    "backup_integrity",
    "restore_drill",
)


def parse_time(value: Any) -> datetime | None:
    if not isinstance(value, str) or not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            return None
        return parsed.astimezone(timezone.utc)
    except ValueError:
        return None


def evaluate(document: Any, now: datetime | None = None) -> dict[str, Any]:
    now = now or datetime.now(timezone.utc)
    blockers: list[str] = []
    if not isinstance(document, dict):
        document = {}
        blockers.append("evidence document must be a JSON object")

    if document.get("schema") != SCHEMA:
        blockers.append(f"schema must equal {SCHEMA}")

    candidate = document.get("candidate")
    runtime = document.get("runtime")
    if not isinstance(candidate, dict) or not isinstance(runtime, dict):
        blockers.append("candidate and runtime objects are required")
        candidate, runtime = {}, {}

    candidate_sha = candidate.get("source_sha")
    runtime_sha = runtime.get("source_sha")
    if not isinstance(candidate_sha, str) or len(candidate_sha) != 40 or any(c not in "0123456789abcdef" for c in candidate_sha):
        blockers.append("candidate.source_sha must be a 40-character lowercase hexadecimal commit SHA")
    if not isinstance(runtime_sha, str) or len(runtime_sha) != 40 or any(c not in "0123456789abcdef" for c in runtime_sha):
        blockers.append("runtime.source_sha must be a 40-character lowercase hexadecimal commit SHA")
    if isinstance(candidate_sha, str) and isinstance(runtime_sha, str) and candidate_sha != runtime_sha:
        blockers.append("runtime source does not match the candidate")

    candidate_digest = candidate.get("source_tree_sha256")
    runtime_digest = runtime.get("source_tree_sha256")
    for label, digest in (("candidate", candidate_digest), ("runtime", runtime_digest)):
        if not isinstance(digest, str) or len(digest) != 64 or any(c not in "0123456789abcdef" for c in digest):
            blockers.append(f"{label}.source_tree_sha256 must be a lowercase SHA-256 digest")
    if isinstance(candidate_digest, str) and isinstance(runtime_digest, str) and candidate_digest != runtime_digest:
        blockers.append("runtime source-tree digest does not match the candidate")

    evidence_time = parse_time(document.get("observed_at"))
    if evidence_time is None:
        blockers.append("observed_at must be an offset-aware ISO-8601 timestamp")
    else:
        if evidence_time > now + timedelta(minutes=5):
            blockers.append("evidence timestamp is in the future")
        if now - evidence_time > timedelta(hours=MAX_AGE_HOURS):
            blockers.append(f"evidence is older than {MAX_AGE_HOURS} hours")

    checks = document.get("checks")
    if not isinstance(checks, dict):
        checks = {}
        blockers.append("checks object is required")
    for name in REQUIRED_CHECKS:
        item = checks.get(name)
        if not isinstance(item, dict):
            blockers.append(f"missing check: {name}")
            continue
        if item.get("status") != "pass":
            blockers.append(f"check is not passing: {name}")
        evidence_ref = item.get("evidence_ref")
        if not isinstance(evidence_ref, str) or not evidence_ref.strip():
            blockers.append(f"missing or invalid evidence_ref for check: {name}")

    backup = checks.get("backup_integrity", {})
    restore = checks.get("restore_drill", {})
    if isinstance(backup, dict) and backup.get("offsite") is not True:
        blockers.append("backup must be independently stored offsite")
    if isinstance(restore, dict) and restore.get("isolated_restore_verified") is not True:
        blockers.append("restore must be verified in an isolated environment")

    if document.get("production_mutation_performed") is not False:
        blockers.append("evidence must explicitly attest production_mutation_performed=false")

    # Preserve order while removing duplicate diagnostics.
    blockers = list(dict.fromkeys(blockers))
    return {
        "schema": SCHEMA,
        "decision": "READY" if not blockers else "BLOCKED",
        "read_only": True,
        "production_mutation_performed": False,
        "blocker_count": len(blockers),
        "blockers": blockers,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--evidence", required=True, help="path to owner-produced evidence JSON")
    args = parser.parse_args()
    try:
        document = json.loads(Path(args.evidence).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({
            "schema": SCHEMA,
            "decision": "BLOCKED",
            "read_only": True,
            "production_mutation_performed": False,
            "blocker_count": 1,
            "blockers": [f"cannot read evidence JSON: {exc}"],
        }, sort_keys=True))
        return 2

    result = evaluate(document)
    print(json.dumps(result, indent=2, sort_keys=True))
    return 0 if result["decision"] == "READY" else 1


if __name__ == "__main__":
    sys.exit(main())
