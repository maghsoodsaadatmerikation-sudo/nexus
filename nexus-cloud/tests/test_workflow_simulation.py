"""Counterfactual dependency tests; no real actions, provider or external I/O."""
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from studio_workflow import SimulationRequest, register, simulate_workflow


def proposal():
    return {
        "plan": {"goal": "Prepare a reviewed release", "steps": [
            {"id": "publish", "tool": "connector", "description": "Review publishing", "depends_on": ["review"]},
            {"id": "review", "tool": "human_review", "description": "Human checks", "depends_on": ["test"]},
            {"id": "test", "tool": "code", "description": "Review tests", "depends_on": ["build"]},
            {"id": "build", "tool": "code", "description": "Review build"},
            {"id": "notes", "tool": "writing", "description": "Draft notes"},
        ]},
        "scenarios": [
            {"id": "build-fails", "assumed_failed_steps": ["build"]},
            {"id": "review-fails", "assumed_failed_steps": ["review"]},
        ],
    }


def simulate(value):
    return simulate_workflow(SimulationRequest.model_validate(value))


def test_transitive_failure_and_independent_branch():
    result = simulate(proposal())
    first, second = result["scenarios"]
    assert first["assumed_failed_steps"] == ["build"]
    assert first["dependency_blocked_steps"] == ["test", "review", "publish"]
    assert first["structurally_unaffected_steps"] == ["notes"]
    assert second["dependency_blocked_steps"] == ["publish"]
    assert second["structurally_unaffected_steps"] == ["build", "test", "notes"]
    publish = first["items"][3]
    assert publish["step_id"] == "publish"
    assert publish["affected_dependencies"] == ["review"]
    assert "permission" in publish["review_boundary"].lower()
    assert result["status"] == "hypothetical_review_only"
    for flag in ("execution_authorized", "execution_attempted", "completion_verified",
                 "probabilities_estimated", "real_world_outcomes_verified", "reversibility_verified"):
        assert result[flag] is False
    assert result["authority"] == "none"


def test_exact_plan_and_assumptions_bound_to_digest():
    value = proposal()
    first = simulate(value)
    assert first == simulate(value)
    value["scenarios"][0]["assumed_failed_steps"] = ["test"]
    changed = simulate(value)
    assert changed["plan_sha256"] == first["plan_sha256"]
    assert changed["simulation_sha256"] != first["simulation_sha256"]
    value["plan"]["goal"] = "Different goal"
    assert simulate(value)["plan_sha256"] != first["plan_sha256"]


def test_overlapping_failures_are_not_counted_twice():
    value = proposal()
    value["scenarios"][0]["assumed_failed_steps"] = ["review", "build"]
    first = simulate(value)["scenarios"][0]
    assert first["assumed_failed_steps"] == ["build", "review"]
    assert first["dependency_blocked_steps"] == ["test", "publish"]
    assert len(first["items"]) == 5


@pytest.mark.parametrize("failures", [["unknown"], ["build", "build"], []])
def test_bad_failures_rejected(failures):
    value = proposal()
    value["scenarios"][0]["assumed_failed_steps"] = failures
    with pytest.raises(ValueError):
        simulate(value)


def test_duplicate_scenarios_and_cycles_rejected():
    value = proposal()
    value["scenarios"][1]["id"] = value["scenarios"][0]["id"]
    with pytest.raises(ValueError):
        simulate(value)
    value = proposal()
    value["plan"]["steps"][3]["depends_on"] = ["publish"]
    with pytest.raises(ValueError):
        simulate(value)


def test_simulation_endpoint_auth_schema_and_body_bounds(monkeypatch):
    token = "test-token-" + "x" * 40
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", token)
    app = FastAPI()
    register(app)
    with TestClient(app) as client:
        url = "/studio/api/workflow/simulate"
        headers = {"Authorization": "Bearer " + token}
        assert client.post(url, json=proposal()).status_code == 401
        response = client.post(url, json=proposal(), headers=headers)
        assert response.status_code == 200
        assert response.headers["cache-control"] == "no-store"
        assert response.json()["execution_authorized"] is False
        value = proposal()
        value["execute"] = True
        assert client.post(url, json=value, headers=headers).status_code == 422
        value = proposal()
        value["scenarios"][0]["assumed_failed_steps"] = ["SECRET_SENTINEL"]
        response = client.post(url, json=value, headers=headers)
        assert response.status_code == 422
        assert "SECRET_SENTINEL" not in response.text
        assert client.post(url, content=b"x" * 32769, headers=headers).status_code == 413
