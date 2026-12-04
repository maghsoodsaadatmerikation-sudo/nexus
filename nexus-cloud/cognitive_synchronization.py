"""Synchronize declared execution observations with an exact workflow plan.

No runner, live inspection, persistence, authorization or evidence attestation.
"""
from __future__ import annotations

import hashlib
import json
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from studio_workflow import Plan, review_plan


class StepObservation(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    step_id: str = Field(pattern=r"^[a-z][a-z0-9_-]{0,31}$")
    status: Literal["pending", "running", "succeeded", "failed", "cancelled"]


class ExecutionSnapshot(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    project_id: str = Field(pattern=r"^[a-z][a-z0-9_-]{0,63}$")
    run_id: str = Field(pattern=r"^[a-z][a-z0-9_-]{0,63}$")
    plan: Plan
    plan_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    observed_at_epoch: int = Field(ge=0, le=4102444800)
    max_age_seconds: int = Field(default=300, ge=1, le=3600)
    observations: list[StepObservation] = Field(max_length=12)


def review_snapshot(snapshot: ExecutionSnapshot, *, now_epoch: int,
                    simulation_plan_sha256: str | None = None) -> dict:
    return _review_snapshot_with_plan(
        snapshot, review_plan(snapshot.plan), now_epoch=now_epoch,
        simulation_plan_sha256=simulation_plan_sha256,
    )


def _review_snapshot_with_plan(snapshot: ExecutionSnapshot, plan: dict, *,
                               now_epoch: int,
                               simulation_plan_sha256: str | None = None) -> dict:
    """Check exact plan identity, freshness and declared dependency consistency."""
    if type(now_epoch) is not int or not 0 <= now_epoch <= 4102444800:
        raise ValueError("Invalid clock")
    if plan["plan"] != snapshot.plan.model_dump():
        raise ValueError("Reviewed snapshot plan mismatch")
    digest = plan["plan_sha256"]
    if digest != snapshot.plan_sha256 or (
        simulation_plan_sha256 is not None and digest != simulation_plan_sha256
    ):
        raise ValueError("Snapshot plan mismatch")
    if snapshot.observed_at_epoch > now_epoch:
        raise ValueError("Snapshot timestamp in future")
    order = plan["review_order"]
    steps = {step.id: step for step in snapshot.plan.steps}
    observed = {}
    for item in snapshot.observations:
        if item.step_id not in steps or item.step_id in observed:
            raise ValueError("Invalid step observation")
        observed[item.step_id] = item.status

    age = now_epoch - snapshot.observed_at_epoch
    stale = age > snapshot.max_age_seconds
    consistent_success = set()
    rows = []
    for step_id in order:
        status = observed.get(step_id, "missing")
        unresolved = [dep for dep in steps[step_id].depends_on
                      if dep not in consistent_success]
        if status in {"running", "succeeded"} and unresolved:
            disposition = "inconsistent_report"
        elif status == "succeeded":
            disposition = "reported_success"
            consistent_success.add(step_id)
        elif status == "missing":
            disposition = "missing_observation"
        else:
            disposition = "reported_" + status
        rows.append({"step_id": step_id, "reported_status": status,
                     "disposition": disposition, "unresolved_dependencies": unresolved})

    reasons = []
    if stale:
        reasons.append("review_stale_execution_snapshot")
    if any(row["disposition"] == "inconsistent_report" for row in rows):
        reasons.append("reconcile_execution_observations")
    if any(row["disposition"] != "reported_success" for row in rows):
        reasons.append("review_unfinished_or_unobserved_steps")
    canonical = json.dumps(snapshot.model_dump(), ensure_ascii=True,
                           sort_keys=True, separators=(",", ":")).encode("ascii")
    return {
        "schema_version": 1,
        "status": "review_only",
        "basis": "declared_snapshot_not_live_execution_evidence",
        "snapshot_sha256": hashlib.sha256(canonical).hexdigest(),
        "plan_sha256": digest,
        "project_id": snapshot.project_id,
        "run_id": snapshot.run_id,
        "age_seconds": age,
        "stale": stale,
        "items": rows,
        "review_reasons": reasons,
        "all_steps_reported_success": not stale and len(consistent_success) == len(order),
        "snapshot_origin_verified": False,
        "live_execution_verified": False,
        "completion_verified": False,
        "execution_authorized": False,
        "authority": "none",
    }
