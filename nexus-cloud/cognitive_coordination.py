"""Tesla-inspired coordination: bounded review, not authority or execution.

No provider requests, scheduler, disk, global cache, or automatic learning.
Evidence and case observations are caller declarations, not authenticated facts.
"""
from __future__ import annotations

from collections import defaultdict
import hashlib
import json
import time
from typing import Annotated, Literal

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from model_route_advice import Needs, Route, recommend
from studio_connections import operator_auth
from transport_bounds import read_bounded_body

NO_STORE = {"Cache-Control": "no-store"}
Identifier = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_-]{0,31}$")]
Slot = Literal["primary", "secondary", "tertiary"]
Mode = Literal["standard", "thinking", "non-thinking"]

# This is also used in the fixed single-call chat policy. The phases
# are complementary lenses within one answer, not independent model votes.
POLYPHASE_GUIDANCE = (
    "For complex tasks, coordinate analytic, creative and critical perspectives "
    "as appropriate. Preserve strong evidence, expose conflicting accounts and "
    "do not count repeated claims from one origin as independent support. "
    "Resolve prerequisites before dependent conclusions. Distinguish missing evidence "
    "from evidence against a claim. Use relevant context, avoid redundant work, and do not invent facts, "
    "scheduling, permissions, tool execution, or a successful result. "
    "For simple requests respond directly; stop refining when no concrete "
    "defect can be resolved within the reviewed budget."
)

PHASES = {
    "routine": ("direct",),
    "analysis": ("analytic", "critical"),
    "creative": ("creative", "critical"),
    "complex": ("analytic", "creative", "critical"),
}


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Evidence(Strict):
    id: Identifier
    claim_id: Identifier
    source_family: Identifier
    stance: Literal["support", "oppose", "uncertain"]


class RegressionCase(Strict):
    id: Identifier
    expected: str = Field(max_length=1000)
    observed: str = Field(max_length=1000)


class CoordinationRequest(Strict):
    task: Literal["routine", "analysis", "creative", "complex"]
    timing: Literal["now", "staged", "external_condition"]
    not_before_epoch: int | None = Field(default=None, ge=0, le=4102444800)
    deadline_epoch: int | None = Field(default=None, ge=0, le=4102444800)
    effect: Literal["local_read", "local_compute", "network_read",
                    "external_write", "destructive", "spending", "human_review", "unknown"]
    claims: list[Identifier] = Field(default_factory=list, max_length=12)
    evidence: list[Evidence] = Field(default_factory=list, max_length=36)
    regression_cases: list[RegressionCase] = Field(default_factory=list, max_length=12)
    mode: Mode = "standard"
    preferred_slot: Slot = "primary"
    streaming: bool = False
    on_device_only: bool = False
    budget_state: Literal["available", "exhausted", "unknown"] = "unknown"
    progress: Literal["new", "improving", "unchanged", "regressed", "unknown"] = "unknown"


def _unique(values: list[str]) -> None:
    if len(set(values)) != len(values):
        raise ValueError("Duplicate identifier")


def _fingerprint(value: object) -> str:
    return hashlib.sha256(json.dumps(
        value, ensure_ascii=True, sort_keys=True, separators=(",", ":")
    ).encode("ascii")).hexdigest()


def review_interference(claims: list[str], evidence: list[Evidence]) -> list[dict]:
    """Group declared common origins before summarizing; never estimate truth."""
    _unique(claims)
    _unique([e.id for e in evidence])
    grouped: dict[str, dict[str, set[str]]] = {
        claim: defaultdict(set) for claim in claims
    }
    for e in evidence:
        if e.claim_id not in grouped:
            raise ValueError("Unknown claim")
        grouped[e.claim_id][e.source_family].add(e.stance)
    results = []
    for claim, families in grouped.items():
        dispositions = {key: 0 for key in ("support", "oppose", "mixed", "uncertain")}
        for stances in families.values():
            if len(stances) == 1:
                dispositions[next(iter(stances))] += 1
            else:
                dispositions["mixed"] += 1
        all_stances = set().union(*families.values()) if families else set()
        if {"support", "oppose"} <= all_stances:
            state = "conflicting_reports"
        elif not all_stances or "uncertain" in all_stances:
            state = "insufficient_or_uncertain_reports"
        else:
            state = "supporting_reports" if "support" in all_stances else "opposing_reports"
        results.append({
            "claim_id": claim,
            "disposition": state,
            "declared_source_family_count": len(families),
            "family_dispositions": dispositions,
            "independence_verified": False,
            "truth_verified": False,
        })
    return results


def reviewed_claim_state(row: dict) -> str:
    """Shared classification of server-computed declared evidence, not truth."""
    state = row["disposition"]
    if row["declared_source_family_count"] == 0:
        if state != "insufficient_or_uncertain_reports":
            raise ValueError("Inconsistent internal evidence summary")
        return "missing_evidence"
    if state == "insufficient_or_uncertain_reports":
        return "uncertain_reports"
    if state in {"supporting_reports", "opposing_reports", "conflicting_reports"}:
        return state
    raise ValueError("Unknown internal evidence disposition")


