"""Bounded, review-only workflow validation. Never invokes tools."""
from __future__ import annotations

import hashlib
import json
from typing import Literal

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from studio_connections import operator_auth
from transport_bounds import read_bounded_body

NO_STORE = {"Cache-Control": "no-store"}
# These are proposed categories, not executable dispatch identifiers.
Tool = Literal["research", "analysis", "writing", "code", "connector", "human_review"]
BOUNDARIES = {
    "research": "Separate source and network review required.",
    "analysis": "Separate input and analysis review required.",
    "writing": "Review draft before export or transmission.",
    "code": "Separate exact-code and sandbox approval required.",
    "connector": "Separate target, operation and permission approval required.",
    "human_review": "Only a human may record the decision.",
}


class Step(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^[a-z][a-z0-9_-]{0,31}$")
    tool: Tool
    description: str = Field(min_length=1, max_length=500)
    depends_on: list[str] = Field(default_factory=list, max_length=12)


class Plan(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    goal: str = Field(min_length=1, max_length=1000)
    steps: list[Step] = Field(min_length=1, max_length=12)


def plan_digest(plan: Plan) -> str:
    """Bind the plan bytes only. The caller must still validate its dependencies."""
    canonical = json.dumps(plan.model_dump(), sort_keys=True, ensure_ascii=True,
                           separators=(",", ":")).encode("ascii")
    return hashlib.sha256(canonical).hexdigest()


def review_plan(plan: Plan) -> dict:
    """Reject ambiguous dependencies and return a deterministic review order."""
    ids = [step.id for step in plan.steps]
    if len(set(ids)) != len(ids):
        raise ValueError("Duplicate step identifiers")
    for value in [plan.goal, *(s.description for s in plan.steps)]:
        if not value.strip() or any(0xD800 <= ord(c) <= 0xDFFF for c in value):
            raise ValueError("Invalid plan text")
    known = set(ids)
    for step in plan.steps:
        deps = step.depends_on
        if len(set(deps)) != len(deps) or step.id in deps or not set(deps) <= known:
            raise ValueError("Invalid step dependencies")
    order = []
    completed = set()
    while len(order) < len(ids):
        ready = next((s for s in plan.steps
                      if s.id not in completed and set(s.depends_on) <= completed), None)
        if ready is None:
            raise ValueError("Cyclic workflow dependencies")
        order.append(ready.id)
        completed.add(ready.id)
    return {
        "schema_version": 1,
        "plan_sha256": plan_digest(plan),
        "plan": plan.model_dump(),
        "review_order": order,
        "boundaries": {s.id: BOUNDARIES[s.tool] for s in plan.steps},
        "status": "review_only",
        "execution_authorized": False,
    }


class Scenario(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^[a-z][a-z0-9_-]{0,31}$")
    assumed_failed_steps: list[str] = Field(min_length=1, max_length=12)


class SimulationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    plan: Plan
    scenarios: list[Scenario] = Field(min_length=1, max_length=12)


def simulate_workflow(request: SimulationRequest) -> dict:
    return _simulate_reviewed_workflow(request, review_plan(request.plan))


def _simulate_reviewed_workflow(request: SimulationRequest, reviewed: dict) -> dict:
    """Propagate hypothetical failures in a validated dependency graph.

    A deterministic counterfactual, not an execution forecast. A step without
    a blocked dependency is only structurally unaffected, never proven safe.
    """
    if reviewed["plan"] != request.plan.model_dump():
        raise ValueError("Reviewed simulation plan mismatch")
    order = reviewed["review_order"]
    steps = {step.id: step for step in request.plan.steps}
    seen = set()
    outcomes = []
    for scenario in request.scenarios:
        failed = set(scenario.assumed_failed_steps)
        if (scenario.id in seen or len(failed) != len(scenario.assumed_failed_steps)
                or not failed <= steps.keys()):
            raise ValueError("Invalid simulation scenario")
        seen.add(scenario.id)
        blocked = set()
        items = []
        for step_id in order:
            step = steps[step_id]
            prerequisites = [dep for dep in step.depends_on if dep in failed or dep in blocked]
            if step_id in failed:
                state = "assumed_failed"
            elif prerequisites:
                state = "dependency_blocked"
                blocked.add(step_id)
            else:
                state = "structurally_unaffected"
            items.append({
                "step_id": step_id, "state": state,
                "affected_dependencies": prerequisites,
                "review_boundary": BOUNDARIES[step.tool],
            })
        outcomes.append({
            "scenario_id": scenario.id,
            "assumed_failed_steps": [step_id for step_id in order if step_id in failed],
            "dependency_blocked_steps": [step_id for step_id in order if step_id in blocked],
            "structurally_unaffected_steps": [
                step_id for step_id in order if step_id not in failed and step_id not in blocked
            ],
            "items": items,
        })
    # Bind evidence to the exact validated plan and the complete assumption set.
    canonical = json.dumps(request.model_dump(), sort_keys=True, ensure_ascii=True,
                           separators=(",", ":")).encode("ascii")
    return {
        "schema_version": 1,
        "plan_sha256": reviewed["plan_sha256"],
        "simulation_sha256": hashlib.sha256(canonical).hexdigest(),
        "status": "hypothetical_review_only",
        "scenarios": outcomes,
        "execution_authorized": False,
        "execution_attempted": False,
        "completion_verified": False,
        "probabilities_estimated": False,
        "real_world_outcomes_verified": False,
        "reversibility_verified": False,
        "authority": "none",
    }

def register(app):
    @app.post("/studio/api/workflow/review")
    async def workflow_review(request: Request):
        operator_auth(request)
        body = await read_bounded_body(
            request, max_bytes=32768, timeout_seconds=10.0,
            too_large_detail="Workflow proposal too large",
            timeout_detail="Workflow proposal timed out", timeout_status=408,
        )
        try:
            plan = Plan.model_validate_json(body)
            result = review_plan(plan)
        except (ValidationError, ValueError):
            # Never reflect arbitrary user content in an error.
            raise HTTPException(422, "Invalid workflow proposal", headers=NO_STORE) from None
        return JSONResponse(result, headers=NO_STORE)


    @app.post("/studio/api/workflow/simulate")
    async def workflow_simulate(request: Request):
        operator_auth(request)
        body = await read_bounded_body(
            request, max_bytes=32768, timeout_seconds=10.0,
            too_large_detail="Simulation proposal too large",
            timeout_detail="Simulation proposal timed out", timeout_status=408,
        )
        try:
            proposal = SimulationRequest.model_validate_json(body)
            result = simulate_workflow(proposal)
        except (ValidationError, ValueError):
            raise HTTPException(422, "Invalid simulation proposal", headers=NO_STORE) from None
        return JSONResponse(result, headers=NO_STORE)
