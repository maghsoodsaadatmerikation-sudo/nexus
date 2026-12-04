"""Review explicitly declared claim prerequisites, never infer logical entailment."""
from __future__ import annotations

import hashlib
import json

from pydantic import Field
from cognitive_coordination import Identifier, Strict


class ClaimDependency(Strict):
    claim_id: Identifier
    depends_on: list[Identifier] = Field(default_factory=list, max_length=12)


class IntegrityRequest(Strict):
    dependencies: list[ClaimDependency] = Field(min_length=1, max_length=12)


def review_integrity(proposal: IntegrityRequest, reviewed_evidence: list[dict]) -> dict:
    """Propagate unresolved declared prerequisites without treating reports as truth.

    Every claim must be explicitly represented, including independent roots.
    Reuses the coordination evidence summary, with no new source or inference.
    """
    evidence = {row["claim_id"]: row for row in reviewed_evidence}
    graph = {node.claim_id: node.depends_on for node in proposal.dependencies}
    if len(graph) != len(proposal.dependencies) or set(graph) != set(evidence):
        raise ValueError("Claim dependency coverage mismatch")
    for claim, deps in graph.items():
        if len(set(deps)) != len(deps) or claim in deps or not set(deps) <= graph.keys():
            raise ValueError("Invalid claim dependencies")
    # Topological review; ties follow the original coordination claim order.
    remaining = list(evidence)
    reviewed = {}
    while remaining:
        claim = next((c for c in remaining if set(graph[c]) <= reviewed.keys()), None)
        if claim is None:
            raise ValueError("Cyclic claim dependencies")
        row = evidence[claim]
        disposition = row["disposition"]
        direct = ("missing_evidence" if row["declared_source_family_count"] == 0 else
                  {"supporting_reports": "supporting_reports",
                   "opposing_reports": "opposing_reports",
                   "conflicting_reports": "conflicting_reports",
                   "insufficient_or_uncertain_reports": "uncertain_reports"}[disposition])
        inherited = {blocker for dep in graph[claim]
                     for blocker in reviewed[dep]["unresolved_origin_claims"]}
        origins = inherited | ({claim} if direct != "supporting_reports" else set())
        reviewed[claim] = {
            "claim_id": claim,
            "direct_evidence": direct,
            "unresolved_prerequisites": [
                dep for dep in graph[claim] if reviewed[dep]["unresolved_origin_claims"]
            ],
            "inherited_unresolved_origins": [c for c in evidence if c in inherited],
            "unresolved_origin_claims": [c for c in evidence if c in origins],
            "review_state": ("review_direct_and_prerequisite_gaps" if inherited and direct != "supporting_reports"
                             else "review_prerequisite_gaps" if inherited
                             else "review_direct_evidence" if origins
                             else "supporting_reports_only"),
        }
        remaining.remove(claim)
    result = {
        "schema_version": 1,
        "status": "review_only",
        "basis": "declared_claim_dependencies_and_declared_evidence",
        "items": list(reviewed.values()),
        "affected_claims": [c for c in evidence if reviewed[c]["inherited_unresolved_origins"]],
        "direct_review_claims": [c for c in evidence if reviewed[c]["direct_evidence"] != "supporting_reports"],
        "dependency_structure_validated": True,
        "logical_entailment_verified": False,
        "truth_verified": False,
        "semantic_quality_verified": False,
        "execution_authorized": False,
        "authority": "none",
    }
    canonical = json.dumps(result, ensure_ascii=True, sort_keys=True, separators=(",", ":"))
    return {**result, "review_sha256": hashlib.sha256(canonical.encode("ascii")).hexdigest()}
