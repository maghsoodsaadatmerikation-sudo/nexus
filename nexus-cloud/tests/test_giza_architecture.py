"""Giza review contracts: synthetic, no live telemetry or inference."""
import hashlib
import json

import pytest
from fastapi.testclient import TestClient

import main
import cognitive_orchestrator as engine
from model_route_advice import Route
from studio_workflow import Plan, review_plan

NOW = 1_800_000_000


def body():
    return {
        "request_text": "PRIVATE_REQUEST_SENTINEL",
        "coordination": {
            "task": "complex", "timing": "now", "effect": "local_compute",
            "budget_state": "available", "progress": "new",
            "claims": ["missing", "against", "conflict", "uncertain", "support"],
            "evidence": [
                {"id": "a", "claim_id": "against", "source_family": "family", "stance": "oppose"},
                {"id": "b", "claim_id": "conflict", "source_family": "family", "stance": "support"},
                {"id": "c", "claim_id": "conflict", "source_family": "family", "stance": "oppose"},
                {"id": "d", "claim_id": "uncertain", "source_family": "family", "stance": "uncertain"},
                {"id": "e", "claim_id": "support", "source_family": "family", "stance": "support"},
                {"id": "f", "claim_id": "support", "source_family": "family", "stance": "support"},
            ],
            "regression_cases": [
                {"id": "first", "expected": "PRIVATE_EXPECTED", "observed": "PRIVATE_OBSERVED"},
                {"id": "second", "expected": "PRIVATE_EXPECTED", "observed": "PRIVATE_OBSERVED"},
            ],
        },
    }


def plan():
    return {"goal": "PRIVATE_PLAN_GOAL", "steps": [
        {"id": "finish", "tool": "connector", "description": "PRIVATE_DESCRIPTION",
         "depends_on": ["middle", "d"]},
        {"id": "a", "tool": "analysis", "description": "Review A"},
        {"id": "middle", "tool": "writing", "description": "Review middle",
         "depends_on": ["a", "b"]},
        {"id": "b", "tool": "research", "description": "Review B"},
        {"id": "c", "tool": "code", "description": "Review C"},
        {"id": "d", "tool": "human_review", "description": "Review D"},
    ]}


def with_graph(value, *, stale=False):
    p = plan()
    value["simulation"] = {"plan": p, "scenarios": [
        {"id": "hypothetical", "assumed_failed_steps": ["a"]},
    ]}
    value["execution"] = {
        "project_id": "synthetic", "run_id": "run-one", "plan": p,
        "plan_sha256": review_plan(Plan.model_validate(p))["plan_sha256"],
        "observed_at_epoch": NOW - (301 if stale else 5),
        "observations": [{"step_id": "middle", "status": "succeeded"}],
    }
    return value


def run(value=None):
    return engine.orchestrate(engine.OrchestrationRequest.model_validate(
        body() if value is None else value), (Route("primary"),), now_epoch=NOW)


def test_evidence_void_compass_and_tomography_are_distinct():
    out = run()
    g = out["giza"]
    assert g["foundation"]["supporting_report_claims"] == ["support"]
    assert g["foundation"]["opposing_report_claims"] == ["against"]
    assert g["foundation"]["declared_source_families"] == 4
    assert g["foundation"]["independence_verified"] is False
    assert g["void"]["missing_evidence_claims"] == ["missing"]
    assert g["void"]["conflicting_report_claims"] == ["conflict"]
    assert g["void"]["uncertain_report_claims"] == ["uncertain"]
    assert g["compass"]["truth"] == "review_gaps"
    assert g["compass"]["logic"] == "review_regressions_or_inconsistencies"
    assert g["compass"]["creativity"] == "lens_requested"
    assert g["compass"]["ethics"] == "separate_action_review_required"
    assert g["tomography"]["unique_literal_comparisons"] == 1
    assert g["tomography"]["reused_literal_comparisons"] == 1
    assert g["tomography"]["runtime_health_verified"] is False
    assert g["apex"]["next_review"] == "reconcile_evidence"
    assert g["apex"]["human_judgment_required"] is True


