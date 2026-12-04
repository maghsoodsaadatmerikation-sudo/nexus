"""Offline contract tests for the Tesla-inspired coordination layer."""
import json

import pytest
from fastapi.testclient import TestClient

import main
import studio_model
from cognitive_coordination import (
    CoordinationRequest, POLYPHASE_GUIDANCE, coordinate,
)
from model_route_advice import Route


ROUTES = (Route("primary"), Route("secondary", streaming=True,
                                   modes=("standard", "thinking", "non-thinking")))
NOW = 1_800_000_000


def proposal(**updates):
    return {"task": "complex", "timing": "now", "effect": "local_compute",
            "budget_state": "available", "progress": "new", **updates}


def review(value=None, routes=ROUTES, now=NOW):
    return coordinate(CoordinationRequest.model_validate(value or proposal()),
                      routes, now_epoch=now)


def evidence(id_, family, stance, claim="a"):
    return {"id": id_, "claim_id": claim, "source_family": family, "stance": stance}


@pytest.mark.parametrize("task,lenses", [
    ("routine", ["direct"]),
    ("analysis", ["analytic", "critical"]),
    ("creative", ["creative", "critical"]),
    ("complex", ["analytic", "creative", "critical"]),
])
def test_polyphase_is_complementary_not_independent(task, lenses):
    result = review(proposal(task=task))
    assert result["polyphase"] == {"lenses": lenses, "independent_model_runs": False}
    assert POLYPHASE_GUIDANCE in studio_model.POLICY


def test_interference_deduplicates_declared_families_and_preserves_conflict():
    result = review(proposal(claims=["a", "b"], evidence=[
        evidence("e1", "same", "support"), evidence("e2", "same", "support"),
        evidence("e3", "other", "oppose"),
    ]))
    a, b = result["interference"]
    assert a["disposition"] == "conflicting_reports"
    assert a["declared_source_family_count"] == 2
    assert a["family_dispositions"] == {"support": 1, "oppose": 1, "mixed": 0, "uncertain": 0}
    assert a["independence_verified"] is a["truth_verified"] is False
    assert b["disposition"] == "insufficient_or_uncertain_reports"
    assert "reconcile_conflicting_reports" in result["silence"]["review_reasons"]


@pytest.mark.parametrize("stances,state", [
    (["support"], "supporting_reports"),
    (["oppose"], "opposing_reports"),
    (["uncertain"], "insufficient_or_uncertain_reports"),
    (["support", "uncertain"], "insufficient_or_uncertain_reports"),
    (["support", "oppose"], "conflicting_reports"),
])
def test_intra_family_conflicts_and_uncertainty(stances, state):
    result = review(proposal(claims=["a"], evidence=[
        evidence(f"e{i}", "same", stance) for i, stance in enumerate(stances)
    ]))
    row = result["interference"][0]
    assert row["disposition"] == state
    assert row["declared_source_family_count"] == 1
    assert sum(row["family_dispositions"].values()) == 1


def test_resistance_and_request_scoped_capacitor():
    cases = [{"id": "c1", "expected": "PRIVATE_ALPHA", "observed": "PRIVATE_BETA"},
             {"id": "c2", "expected": "PRIVATE_ALPHA", "observed": "PRIVATE_BETA"},
             {"id": "c3", "expected": "PRIVATE_ALPHA", "observed": "PRIVATE_ALPHA"}]
    result = review(proposal(regression_cases=cases))
    resistance = result["resistance"]
    assert resistance["regression_candidate_count"] == 2
    assert resistance["unique_comparisons"] == 2
    assert resistance["reused_comparisons"] == 1
    assert resistance["cache_scope"] == "request_only"
    assert resistance["automatic_learning"] is resistance["observations_authenticated"] is False
    assert "PRIVATE_" not in json.dumps(result)
    assert review(proposal(regression_cases=cases[:1]))["resistance"]["reused_comparisons"] == 0
    assert "review_regression_candidates" in result["silence"]["review_reasons"]


def test_mesh_uses_compatibility_and_never_automatic_failover():
    result = review(proposal(mode="thinking", streaming=True))
    assert result["mesh"]["eligible_slots"] == ["secondary"]
    assert result["mesh"]["cost"] == "NOT_ASSESSED"
    assert result["mesh"]["live_availability"] == "NOT_ASSESSED"
    assert result["homeostasis"]["automatic_failover"] is False
    local = review(proposal(on_device_only=True))
    assert local["mesh"]["suggested_slot"] is None
    assert local["mesh"]["reason"] == "DEVICE_CAPABILITY_NOT_ASSESSED"
    empty = review(routes=())
    assert empty["mesh"]["suggested_slot"] is None


