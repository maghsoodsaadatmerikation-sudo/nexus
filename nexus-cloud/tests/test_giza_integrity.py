"""Synthetic declared claim dependency review, not semantic entailment."""
import hashlib
import json

import pytest
from fastapi.testclient import TestClient

import main
import cognitive_orchestrator as engine
from model_route_advice import Route

NOW = 1_800_000_000


def body():
    claims = ["result", "middle", "base", "independent", "opposed"]
    return {
        "request_text": "PRIVATE_REQUEST",
        "coordination": {
            "task": "analysis", "timing": "now", "effect": "local_compute",
            "budget_state": "available", "progress": "new",
            "claims": claims,
            "evidence": [
                {"id": c, "claim_id": c, "source_family": "fixture",
                 "stance": "oppose" if c == "opposed" else "support"}
                for c in claims if c != "base"
            ],
        },
        "integrity": {"dependencies": [
            {"claim_id": "result", "depends_on": ["middle", "opposed"]},
            {"claim_id": "middle", "depends_on": ["base"]},
            {"claim_id": "base"},
            {"claim_id": "independent"},
            {"claim_id": "opposed"},
        ]},
    }


def run(value):
    return engine.orchestrate(engine.OrchestrationRequest.model_validate(value),
                              (Route("primary"),), now_epoch=NOW)


def test_transitive_gaps_do_not_erase_direct_support_or_independent_branch():
    result = run(body())
    integrity = result["integrity"]
    rows = {r["claim_id"]: r for r in integrity["items"]}
    assert rows["base"]["direct_evidence"] == "missing_evidence"
    assert rows["opposed"]["direct_evidence"] == "opposing_reports"
    assert rows["middle"]["inherited_unresolved_origins"] == ["base"]
    assert rows["result"]["direct_evidence"] == "supporting_reports"
    assert rows["result"]["inherited_unresolved_origins"] == ["base", "opposed"]
    assert rows["result"]["unresolved_prerequisites"] == ["middle", "opposed"]
    assert rows["independent"]["review_state"] == "supporting_reports_only"
    assert rows["independent"]["unresolved_origin_claims"] == []
    assert integrity["affected_claims"] == ["result", "middle"]
    assert result["next_review"] == "review_claim_dependencies"
    assert result["giza"]["apex"]["next_review"] == "review_claim_dependencies"
    assert integrity["logical_entailment_verified"] is False
    assert integrity["truth_verified"] is False
    assert integrity["authority"] == "none"


def test_repaired_declared_inputs_do_not_establish_truth():
    value = body()
    value["coordination"]["evidence"].append(
        {"id": "base", "claim_id": "base", "source_family": "fixture", "stance": "support"})
    value["coordination"]["evidence"][-2]["stance"] = "support"
    result = run(value)
    assert result["integrity"]["affected_claims"] == []
    assert result["integrity"]["direct_review_claims"] == []
    assert result["next_review"] == "manual_final_review"
    assert result["completion_verified"] is False
    assert result["integrity"]["truth_verified"] is False


@pytest.mark.parametrize("kind", ["cycle", "self", "unknown", "duplicate_edge",
                                  "duplicate_claim", "missing_claim", "extra_claim"])
def test_invalid_claim_graph_rejects_complete_proposal(kind):
    value = body()
    nodes = value["integrity"]["dependencies"]
    if kind == "cycle":
        nodes[2]["depends_on"] = ["result"]
    elif kind == "self":
        nodes[2]["depends_on"] = ["base"]
    elif kind == "unknown":
        nodes[2]["depends_on"] = ["unknown"]
    elif kind == "duplicate_edge":
        nodes[0]["depends_on"] = ["middle", "middle"]
    elif kind == "duplicate_claim":
        nodes.append({"claim_id": "base"})
    elif kind == "missing_claim":
        nodes.pop()
    else:
        nodes.append({"claim_id": "unknown"})
    with pytest.raises(ValueError):
        run(value)


def test_conflicting_reports_keep_existing_priority_and_propagate():
    value = body()
    value["coordination"]["evidence"].append(
        {"id": "conflict", "claim_id": "middle", "source_family": "other", "stance": "oppose"})
    result = run(value)
    assert result["next_review"] == "reconcile_evidence"
    rows = {r["claim_id"]: r for r in result["integrity"]["items"]}
    assert rows["middle"]["review_state"] == "review_direct_and_prerequisite_gaps"
    assert rows["result"]["inherited_unresolved_origins"] == ["middle", "base", "opposed"]


def test_optional_scope_and_receipt():
    value = body()
    result = run(value)
    report = result["integrity"]
    assert result == run(value)
    expected = hashlib.sha256(json.dumps(
        {k: v for k, v in report.items() if k != "review_sha256"},
        ensure_ascii=True, sort_keys=True, separators=(",", ":"),
    ).encode("ascii")).hexdigest()
    assert result["receipt"]["integrity_review_sha256"] == report["review_sha256"] == expected
    assert "PRIVATE_REQUEST" not in json.dumps(result)
    value["integrity"]["dependencies"][0]["depends_on"] = ["middle"]
    assert run(value)["receipt_sha256"] != result["receipt_sha256"]
    value.pop("integrity")
    assert run(value)["integrity"] is None
    assert run(value)["receipt"]["integrity_review_sha256"] is None


def test_existing_operator_endpoint(monkeypatch):
    token = "test-token-" + "x" * 40
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", token)
    monkeypatch.setattr(engine, "configured_routes", lambda: (Route("primary"),))
    with TestClient(main.app) as client:
        url = "/studio/api/cognitive/orchestrate"
        assert client.post(url, json=body()).status_code == 401
        result = client.post(url, json=body(), headers={"Authorization": "Bearer " + token})
        assert result.status_code == 200 and result.headers["cache-control"] == "no-store"
        assert result.json()["integrity"]["execution_authorized"] is False
        value = body()
        value["integrity"]["dependencies"][2]["depends_on"] = ["result"]
        assert client.post(url, json=value, headers={"Authorization": "Bearer " + token}).status_code == 422
