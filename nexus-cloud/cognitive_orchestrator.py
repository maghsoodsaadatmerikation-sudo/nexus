"""One bounded cognitive review pipeline; no inference, execution or persistence."""
from __future__ import annotations

import hashlib
import json
import time

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from cognitive_coordination import CoordinationRequest, coordinate, configured_routes
from cognitive_resonance import RULESET_DIGEST, plan_for_request
from model_route_advice import Route
from experiential_review import ExperienceRequest, review_experience
from cognitive_synchronization import ExecutionSnapshot, _review_snapshot_with_plan
from giza_architecture import review_giza
from giza_integrity import IntegrityRequest, review_integrity
from giza_reconstruction import ReconstructionRequest, review_reconstruction
from spiral_review import SpiralRequest, review_revisions
from studio_workflow import SimulationRequest, review_plan, _simulate_reviewed_workflow
from studio_connections import operator_auth
from transport_bounds import read_bounded_body

NO_STORE = {"Cache-Control": "no-store"}


class OrchestrationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    request_text: str = Field(min_length=1, max_length=24000)
    coordination: CoordinationRequest
    simulation: SimulationRequest | None = None
    revisions: SpiralRequest | None = None
    experience: ExperienceRequest | None = None
    execution: ExecutionSnapshot | None = None
    integrity: IntegrityRequest | None = None
    reconstruction: ReconstructionRequest | None = None


def _digest(value: object) -> str:
    return hashlib.sha256(json.dumps(
        value, ensure_ascii=True, sort_keys=True, separators=(",", ":")
    ).encode("ascii")).hexdigest()


