"""Synthetic integration checks for the unified cognitive review."""
import json

import pytest
from fastapi.testclient import TestClient

import main
import cognitive_orchestrator as engine
from model_route_advice import Route

NOW = 1_800_000_000
ROUTES = (Route("primary"),)


def proposal():
    return {
        "request_text": "Compare options, self-critique, step by step. PRIVATE_SENTINEL",
        "coordination": {
            "task": "complex", "timing": "now", "effect": "local_compute",
            "budget_state": "available", "progress": "new",
            "claims": ["quality"],
            "evidence": [
                {"id": "e1", "claim_id": "quality", "source_family": "a", "stance": "support"},
                {"id": "e2", "claim_id": "quality", "source_family": "b", "stance": "oppose"},
            ],
        },
        "simulation": {
            "plan": {"goal": "Review release", "steps": [
                {"id": "build", "tool": "code", "description": "Review build"},
                {"id": "publish", "tool": "connector", "description": "Review release",
                 "depends_on": ["build"]},
            ]},
            "scenarios": [{"id": "failure", "assumed_failed_steps": ["build"]}],
        },
        "revisions": {
            "criteria": [{"id": "a", "kind": "contains", "literal": "Alpha"},
                         {"id": "b", "kind": "contains", "literal": "Beta"}],
            "candidates": [{"id": "first", "text": "Alpha"},
                           {"id": "second", "text": "Beta"}],
        },
    }


def review(value=None, routes=ROUTES, now=NOW):
    return engine.orchestrate(engine.OrchestrationRequest.model_validate(
        proposal() if value is None else value), routes, now_epoch=now)


def test_integrates_four_engines_without_inventing_authority():
    result = review()
    assert result["resonance"]["profiles"] == ["critique", "analysis"]
    assert result["resonance"]["depth"] == "deep"
    assert result["coordination"]["polyphase"]["lenses"] == ["analytic", "creative", "critical"]
    assert result["coordination"]["interference"][0]["disposition"] == "conflicting_reports"
    assert result["simulation"]["scenarios"][0]["dependency_blocked_steps"] == ["publish"]
    assert result["revisions"]["stop_reason"] == "regression"
    assert result["next_review"] == "reconcile_evidence"
    assert "review_hypothetical_dependency_failures" in result["review_reasons"]
    assert "stop_revision_regression" in result["review_reasons"]
    for flag in ("execution_authorized", "execution_attempted", "completion_verified",
                 "semantic_quality_verified", "additional_inference_authorized",
                 "automatic_application"):
        assert result[flag] is False
    assert result["authority"] == "none"
    assert "PRIVATE_SENTINEL" not in json.dumps(result)
    assert "Alpha" not in json.dumps(result)


def test_receipt_binds_request_and_evaluated_context():
    a = review()
    assert a == review()
    value = proposal()
    value["request_text"] += " changed"
    assert a["receipt_sha256"] != review(value)["receipt_sha256"]
    assert a["receipt_sha256"] != review(now=NOW + 1)["receipt_sha256"]
    assert a["receipt_sha256"] != review(routes=())["receipt_sha256"]
    assert a["receipt"]["simulation_sha256"] == a["simulation"]["simulation_sha256"]
    assert a["receipt"]["revision_review_sha256"] == a["revisions"]["review_sha256"]


def test_optional_engines_and_priority():
    value = proposal()
    value.pop("simulation")
    value.pop("revisions")
    value["coordination"]["claims"] = []
    value["coordination"]["evidence"] = []
    result = review(value)
    assert result["simulation"] is result["revisions"] is None
    assert result["next_review"] == "manual_final_review"
    assert result["completion_verified"] is False
    value["coordination"]["deadline_epoch"] = NOW - 1
    assert review(value)["next_review"] == "review_time_window"


@pytest.mark.parametrize("kind", ["invalid_plan", "invalid_revision", "blank_text", "execute"])
def test_invalid_component_rejects_complete_proposal(kind):
    value = proposal()
    if kind == "invalid_plan":
        value["simulation"]["scenarios"][0]["assumed_failed_steps"] = ["missing"]
    elif kind == "invalid_revision":
        value["revisions"]["criteria"][1]["id"] = "a"
    elif kind == "blank_text":
        value["request_text"] = " "
    else:
        value["execute"] = True
    with pytest.raises(ValueError):
        review(value)


def test_registered_endpoint_auth_limits_and_one_catalog_snapshot(monkeypatch):
    token = "test-token-" + "x" * 40
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", token)
    calls = []

    def routes():
        calls.append("snapshot")
        return ROUTES

    monkeypatch.setattr(engine, "configured_routes", routes)
    with TestClient(main.app) as client:
        url = "/studio/api/cognitive/orchestrate"
        headers = {"Authorization": "Bearer " + token}
        assert client.post(url, json=proposal()).status_code == 401
        assert calls == []
        result = client.post(url, json=proposal(), headers=headers)
        assert result.status_code == 200
        assert result.headers["cache-control"] == "no-store"
        assert result.json()["execution_authorized"] is False
        assert calls == ["snapshot"]
        assert client.post(url, content=b"x" * 65537, headers=headers).status_code == 413
        assert calls == ["snapshot"]
