"""Synthetic selective reconstruction review; no model requests."""
from copy import deepcopy
import hashlib
import json

import pytest
from fastapi.testclient import TestClient

import main
import cognitive_orchestrator as engine
from model_route_advice import Route

NOW = 1_800_000_000


def body():
    claims = ["result", "middle", "base", "independent"]
    evidence = [
        {"id": c, "claim_id": c, "source_family": "fixture", "stance": "support"}
        for c in claims
    ]
    return {
        "request_text": "PRIVATE_REQUEST",
        "coordination": {
            "task": "analysis", "timing": "now", "effect": "local_compute",
            "budget_state": "available", "progress": "new",
            "claims": claims, "evidence": evidence,
        },
        "integrity": {"dependencies": [
            {"claim_id": "result", "depends_on": ["middle"]},
            {"claim_id": "middle", "depends_on": ["base"]},
            {"claim_id": "base"},
            {"claim_id": "independent"},
        ]},
        "reconstruction": {"previous_evidence": deepcopy(evidence)},
    }


def run(value):
    return engine.orchestrate(engine.OrchestrationRequest.model_validate(value),
                              (Route("primary"),), now_epoch=NOW)


@pytest.mark.parametrize("change", ["stance", "removed", "added", "family", "id"])
def test_changed_origin_propagates_even_if_summary_stays_same(change):
    value = body()
    previous = value["reconstruction"]["previous_evidence"]
    if change == "stance":
        previous[2]["stance"] = "oppose"
    elif change == "removed":
        value["coordination"]["evidence"].pop(2)
    elif change == "added":
        previous.pop(2)
    elif change == "family":
        previous[2]["source_family"] = "other"
    else:
        previous[2]["id"] = "different"
    result = run(value)
    report = result["reconstruction"]
    assert report["changed_claims"] == ["base"]
    assert report["targeted_review_order"] == ["base", "middle", "result"]
    assert report["outside_change_scope"] == ["independent"]
    rows = {r["claim_id"]: r for r in report["items"]}
    assert rows["result"]["changed_prerequisite_origins"] == ["base"]
    assert rows["independent"]["review_disposition"] == "outside_declared_change_scope"
    assert report["unchanged_claims_verified"] is False
    assert report["answer_reuse_performed"] is False
    assert report["authority"] == "none"
    assert result["next_review"] == ("review_claim_dependencies" if change == "removed"
                                     else "review_targeted_reconstruction")


def test_reordering_declarations_does_not_invent_changes():
    value = body()
    value["reconstruction"]["previous_evidence"].reverse()
    result = run(value)
    assert result["reconstruction"]["changed_claims"] == []
    assert result["reconstruction"]["targeted_review_order"] == []
    assert result["next_review"] == "manual_final_review"
    assert result["completion_verified"] is False


def test_multiple_changes_deduplicated_in_dependency_order():
    value = body()
    previous = value["reconstruction"]["previous_evidence"]
    previous[1]["stance"] = "uncertain"
    previous[2]["source_family"] = "other"
    report = run(value)["reconstruction"]
    assert report["changed_claims"] == ["middle", "base"]
    assert report["targeted_review_order"] == ["base", "middle", "result"]
    row = next(r for r in report["items"] if r["claim_id"] == "result")
    assert row["changed_prerequisite_origins"] == ["middle", "base"]


@pytest.mark.parametrize("kind", ["no_graph", "unknown_claim", "duplicate_id", "injected_report"])
def test_invalid_baseline_fails_closed(kind):
    value = body()
    if kind == "no_graph":
        value.pop("integrity")
    elif kind == "unknown_claim":
        value["reconstruction"]["previous_evidence"][0]["claim_id"] = "unknown"
    elif kind == "duplicate_id":
        value["reconstruction"]["previous_evidence"].append(
            deepcopy(value["reconstruction"]["previous_evidence"][0]))
    else:
        value["reconstruction"]["review_sha256"] = "fake"
    with pytest.raises(ValueError):
        run(value)


def test_current_conflict_has_priority_and_does_not_claim_repair():
    value = body()
    value["coordination"]["evidence"].append(
        {"id": "conflict", "claim_id": "base", "source_family": "other", "stance": "oppose"})
    result = run(value)
    assert result["next_review"] == "reconcile_evidence"
    report = result["reconstruction"]
    assert report["targeted_review_order"] == ["base", "middle", "result"]
    assert report["automatic_reconstruction"] is False
    assert report["truth_verified"] is False
    assert result["giza"]["apex"]["next_review"] == "reconcile_evidence"


def test_receipt_and_optional_scope():
    value = body()
    result = run(value)
    report = result["reconstruction"]
    expected = hashlib.sha256(json.dumps(
        {k: v for k, v in report.items() if k != "review_sha256"},
        ensure_ascii=True, sort_keys=True, separators=(",", ":"),
    ).encode("ascii")).hexdigest()
    assert result["receipt"]["reconstruction_review_sha256"] == report["review_sha256"] == expected
    assert result == run(value)
    assert "PRIVATE_REQUEST" not in json.dumps(result)
    value["reconstruction"]["previous_evidence"][0]["source_family"] = "changed"
    assert run(value)["receipt_sha256"] != result["receipt_sha256"]
    value.pop("reconstruction")
    assert run(value)["reconstruction"] is None
    assert run(value)["receipt"]["reconstruction_review_sha256"] is None


def test_existing_authenticated_endpoint(monkeypatch):
    token = "test-token-" + "x" * 40
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", token)
    monkeypatch.setattr(engine, "configured_routes", lambda: (Route("primary"),))
    with TestClient(main.app) as client:
        url = "/studio/api/cognitive/orchestrate"
        assert client.post(url, json=body()).status_code == 401
        result = client.post(url, json=body(), headers={"Authorization": "Bearer " + token})
        assert result.status_code == 200 and result.headers["cache-control"] == "no-store"
        assert result.json()["reconstruction"]["execution_authorized"] is False
        value = body()
        value.pop("integrity")
        assert client.post(url, json=value, headers={"Authorization": "Bearer " + token}).status_code == 422