@pytest.mark.parametrize("changes,state", [
    ({}, "review_current_request"),
    ({"timing": "staged"}, "review_step_dependencies"),
    ({"timing": "external_condition"}, "external_condition_unverified"),
    ({"not_before_epoch": NOW + 1}, "not_before_pending"),
    ({"deadline_epoch": NOW - 1}, "deadline_elapsed"),
    ({"not_before_epoch": NOW, "deadline_epoch": NOW}, "review_current_request"),
])
def test_temporal_is_not_scheduling(changes, state):
    result = review(proposal(**changes))
    assert result["temporal"]["review"] == state
    assert result["temporal"]["scheduled"] is result["temporal"]["trigger_verified"] is False
    if state in {"deadline_elapsed", "not_before_pending"}:
        assert state in result["silence"]["review_reasons"]


@pytest.mark.parametrize("effect", [
    "local_read", "local_compute", "network_read", "external_write",
    "destructive", "spending", "human_review", "unknown",
])
def test_signal_and_homeostasis_never_grant_authority(effect):
    result = review(proposal(effect=effect))
    assert result["selective_signal"]["execution_authorized"] is False
    assert result["selective_signal"]["separate_review_required"] is True
    assert result["execution_authorized"] is False
    for key in ("automatic_dispatch", "automatic_failover", "automatic_learning",
                "billing_verified", "cost_increase_authorized", "external_actions_executed",
                "persistence"):
        assert result["homeostasis"][key] is False
    assert result["authority"] == "none"


@pytest.mark.parametrize("state", ["unknown", "exhausted"])
def test_silence_never_assumes_budget_or_retries(state):
    result = review(proposal(budget_state=state, progress="unchanged"))
    assert "do_not_assume_inference_budget" in result["silence"]["review_reasons"]
    assert "stop_unproductive_refinement" in result["silence"]["review_reasons"]
    assert result["silence"]["additional_inference_authorized"] is False


@pytest.mark.parametrize("changes", [
    {"claims": ["a", "a"]},
    {"claims": ["a"], "evidence": [evidence("e1", "f", "support", "b")]},
    {"claims": ["a"], "evidence": [evidence("e1", "f", "support"), evidence("e1", "g", "oppose")]},
    {"regression_cases": [{"id": "c", "expected": "a", "observed": "b"}] * 2},
    {"not_before_epoch": NOW + 1, "deadline_epoch": NOW},
    {"claims": [f"c{i}" for i in range(13)]},
    {"execute": True},
    {"budget_state": True},
    {"not_before_epoch": True},
])
def test_rejects_ambiguous_or_excessive_proposals(changes):
    with pytest.raises(ValueError):
        review(proposal(**changes))


def test_fingerprint_binds_input_and_separate_route_capabilities():
    a = review()
    assert a == review()
    b = review(proposal(progress="improving"))
    assert a["proposal_sha256"] != b["proposal_sha256"]
    c = review(routes=())
    assert a["proposal_sha256"] == c["proposal_sha256"]
    assert a["route_capabilities_sha256"] != c["route_capabilities_sha256"]


def test_registered_endpoint_auth_bounds_and_server_catalog(monkeypatch):
    token = "test-token-" + "x" * 40
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", token)
    calls = []

    def catalog():
        calls.append("catalog")
        return {}

    monkeypatch.setattr(studio_model, "read_model_catalog", catalog)
    with TestClient(main.app) as client:
        calls.clear()  # Ignore unrelated lifespan setup, if any.
        url = "/studio/api/cognitive/coordinate"
        headers = {"Authorization": "Bearer " + token}
        assert client.post(url, json=proposal()).status_code == 401
        assert calls == []
        assert client.post(url, json=proposal(execute=True), headers=headers).status_code == 422
        assert calls == []
        result = client.post(url, json=proposal(), headers=headers)
        assert result.status_code == 200
        assert result.headers["cache-control"] == "no-store"
        assert result.json()["mesh"]["suggested_slot"] is None
        assert result.json()["execution_authorized"] is False
        assert calls == ["catalog"]
        assert client.post(url, content=b"x" * 65537, headers=headers).status_code == 413
        assert calls == ["catalog"]
