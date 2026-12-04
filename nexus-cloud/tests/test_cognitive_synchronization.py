"""Synthetic synchronization tests; no live observations or provider calls."""
import json
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

import main
import cognitive_orchestrator as engine
from cognitive_synchronization import ExecutionSnapshot, review_snapshot
from model_route_advice import Route
from studio_workflow import Plan, review_plan

NOW = 1_800_000_000


def snapshot():
    plan = {"goal": "Review fictional release", "steps": [
        {"id": "build", "tool": "code", "description": "Review build"},
        {"id": "check", "tool": "code", "description": "Review checks",
         "depends_on": ["build"]},
        {"id": "publish", "tool": "connector", "description": "Review publication",
         "depends_on": ["check"]},
        {"id": "notes", "tool": "writing", "description": "Review notes"},
    ]}
    return {
        "project_id": "fictional", "run_id": "run-one", "plan": plan,
        "plan_sha256": review_plan(Plan.model_validate(plan))["plan_sha256"],
        "observed_at_epoch": NOW - 10,
        "observations": [
            {"step_id": step["id"], "status": "succeeded"} for step in plan["steps"]
        ],
    }


def review(value=None, **kwargs):
    return review_snapshot(ExecutionSnapshot.model_validate(
        snapshot() if value is None else value), now_epoch=NOW, **kwargs)


def request_body():
    return {
        "request_text": "Review this fictional execution",
        "coordination": {"task": "analysis", "timing": "now", "effect": "local_compute",
                         "budget_state": "available", "progress": "new"},
        "execution": snapshot(),
    }


def integrated(body):
    return engine.orchestrate(engine.OrchestrationRequest.model_validate(body),
                              (Route("primary"),), now_epoch=NOW)


def test_current_consistent_reports_are_not_verified_completion():
    result = review()
    assert result["all_steps_reported_success"] is True
    assert result["stale"] is False
    assert result["review_reasons"] == []
    assert result["age_seconds"] == 10
    for key in ("snapshot_origin_verified", "live_execution_verified",
                "completion_verified", "execution_authorized"):
        assert result[key] is False
    assert result["authority"] == "none"
    assert "Review fictional release" not in json.dumps(result)


def test_inconsistent_prerequisite_propagates_transitively():
    value = snapshot()
    value["observations"][0]["status"] = "failed"
    result = review(value)
    rows = {r["step_id"]: r for r in result["items"]}
    assert rows["build"]["disposition"] == "reported_failed"
    assert rows["check"]["disposition"] == "inconsistent_report"
    assert rows["publish"]["disposition"] == "inconsistent_report"
    assert rows["notes"]["disposition"] == "reported_success"
    assert rows["publish"]["unresolved_dependencies"] == ["check"]
    assert result["all_steps_reported_success"] is False
    assert "reconcile_execution_observations" in result["review_reasons"]


def test_missing_observation_is_not_success():
    value = snapshot()
    value["observations"] = value["observations"][1:]
    result = review(value)
    assert result["items"][0]["disposition"] == "missing_observation"
    assert result["items"][1]["disposition"] == "inconsistent_report"
    assert result["all_steps_reported_success"] is False


@pytest.mark.parametrize("age,stale", [(300, False), (301, True)])
def test_freshness_boundary(age, stale):
    value = snapshot()
    value["observed_at_epoch"] = NOW - age
    result = review(value)
    assert result["stale"] is stale
    assert result["all_steps_reported_success"] is (not stale)
    assert ("review_stale_execution_snapshot" in result["review_reasons"]) is stale


@pytest.mark.parametrize("kind", ["changed_plan", "different_simulation", "future",
                                  "duplicate", "unknown", "bad_age", "execute"])
def test_invalid_or_mismatched_snapshot(kind):
    value = snapshot()
    options = {}
    if kind == "changed_plan":
        value["plan"]["goal"] = "Another goal"
    elif kind == "different_simulation":
        options["simulation_plan_sha256"] = "a" * 64
    elif kind == "future":
        value["observed_at_epoch"] = NOW + 1
    elif kind == "duplicate":
        value["observations"].append(value["observations"][0])
    elif kind == "unknown":
        value["observations"][0]["step_id"] = "unknown"
    elif kind == "bad_age":
        value["max_age_seconds"] = 3601
    else:
        value["execute"] = True
    with pytest.raises(ValueError):
        review(value, **options)


def test_integrated_simulation_and_reports_remain_separate():
    body = request_body()
    body["simulation"] = {
        "plan": body["execution"]["plan"],
        "scenarios": [{"id": "hypothetical", "assumed_failed_steps": ["build"]}],
    }
    result = integrated(body)
    assert result["simulation"]["scenarios"][0]["dependency_blocked_steps"] == ["check", "publish"]
    assert result["execution"]["all_steps_reported_success"] is True
    assert result["receipt"]["execution_snapshot_sha256"] == result["execution"]["snapshot_sha256"]
    assert result["completion_verified"] is False
    assert result["next_review"] == "review_unresolved_conditions"
    body["simulation"] = {**body["simulation"],
                          "plan": {**body["simulation"]["plan"], "goal": "Different plan"}}
    with pytest.raises(ValueError):
        integrated(body)


def test_priority_and_receipt_change_with_snapshot():
    body = request_body()
    first = integrated(body)
    body["execution"]["observations"][0]["status"] = "failed"
    changed = integrated(body)
    assert changed["next_review"] == "reconcile_execution_observations"
    assert changed["receipt_sha256"] != first["receipt_sha256"]
    body["execution"]["observed_at_epoch"] = NOW - 301
    assert integrated(body)["next_review"] == "refresh_execution_snapshot"
    body.pop("execution")
    result = integrated(body)
    assert result["execution"] is None
    assert result["receipt"]["execution_snapshot_sha256"] is None


def test_authenticated_existing_endpoint_includes_snapshot(monkeypatch):
    token = "test-token-" + "x" * 40
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", token)
    monkeypatch.setattr(engine, "configured_routes", lambda: (Route("primary"),))
    monkeypatch.setattr(engine, "time", SimpleNamespace(time=lambda: NOW))
    body = request_body()
    with TestClient(main.app) as client:
        url = "/studio/api/cognitive/orchestrate"
        headers = {"Authorization": "Bearer " + token}
        assert client.post(url, json=body).status_code == 401
        result = client.post(url, json=body, headers=headers)
        assert result.status_code == 200
        assert result.headers["cache-control"] == "no-store"
        assert result.json()["execution"]["completion_verified"] is False
        body["execution"]["plan_sha256"] = "a" * 64
        assert client.post(url, json=body, headers=headers).status_code == 422