def review_resistance(cases: list[RegressionCase]) -> dict:
    """Compare exact supplied observations with expected values.

    A request-local capacitor memoizes identical pure comparisons only. Its
    cache is destroyed at return, never shared across requests or identities.
    """
    _unique([c.id for c in cases])
    if any(0xD800 <= ord(ch) <= 0xDFFF for case in cases
           for value in (case.expected, case.observed) for ch in value):
        raise ValueError("Invalid comparison text")
    memo: dict[tuple[str, str], bool] = {}
    reused = 0
    findings = []
    for case in cases:
        key = (case.expected, case.observed)
        if key in memo:
            reused += 1
        else:
            memo[key] = case.expected == case.observed
        findings.append({
            "case_id": case.id,
            "disposition": "declared_values_match" if memo[key] else "regression_candidate",
        })
    return {
        "cases": findings,
        "regression_candidate_count": sum(
            c["disposition"] == "regression_candidate" for c in findings
        ),
        "unique_comparisons": len(memo),
        "reused_comparisons": reused,
        "cache_scope": "request_only",
        "observations_authenticated": False,
        "automatic_learning": False,
    }


def review_temporal(proposal: CoordinationRequest, now_epoch: int) -> dict:
    """Classify a declared UTC time window; never schedule a task or observe a trigger."""
    if type(now_epoch) is not int or not 0 <= now_epoch <= 4102444800:
        raise ValueError("Invalid clock")
    start, deadline = proposal.not_before_epoch, proposal.deadline_epoch
    if start is not None and deadline is not None and start > deadline:
        raise ValueError("Invalid time window")
    if deadline is not None and now_epoch > deadline:
        state = "deadline_elapsed"
    elif start is not None and now_epoch < start:
        state = "not_before_pending"
    elif proposal.timing == "external_condition":
        state = "external_condition_unverified"
    elif proposal.timing == "staged":
        state = "review_step_dependencies"
    else:
        state = "review_current_request"
    return {"review": state, "evaluated_at_epoch": now_epoch,
            "scheduled": False, "trigger_verified": False}


def coordinate(proposal: CoordinationRequest, routes: tuple[Route, ...], *,
               now_epoch: int) -> dict:
    """Advisory coordination only, even when supplied metadata is favorable."""
    temporal = review_temporal(proposal, now_epoch)
    evidence = review_interference(proposal.claims, proposal.evidence)
    resistance = review_resistance(proposal.regression_cases)
    mesh = recommend(routes, Needs(
        mode=proposal.mode, streaming=proposal.streaming,
        preferred_slot=proposal.preferred_slot, on_device_only=proposal.on_device_only,
    ))
    reasons = []
    if any(c["disposition"] == "conflicting_reports" for c in evidence):
        reasons.append("reconcile_conflicting_reports")
    if any(c["disposition"] == "insufficient_or_uncertain_reports" for c in evidence):
        reasons.append("review_missing_or_uncertain_evidence")
    if any(c["disposition"] == "opposing_reports" for c in evidence):
        reasons.append("review_opposing_reports")
    if resistance["regression_candidate_count"]:
        reasons.append("review_regression_candidates")
    if proposal.progress in {"unchanged", "regressed"}:
        reasons.append("stop_unproductive_refinement")
    if proposal.budget_state != "available":
        reasons.append("do_not_assume_inference_budget")
    if mesh["suggested_slot"] is None:
        reasons.append("no_compatible_cloud_advice")
    if proposal.effect not in {"local_read", "local_compute"}:
        reasons.append("separate_exact_action_review_required")
    if proposal.timing == "external_condition":
        reasons.append("external_condition_not_observed")
    if temporal["review"] in {"deadline_elapsed", "not_before_pending"}:
        reasons.append(temporal["review"])
    return {
        "schema_version": 1,
        "proposal_sha256": _fingerprint(proposal.model_dump()),
        "route_capabilities_sha256": _fingerprint([
            {"slot": route.slot, "streaming": route.streaming, "modes": route.modes}
            for route in routes
        ]),
        "status": "review_only",
        "polyphase": {"lenses": list(PHASES[proposal.task]),
                      "independent_model_runs": False},
        "interference": evidence,
        "resistance": resistance,
        "mesh": mesh,
        "temporal": temporal,
        "silence": {"review_reasons": reasons, "additional_inference_authorized": False},
        "selective_signal": {"effect": proposal.effect, "separate_review_required": True,
                             "execution_authorized": False},
        "homeostasis": {"authority": "none", "automatic_dispatch": False,
                        "automatic_failover": False, "automatic_learning": False,
                        "billing_verified": False, "cost_increase_authorized": False,
                        "external_actions_executed": False, "persistence": False},
        "authority": "none",
        "execution_authorized": False,
    }


def configured_routes() -> tuple[Route, ...]:
    """One server-owned snapshot; no provider request or secret in result."""
    from studio_model import read_model_catalog
    catalog = read_model_catalog()
    return tuple(Route(
        slot=slot, streaming=config.streaming,
        modes=("standard", "thinking", "non-thinking")
        if config.adapter == "deepseek" else ("standard",),
    ) for slot, config in catalog.items())


def register(app):
    @app.post("/studio/api/cognitive/coordinate")
    async def cognitive_coordinate(request: Request):
        operator_auth(request)
        body = await read_bounded_body(
            request, max_bytes=65536, timeout_seconds=10.0,
            too_large_detail="Coordination proposal too large",
            timeout_detail="Coordination proposal timed out", timeout_status=408,
        )
        try:
            proposal = CoordinationRequest.model_validate_json(body)
            # Server configuration, never a caller-declared route catalog.
            # Import lazily to avoid a cycle with the shared chat policy.
            result = coordinate(proposal, configured_routes(), now_epoch=int(time.time()))
        except (ValidationError, ValueError):
            raise HTTPException(422, "Invalid coordination proposal", headers=NO_STORE) from None
        return JSONResponse(result, headers=NO_STORE)
