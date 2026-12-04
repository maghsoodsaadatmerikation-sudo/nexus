"""Plan selective review of changed evidence on an already reviewed claim graph."""
from __future__ import annotations

import hashlib
import json

from pydantic import Field
from cognitive_coordination import Evidence, Strict, review_interference
from giza_integrity import IntegrityRequest


class ReconstructionRequest(Strict):
    previous_evidence: list[Evidence] = Field(max_length=36)


def review_reconstruction(proposal: ReconstructionRequest, *,
                          claims: list[str], current_evidence: list[Evidence],
                          graph: IntegrityRequest, integrity: dict) -> dict:
    """Compare two declared evidence sets on the same validated dependencies.

    Never reuse answers or treat unchanged declarations as verified facts.
    Both snapshots are supplied in the same request; no historical attestation.
    """
    baseline = review_interference(claims, proposal.previous_evidence)
    before = {claim: set() for claim in claims}
    after = {claim: set() for claim in claims}
    for rows, grouped in ((proposal.previous_evidence, before), (current_evidence, after)):
        for row in rows:
            grouped[row.claim_id].add((row.id, row.source_family, row.stance))
    changed = {claim for claim in claims if before[claim] != after[claim]}
    deps = {node.claim_id: node.depends_on for node in graph.dependencies}
    previous_summary = {row["claim_id"]: row for row in baseline}
    origins = {}
    rows = []
    for item in integrity["items"]:
        claim = item["claim_id"]
        inherited = {root for dep in deps[claim] for root in origins[dep]}
        origins[claim] = inherited | ({claim} if claim in changed else set())
        old = previous_summary[claim]
        prior_direct = ("missing_evidence" if old["declared_source_family_count"] == 0 else
                        {"supporting_reports": "supporting_reports",
                         "opposing_reports": "opposing_reports",
                         "conflicting_reports": "conflicting_reports",
                         "insufficient_or_uncertain_reports": "uncertain_reports"}[old["disposition"]])
        rows.append({
            "claim_id": claim,
            "direct_evidence_changed": claim in changed,
            "previous_direct_evidence": prior_direct,
            "current_direct_evidence": item["direct_evidence"],
            "changed_prerequisite_origins": [c for c in claims if c in inherited],
            "review_disposition": (
                "review_changed_evidence" if claim in changed else
                "review_dependent_claim" if inherited else
                "outside_declared_change_scope"
            ),
            "remaining_unresolved_origins": item["unresolved_origin_claims"],
        })
    result = {
        "schema_version": 1,
        "status": "review_only",
        "basis": "two_caller_declared_evidence_sets_on_one_reviewed_graph",
        "items": rows,
        "changed_claims": [c for c in claims if c in changed],
        "targeted_review_order": [c for c in origins if origins[c]],
        "outside_change_scope": [c for c in claims if not origins[c]],
        "graph_changes_assessed": False,
        "previous_snapshot_authenticated": False,
        "unchanged_claims_verified": False,
        "answer_reuse_performed": False,
        "inference_savings_measured": False,
        "automatic_reconstruction": False,
        "truth_verified": False,
        "execution_authorized": False,
        "authority": "none",
    }
    canonical = json.dumps(result, ensure_ascii=True, sort_keys=True, separators=(",", ":"))
    return {**result, "review_sha256": hashlib.sha256(canonical.encode("ascii")).hexdigest()}
