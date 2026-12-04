"""Synthetic correction fixtures: no user chats and no provider requests."""
import json

import pytest
from fastapi.testclient import TestClient

import main
import cognitive_orchestrator as orchestrator
from experiential_review import ExperienceRequest, review_experience
from model_route_advice import Route


def proposal():
    return {
        "correction_id": "preserve-uncertainty",
        "criteria": [
            {"id": "uncertainty", "kind": "contains", "literal": "Not verified"},
            {"id": "certainty", "kind": "excludes", "literal": "Definitely true"},
        ],
        "pairs": [
            {"scenario_id": "source-a",
             "before": {"id": "before", "text": "Source A reports a result."},
             "after": {"id": "after", "text": "Source A reports a result. Not verified."}},
            {"scenario_id": "source-b",
             "before": {"id": "before", "text": "Source B reports a different result."},
             "after": {"id": "after", "text": "Source B reports a different result. Not verified."}},
        ],
    }


def review(value=None):
    return review_experience(ExperienceRequest.model_validate(
        proposal() if value is None else value))


def test_repeated_shared_improvement_creates_review_candidates_only():
    result = review()
    assert result["disposition"] == "candidate_for_human_review"
    assert result["supporting_pair_count"] == 2
    assert result["shared_resolved_criteria"] == ["uncertainty"]
    assert len(result["regression_fixture_proposals"]) == 2
    assert all(f["review_required"] is True for f in result["regression_fixture_proposals"])
    for key in ("independence_verified", "causality_verified", "semantic_quality_verified",
                "automatic_learning", "automatic_application", "persistence",
                "execution_authorized"):
        assert result[key] is False
    assert result["authority"] == "none"
    assert "Source A reports" not in json.dumps(result)


def test_one_failed_pair_blocks_promotion():
    value = proposal()
    value["pairs"][1]["after"]["text"] = "Source B reports a result. Definitely true."
    result = review(value)
    assert result["disposition"] == "insufficient_support"
    assert result["supporting_pair_count"] == 1
    assert result["findings"][1]["stop_reason"] == "regression"
    assert result["regression_fixture_proposals"] == []


def test_distinct_improvements_without_shared_criterion_are_insufficient():
    value = proposal()
    value["pairs"][1]["before"]["text"] = "Not verified. Definitely true."
    result = review(value)
    assert result["supporting_pair_count"] == 2
    assert result["shared_resolved_criteria"] == []
    assert result["disposition"] == "insufficient_support"


def test_already_satisfied_baseline_is_not_improvement():
    value = proposal()
    value["pairs"][0]["before"]["text"] += " Not verified."
    # Keep both texts distinct without manufacturing a new failed criterion.
    value["pairs"][0]["after"]["text"] += " Additional context."
    result = review(value)
    assert result["supporting_pair_count"] == 1
    assert result["regression_fixture_proposals"] == []


@pytest.mark.parametrize("kind", ["duplicate_scenario", "duplicate_before", "duplicate_after",
                                  "cross_side", "identical_pair", "one_pair", "unknown_field",
                                  "contradictory_criterion"])
def test_invalid_or_replayed_examples_rejected(kind):
    value = proposal()
    a, b = value["pairs"]
    if kind == "duplicate_scenario":
        b["scenario_id"] = a["scenario_id"]
    elif kind == "duplicate_before":
        b["before"]["text"] = a["before"]["text"]
    elif kind == "duplicate_after":
        b["after"]["text"] = a["after"]["text"]
    elif kind == "cross_side":
        b["before"]["text"] = a["after"]["text"]
    elif kind == "identical_pair":
        b["after"]["text"] = b["before"]["text"]
    elif kind == "one_pair":
        value["pairs"] = [a]
    elif kind == "unknown_field":
        value["apply"] = True
    else:
        value["criteria"][1]["literal"] = value["criteria"][0]["literal"]
    with pytest.raises(ValueError):
        review(value)


def test_digest_binds_examples_without_echoing_text():
    a = review()
    assert a == review()
    value = proposal()
    value["pairs"][0]["after"]["text"] += " PRIVATE_SENTINEL"
    b = review(value)
    assert a["experience_sha256"] != b["experience_sha256"]
    assert "PRIVATE_SENTINEL" not in json.dumps(b)


def test_orchestrator_integrates_optional_experience():
    body = {
        "request_text": "Review my correction",
        "coordination": {"task": "analysis", "timing": "now", "effect": "local_compute",
                         "budget_state": "available", "progress": "new"},
        "experience": proposal(),
    }
    routes = (Route("primary"),)
    result = orchestrator.orchestrate(orchestrator.OrchestrationRequest.model_validate(body),
                                      routes, now_epoch=1800000000)
    assert result["experience"]["disposition"] == "candidate_for_human_review"
    assert result["receipt"]["experience_sha256"] == result["experience"]["experience_sha256"]
    assert "review_experience_candidate" in result["review_reasons"]
    assert result["execution_authorized"] is False
    body.pop("experience")
    absent = orchestrator.orchestrate(orchestrator.OrchestrationRequest.model_validate(body),
                                      routes, now_epoch=1800000000)
    assert absent["experience"] is None
    assert absent["receipt"]["experience_sha256"] is None


def test_authenticated_existing_endpoint_includes_experience(monkeypatch):
    token = "test-token-" + "x" * 40
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", token)
    monkeypatch.setattr(orchestrator, "configured_routes", lambda: (Route("primary"),))
    body = {
        "request_text": "Review correction",
        "coordination": {"task": "analysis", "timing": "now", "effect": "local_compute"},
        "experience": proposal(),
    }
    with TestClient(main.app) as client:
        url = "/studio/api/cognitive/orchestrate"
        headers = {"Authorization": "Bearer " + token}
        assert client.post(url, json=body).status_code == 401
        result = client.post(url, json=body, headers=headers)
        assert result.status_code == 200
        assert result.headers["cache-control"] == "no-store"
        assert result.json()["experience"]["automatic_learning"] is False
        body["experience"]["pairs"][1]["scenario_id"] = "source-a"
        assert client.post(url, json=body, headers=headers).status_code == 422