def test_empty_evidence_and_unrequested_components_do_not_imply_success():
    value = body()
    value["coordination"].update(claims=[], evidence=[], regression_cases=[], task="routine")
    g = run(value)["giza"]
    assert g["foundation"]["evidence_scope"] == "no_claims_supplied"
    assert g["compass"]["truth"] == "not_assessed"
    assert g["compass"]["creativity"] == "not_assessed"
    assert g["void"]["unassessed_optional_components"] == [
        "simulation", "revisions", "experience", "execution"]
    assert g["load_distribution"]["status"] == "not_supplied"
    assert g["tomography"]["graph_validations"] == 0
    assert g["apex"]["completion_verified"] is False


@pytest.mark.parametrize("stale", [False, True])
def test_layers_and_batch_limits_preserve_prerequisites_and_evidence_boundaries(stale):
    out = run(with_graph(body(), stale=stale))
    g = out["giza"]
    load = g["load_distribution"]
    assert load["layers"] == [
        {"depth": 0, "review_batches": [["a", "b", "c"], ["d"]]},
        {"depth": 1, "review_batches": [["middle"]]},
        {"depth": 2, "review_batches": [["finish"]]},
    ]
    assert load["step_count"] == 6 and load["peak_layer_width"] == 4
    assert load["parallel_execution_authorized"] is False
    assert g["tomography"]["graph_validations"] == 1
    assert g["tomography"]["graph_validation_reuses"] == 1
    assert g["void"]["execution_observation_scope"] == (
        "stale_declared_snapshot" if stale else "declared_snapshot")
    assert g["void"]["inconsistent_step_observations"] == ["middle"]
    assert set(g["void"]["missing_step_observations"]) == {"a", "b", "c", "d", "finish"}
    assert out["simulation"]["scenarios"][0]["dependency_blocked_steps"] == ["middle", "finish"]
    assert g["apex"]["completion_verified"] is False


def test_receipt_is_deterministic_bound_and_contains_no_raw_text():
    value = with_graph(body())
    out = run(value)
    assert out == run(value)
    g = out["giza"]
    digest = hashlib.sha256(json.dumps(
        {k: v for k, v in g.items() if k != "review_sha256"},
        ensure_ascii=True, sort_keys=True, separators=(",", ":"),
    ).encode("ascii")).hexdigest()
    assert g["review_sha256"] == out["receipt"]["giza_review_sha256"] == digest
    assert "PRIVATE_" not in json.dumps(out)
    assert g["longevity"]["model_independent_review"] is True
    assert g["longevity"]["migration_or_restore_verified"] is False
    value["coordination"]["evidence"].pop()
    value["coordination"]["evidence"].append(
        {"id": "g", "claim_id": "support", "source_family": "family", "stance": "oppose"})
    changed = run(value)
    assert changed["giza"]["review_sha256"] != digest
    assert changed["receipt_sha256"] != out["receipt_sha256"]


@pytest.mark.parametrize("kind", ["cycle", "mismatch", "injected_report"])
def test_invalid_or_injected_review_fails_closed(kind):
    value = with_graph(body())
    if kind == "cycle":
        p = value["simulation"]["plan"]
        p["steps"][1]["depends_on"] = ["finish"]
        value["execution"]["plan"] = p
    elif kind == "mismatch":
        value["execution"]["plan"] = {**value["execution"]["plan"], "goal": "changed"}
    else:
        value["giza"] = {"execution_authorized": True}
    with pytest.raises(ValueError):
        run(value)


def test_authenticated_existing_route_preserves_no_authority(monkeypatch):
    token = "test-token-" + "x" * 40
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", token)
    monkeypatch.setattr(engine, "configured_routes", lambda: (Route("primary"),))
    with TestClient(main.app) as client:
        url = "/studio/api/cognitive/orchestrate"
        assert client.post(url, json=body()).status_code == 401
        result = client.post(url, json=body(), headers={"Authorization": "Bearer " + token})
        assert result.status_code == 200 and result.headers["cache-control"] == "no-store"
        assert result.json()["giza"]["authority"] == "none"
        assert result.json()["giza"]["additional_inference_authorized"] is False


def test_single_call_gateway_policy_includes_giza_guidance():
    import studio_model
    assert "Resolve prerequisites before dependent conclusions." in studio_model.POLICY
    assert "Distinguish missing evidence from evidence against a claim." in studio_model.POLICY
