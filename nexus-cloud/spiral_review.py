"""Deterministic, bounded review of supplied answer revisions.

Not a semantic fact checker, model caller, automatic editor or authority.
Only exact literal constraints are checked. No persistence or external I/O.
"""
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
MAX_CANDIDATES = 3
MAX_CRITERIA = 12


class Criterion(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^[a-z][a-z0-9_-]{0,31}$")
    kind: Literal["contains", "excludes"]
    literal: str = Field(min_length=1, max_length=200)


class Candidate(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^[a-z][a-z0-9_-]{0,31}$")
    text: str = Field(min_length=1, max_length=8000)


class SpiralRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    criteria: list[Criterion] = Field(min_length=1, max_length=MAX_CRITERIA)
    candidates: list[Candidate] = Field(min_length=1, max_length=MAX_CANDIDATES)


def _digest(value: object) -> str:
    return hashlib.sha256(json.dumps(
        value, ensure_ascii=True, sort_keys=True, separators=(",", ":")
    ).encode("ascii")).hexdigest()


def review_revisions(proposal: SpiralRequest) -> dict:
    """Stop at a regression, plateau, satisfied constraints or candidate limit."""
    criteria = proposal.criteria
    candidates = proposal.candidates
    if len({c.id for c in criteria}) != len(criteria):
        raise ValueError("Duplicate criterion")
    if len({c.id for c in candidates}) != len(candidates):
        raise ValueError("Duplicate candidate")
    contains = {c.literal for c in criteria if c.kind == "contains"}
    excludes = {c.literal for c in criteria if c.kind == "excludes"}
    if contains & excludes:
        raise ValueError("Contradictory literal constraints")
    for value in [*(c.literal for c in criteria), *(c.text for c in candidates)]:
        if not value.strip() or any(0xD800 <= ord(ch) <= 0xDFFF for ch in value):
            raise ValueError("Invalid text")

    def defects(candidate: Candidate) -> set[str]:
        return {c.id for c in criteria
                if (c.literal in candidate.text) != (c.kind == "contains")}

    def ordered(ids: set[str]) -> list[str]:
        return [c.id for c in criteria if c.id in ids]

    baseline = candidates[0]
    best = baseline
    remaining = defects(best)
    items = [{"candidate_id": best.id, "disposition": "baseline",
              "failed_criteria": ordered(remaining),
              "resolved_criteria": [], "new_failed_criteria": []}]
    stop = "all_literal_checks_satisfied" if not remaining else "candidate_limit"
    for candidate in candidates[1:]:
        if not remaining:
            break
        failed = defects(candidate)
        resolved = remaining - failed
        introduced = failed - remaining
        if introduced:
            disposition = "regression"
            stop = "regression"
        elif not resolved:
            disposition = "no_progress"
            stop = "no_progress"
        else:
            disposition = "strict_improvement"
        items.append({"candidate_id": candidate.id, "disposition": disposition,
                      "failed_criteria": ordered(failed),
                      "resolved_criteria": ordered(resolved),
                      "new_failed_criteria": ordered(introduced)})
        if disposition != "strict_improvement":
            break
        best, remaining = candidate, failed
        if not remaining:
            stop = "all_literal_checks_satisfied"
            break

    return {
        "schema_version": 1,
        "review_sha256": _digest(proposal.model_dump()),
        "status": "review_only",
        "basis": "exact_literal_checks_not_semantic_quality",
        "best_observed_candidate_id": best.id,
        "remaining_failed_criteria": ordered(remaining),
        "stop_reason": stop,
        "items": items,
        "unreviewed_candidate_ids": [c.id for c in candidates[len(items):]],
        "automatic_application": False,
        "semantic_correctness_verified": False,
        "independent_verification": False,
        "execution_authorized": False,
        "authority": "none",
    }


def register(app):
    @app.post("/studio/api/answer/review")
    async def answer_review(request: Request):
        operator_auth(request)
        body = await read_bounded_body(
            request, max_bytes=65536, timeout_seconds=10.0,
            too_large_detail="Answer review too large",
            timeout_detail="Answer review timed out", timeout_status=408,
        )
        try:
            proposal = SpiralRequest.model_validate_json(body)
            result = review_revisions(proposal)
        except (ValidationError, ValueError):
            raise HTTPException(422, "Invalid answer review", headers=NO_STORE) from None
        return JSONResponse(result, headers=NO_STORE)
