"""Bounded review of repeated correction examples, not automatic learning.

Only caller-supplied literal checks are computed. No inference, network,
storage, policy modification, or claim of independent evidence.
"""
from __future__ import annotations

import hashlib
import json

from pydantic import BaseModel, ConfigDict, Field

from spiral_review import Candidate, Criterion, SpiralRequest, review_revisions


class ExperiencePair(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    scenario_id: str = Field(pattern=r"^[a-z][a-z0-9_-]{0,31}$")
    before: Candidate
    after: Candidate


class ExperienceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    correction_id: str = Field(pattern=r"^[a-z][a-z0-9_-]{0,31}$")
    criteria: list[Criterion] = Field(min_length=1, max_length=12)
    pairs: list[ExperiencePair] = Field(min_length=2, max_length=6)


def _digest(value: object) -> str:
    return hashlib.sha256(json.dumps(
        value, ensure_ascii=True, sort_keys=True, separators=(",", ":")
    ).encode("ascii")).hexdigest()


def review_experience(proposal: ExperienceRequest) -> dict:
    """Require repeated improvements on a shared criterion without regressions."""
    scenario_ids = set()
    before_texts = set()
    after_texts = set()
    common_resolved: set[str] | None = None
    findings = []
    support = 0
    for pair in proposal.pairs:
        # Distinct scenario labels alone do not prevent replay of a text pair.
        # Reject reuse within either side or across opposite sides of examples.
        before, after = pair.before.text, pair.after.text
        if (pair.scenario_id in scenario_ids or before == after
                or before in before_texts or before in after_texts
                or after in before_texts or after in after_texts):
            raise ValueError("Reused experience example")
        scenario_ids.add(pair.scenario_id)
        before_texts.add(before)
        after_texts.add(after)

        review = review_revisions(SpiralRequest(
            criteria=proposal.criteria, candidates=[pair.before, pair.after],
        ))
        baseline = review["items"][0]
        revision = review["items"][1] if len(review["items"]) == 2 else None
        resolved = set(revision["resolved_criteria"]) if revision else set()
        supports = bool(
            baseline["failed_criteria"] and revision
            and revision["disposition"] == "strict_improvement"
            and review["stop_reason"] == "all_literal_checks_satisfied"
            and not review["remaining_failed_criteria"]
        )
        if supports:
            support += 1
        else:
            resolved = set()
        common_resolved = (resolved if common_resolved is None
                           else common_resolved & resolved)
        findings.append({
            "scenario_id": pair.scenario_id,
            "disposition": ("supporting_literal_example" if supports else
                            "non_supporting_literal_example"),
            "stop_reason": review["stop_reason"],
            "baseline_failed_criteria": baseline["failed_criteria"],
            "remaining_failed_criteria": review["remaining_failed_criteria"],
            "new_failed_criteria": revision["new_failed_criteria"] if revision else [],
        })

    shared = [c.id for c in proposal.criteria
              if c.id in (common_resolved or set())]
    eligible = support == len(proposal.pairs) and bool(shared)
    return {
        "schema_version": 1,
        "experience_sha256": _digest(proposal.model_dump()),
        "correction_id": proposal.correction_id,
        "status": "review_only",
        "basis": "repeated_distinct_supplied_literal_examples_not_causal_evidence",
        "disposition": ("candidate_for_human_review" if eligible
                        else "insufficient_support"),
        "supporting_pair_count": support,
        "pair_count": len(proposal.pairs),
        "shared_resolved_criteria": shared,
        "findings": findings,
        "regression_fixture_proposals": [
            {"scenario_id": f["scenario_id"],
             "criterion_ids": shared,
             "review_required": True}
            for f in findings
        ] if eligible else [],
        "independence_verified": False,
        "causality_verified": False,
        "semantic_quality_verified": False,
        "automatic_learning": False,
        "automatic_application": False,
        "persistence": False,
        "execution_authorized": False,
        "authority": "none",
    }
