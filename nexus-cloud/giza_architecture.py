"""Giza-inspired, request-local structural review of existing cognitive results.

The pyramid is an engineering analogy, not a physical or historical AI claim.
No inference, new execution authority, live telemetry, storage or scheduling.
"""
from __future__ import annotations

import hashlib
import json

from cognitive_coordination import reviewed_claim_state

MAX_REVIEW_BATCH = 3
ARCHITECTURE_VERSION = "giza-v1"


def _digest(value: object) -> str:
    return hashlib.sha256(json.dumps(
        value, ensure_ascii=True, sort_keys=True, separators=(",", ":"),
    ).encode("ascii")).hexdigest()


def _review_layers(plan: dict | None) -> dict:
    """Group a server-validated DAG by longest prerequisite depth.

    Batches are inspection units, not runnable jobs or measured resource caps.
    """
    if plan is None:
        return {"status": "not_supplied", "layers": [], "step_count": 0,
                "max_review_batch": MAX_REVIEW_BATCH, "peak_layer_width": 0,
                "dependency_order_verified": False, "parallel_execution_authorized": False}
    steps = {step["id"]: step for step in plan["plan"]["steps"]}
    levels: dict[str, int] = {}
    layers: list[list[str]] = []
    for step_id in plan["review_order"]:
        depth = max((levels[dep] + 1 for dep in steps[step_id]["depends_on"]), default=0)
        levels[step_id] = depth
        if depth == len(layers):
            layers.append([])
        layers[depth].append(step_id)
    return {
        "status": "structural_review_only",
        "plan_sha256": plan["plan_sha256"],
        "layers": [
            {"depth": depth, "review_batches": [
                ids[i:i + MAX_REVIEW_BATCH] for i in range(0, len(ids), MAX_REVIEW_BATCH)
            ]} for depth, ids in enumerate(layers)
        ],
        "step_count": len(steps),
        "max_review_batch": MAX_REVIEW_BATCH,
        "peak_layer_width": max(map(len, layers), default=0),
        "dependency_order_verified": True,
        "parallel_execution_authorized": False,
    }


def review_giza(*, coordination: dict, shared_plan: dict | None,
                simulation: dict | None, revisions: dict | None,
                experience: dict | None, execution: dict | None,
                network: dict, next_review: str, review_reasons: list[str]) -> dict:
    """Project existing reviewed results into a bounded structural summary.

    Inputs are internal outputs of the authenticated orchestrator, never caller
    supplied precomputed evidence. The report does not verify claims or promote
    a simulation, a literal check, or an execution observation to a fact.
    """
    evidence = coordination["interference"]
    missing, conflicting, uncertain, support, oppose = [], [], [], [], []
    for row in evidence:
        claim = row["claim_id"]
        state = reviewed_claim_state(row)
        if state == "missing_evidence":
            missing.append(claim)
        elif state == "conflicting_reports":
            conflicting.append(claim)
        elif state == "uncertain_reports":
            uncertain.append(claim)
        elif state == "supporting_reports":
            support.append(claim)
        elif state == "opposing_reports":
            oppose.append(claim)
        else:
            raise ValueError("Unexpected internal evidence disposition")
    missing_steps = [] if execution is None else [
        row["step_id"] for row in execution["items"]
        if row["disposition"] == "missing_observation"
    ]
    inconsistent_steps = [] if execution is None else [
        row["step_id"] for row in execution["items"]
        if row["disposition"] == "inconsistent_report"
    ]
    layers = _review_layers(shared_plan)
    regression_count = coordination["resistance"]["regression_candidate_count"]
    report = {
        "architecture_version": ARCHITECTURE_VERSION,
        "status": "review_only",
        "foundation": {
            "evidence_scope": "declared_claims_only" if evidence else "no_claims_supplied",
            "supporting_report_claims": support,
            "opposing_report_claims": oppose,
            "declared_source_families": sum(row["declared_source_family_count"] for row in evidence),
            "source_count_basis": "per_claim_not_globally_unique",
            "truth_verified": False,
            "independence_verified": False,
        },
        "void": {
            "missing_evidence_claims": missing,
            "conflicting_report_claims": conflicting,
            "uncertain_report_claims": uncertain,
            "execution_observation_scope": "not_supplied" if execution is None else
                "stale_declared_snapshot" if execution["stale"] else "declared_snapshot",
            "missing_step_observations": missing_steps,
            "inconsistent_step_observations": inconsistent_steps,
            "unassessed_optional_components": network["skipped_components"],
            "no_claims_does_not_establish_truth": True,
        },
        "compass": {
            "truth": "review_gaps" if missing or conflicting or uncertain or oppose else
                     "declared_reports_only" if evidence else "not_assessed",
            "logic": "review_regressions_or_inconsistencies" if regression_count or inconsistent_steps
                     or (revisions is not None and revisions["stop_reason"] == "regression")
                     else "bounded_checks_only",
            "ethics": "separate_action_review_required",
            "creativity": "lens_requested" if "creative" in coordination["polyphase"]["lenses"]
                          else "not_assessed",
            "semantic_quality_verified": False,
        },
        "load_distribution": layers,
        "tomography": {
            "active_review_components": network["active_components"],
            "skipped_review_components": network["skipped_components"],
            "graph_validations": network["plan_validations"],
            "graph_validation_reuses": network["plan_validation_reuses"],
            "unique_literal_comparisons": coordination["resistance"]["unique_comparisons"],
            "reused_literal_comparisons": coordination["resistance"]["reused_comparisons"],
            "regression_candidates": regression_count,
            "hypothetical_scenarios": len(simulation["scenarios"]) if simulation else 0,
            "remaining_literal_failures": len(revisions["remaining_failed_criteria"]) if revisions else None,
            "experience_pairs": experience["pair_count"] if experience else None,
            "basis": "request_local_review_counters_not_runtime_telemetry",
            "runtime_health_verified": False,
            "latency_or_cost_savings_measured": False,
        },
        "longevity": {
            "schema_version": 1,
            "model_independent_review": True,
            "reuse_scope": "request_only",
            "persistent_state_created": False,
            "migration_or_restore_verified": False,
        },
        "apex": {
            "next_review": next_review,
            "unresolved_review_reasons": list(review_reasons),
            "human_judgment_required": True,
            "authority": "none",
            "execution_authorized": False,
            "completion_verified": False,
        },
        "authority": "none",
        "execution_authorized": False,
        "additional_inference_authorized": False,
    }
    return {**report, "review_sha256": _digest(report)}