def orchestrate(proposal: OrchestrationRequest, routes: tuple[Route, ...], *,
                now_epoch: int) -> dict:
    """Combine declared reviews, without treating them as one evidence source.

    A simulation is conditional; an answer review checks literals only.
    Neither establishes actual quality, execution readiness or a permission.
    """
    if not proposal.request_text.strip() or any(
        0xD800 <= ord(ch) <= 0xDFFF for ch in proposal.request_text
    ):
        raise ValueError("Invalid request text")

    resonance = plan_for_request(proposal.request_text)
    coordination = coordinate(proposal.coordination, routes, now_epoch=now_epoch)
    # One request-local graph review when either workflow subsystem needs it.
    # Structural equality is checked before reuse; no external review object
    # or previous request's result can be injected into this path.
    shared_plan = None
    if proposal.simulation is not None and proposal.execution is not None:
        if proposal.simulation.plan.model_dump() != proposal.execution.plan.model_dump():
            raise ValueError("Simulation and execution plans differ")
    if proposal.simulation is not None:
        shared_plan = review_plan(proposal.simulation.plan)
    elif proposal.execution is not None:
        shared_plan = review_plan(proposal.execution.plan)
    simulation = (_simulate_reviewed_workflow(proposal.simulation, shared_plan)
                  if proposal.simulation is not None else None)
    revisions = (review_revisions(proposal.revisions)
                 if proposal.revisions is not None else None)

    experience = (review_experience(proposal.experience)
                  if proposal.experience is not None else None)
    execution = (_review_snapshot_with_plan(
        proposal.execution, shared_plan, now_epoch=now_epoch,
        simulation_plan_sha256=simulation["plan_sha256"] if simulation else None,
    ) if proposal.execution is not None else None)
    integrity = (review_integrity(proposal.integrity, coordination["interference"])
                 if proposal.integrity is not None else None)
    if proposal.reconstruction is not None and integrity is None:
        raise ValueError("Reconstruction requires a reviewed claim graph")
    reconstruction = (review_reconstruction(
        proposal.reconstruction, claims=proposal.coordination.claims,
        current_evidence=proposal.coordination.evidence, graph=proposal.integrity,
        integrity=integrity,
    ) if proposal.reconstruction is not None else None)
    reasons = list(coordination["silence"]["review_reasons"])
    if reconstruction is not None and reconstruction["targeted_review_order"]:
        reasons.append("review_changed_claim_evidence")
    if integrity is not None and integrity["affected_claims"]:
        reasons.append("review_claim_prerequisite_gaps")
    if integrity is not None and integrity["direct_review_claims"]:
        reasons.append("review_direct_claim_evidence")
    if execution is not None:
        reasons.extend(execution["review_reasons"])
    if experience is not None:
        reasons.append("review_experience_candidate" if
                       experience["disposition"] == "candidate_for_human_review"
                       else "review_insufficient_experience_support")
    if simulation is not None and any(
        case["dependency_blocked_steps"] for case in simulation["scenarios"]
    ):
        reasons.append("review_hypothetical_dependency_failures")
    if revisions is not None:
        if revisions["stop_reason"] in {"regression", "no_progress"}:
            reasons.append("stop_revision_" + revisions["stop_reason"])
        if revisions["remaining_failed_criteria"]:
            reasons.append("review_remaining_literal_failures")
    # Keep a deterministic priority without making a claim of overall success.
    if "reconcile_conflicting_reports" in reasons:
        next_review = "reconcile_evidence"
    elif "deadline_elapsed" in reasons or "not_before_pending" in reasons:
        next_review = "review_time_window"
    elif "review_stale_execution_snapshot" in reasons:
        next_review = "refresh_execution_snapshot"
    elif "reconcile_execution_observations" in reasons:
        next_review = "reconcile_execution_observations"
    elif "review_regression_candidates" in reasons or "stop_revision_regression" in reasons:
        next_review = "review_regressions"
    elif "review_claim_prerequisite_gaps" in reasons:
        next_review = "review_claim_dependencies"
    elif "review_changed_claim_evidence" in reasons:
        next_review = "review_targeted_reconstruction"
    elif reasons:
        next_review = "review_unresolved_conditions"
    else:
        next_review = "manual_final_review"

    network = {
        "active_components": ["resonance", "coordination"] + [
            name for name, result in (
                ("simulation", simulation), ("revisions", revisions),
                ("experience", experience), ("execution", execution),
            ) if result is not None
        ],
        "skipped_components": [
            name for name, result in (
                ("simulation", simulation), ("revisions", revisions),
                ("experience", experience), ("execution", execution),
            ) if result is None
        ],
        "plan_validations": int(shared_plan is not None),
        "plan_validation_reuses": int(simulation is not None and execution is not None),
        "reuse_scope": "request_only",
        "automatic_learning": False,
        "additional_inference_authorized": False,
    }
    if integrity is not None:
        network["active_components"].append("integrity")
    if reconstruction is not None:
        network["active_components"].append("reconstruction")
    giza = review_giza(
        coordination=coordination, shared_plan=shared_plan, simulation=simulation,
        revisions=revisions, experience=experience, execution=execution,
        network=network, next_review=next_review, review_reasons=reasons,
    )
    # Bind every review to the same complete request and evaluated route
    # capabilities/time, not to an asserted source, identity or approval.
    receipt = {
        "proposal_sha256": _digest(proposal.model_dump()),
        "ruleset_sha256": RULESET_DIGEST,
        "route_capabilities_sha256": coordination["route_capabilities_sha256"],
        "evaluated_at_epoch": now_epoch,
        "simulation_sha256": simulation["simulation_sha256"] if simulation else None,
        "revision_review_sha256": revisions["review_sha256"] if revisions else None,
        "experience_sha256": experience["experience_sha256"] if experience else None,
        "execution_snapshot_sha256": execution["snapshot_sha256"] if execution else None,
        "giza_review_sha256": giza["review_sha256"],
        "integrity_review_sha256": integrity["review_sha256"] if integrity else None,
        "reconstruction_review_sha256": reconstruction["review_sha256"] if reconstruction else None,
    }
    return {
        "schema_version": 1,
        "status": "review_only",
        "receipt": receipt,
        "receipt_sha256": _digest(receipt),
        "resonance": {"profiles": list(resonance.profiles), "depth": resonance.depth,
                      "depth_basis": resonance.depth_basis,
                      "equilibrium_hints": list(resonance.equilibrium_hints),
                      "semantic_intent_verified": False},
        "coordination": coordination,
        "simulation": simulation,
        "revisions": revisions,
        "experience": experience,
        "execution": execution,
        "network": network,
        "giza": giza,
        "integrity": integrity,
        "reconstruction": reconstruction,
        "next_review": next_review,
        "review_reasons": reasons,
        "authority": "none",
        "execution_authorized": False,
        "execution_attempted": False,
        "completion_verified": False,
        "semantic_quality_verified": False,
        "additional_inference_authorized": False,
        "automatic_application": False,
    }


def register(app):
    @app.post("/studio/api/cognitive/orchestrate")
    async def cognitive_orchestrate(request: Request):
        operator_auth(request)
        body = await read_bounded_body(
            request, max_bytes=65536, timeout_seconds=10.0,
            too_large_detail="Orchestration proposal too large",
            timeout_detail="Orchestration proposal timed out", timeout_status=408,
        )
        try:
            proposal = OrchestrationRequest.model_validate_json(body)
            result = orchestrate(proposal, configured_routes(), now_epoch=int(time.time()))
        except (ValidationError, ValueError):
            raise HTTPException(422, "Invalid orchestration proposal", headers=NO_STORE) from None
        return JSONResponse(result, headers=NO_STORE)
