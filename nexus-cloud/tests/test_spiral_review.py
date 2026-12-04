"""Synthetic no-regression review contract, not model-answer quality evidence."""
import pytest
from fastapi.testclient import TestClient

import main
from spiral_review import SpiralRequest, review_revisions


def payload():
    return {
        "criteria": [
            {"id": "a", "kind": "contains", "literal": "Alpha"},
            {"id": "b", "kind": "contains", "literal": "Beta"},
            {"id": "c", "kind": "excludes", "literal": "INVALID"},
        ],
        "candidates": [
            {"id": "first", "text": "Alpha INVALID"},
            {"id": "second", "text": "Alpha"},
            {"id": "third", "text": "Alpha Beta"},
        ],
    }


def review(value):
    return review_revisions(SpiralRequest.model_validate(value))


def test_strict_progress_and_completion_boundary():
    result = review(payload())
    assert result["best_observed_candidate_id"] == "third"
    assert result["stop_reason"] == "all_literal_checks_satisfied"
    assert result["remaining_failed_criteria"] == []
    assert [i["disposition"] for i in result["items"]] == [
        "baseline", "strict_improvement", "strict_improvement"]
    assert result["items"][1]["resolved_criteria"] == ["c"]
    for key in ("automatic_application", "semantic_correctness_verified",
                "independent_verification", "execution_authorized"):
        assert result[key] is False
    assert result["authority"] == "none"


def test_regression_never_accepted_even_when_total_defects_drop():
    value = payload()
    value["candidates"][1]["text"] = "Beta"
    result = review(value)
    assert result["stop_reason"] == "regression"
    assert result["best_observed_candidate_id"] == "first"
    assert result["items"][1]["new_failed_criteria"] == ["a"]
    assert result["unreviewed_candidate_ids"] == ["third"]


def test_plateau_stops_without_applying_later_candidate():
    value = payload()
    value["candidates"][1]["text"] = "Alpha INVALID revised"
    result = review(value)
    assert result["stop_reason"] == "no_progress"
    assert result["best_observed_candidate_id"] == "first"
    assert result["unreviewed_candidate_ids"] == ["third"]


def test_satisfied_baseline_and_exhausted_candidates():
    value = payload()
    value["candidates"][0]["text"] = "Alpha Beta"
    assert review(value)["unreviewed_candidate_ids"] == ["second", "third"]
    value = payload()
    value["candidates"] = value["candidates"][:2]
    result = review(value)
    assert result["stop_reason"] == "candidate_limit"
    assert result["remaining_failed_criteria"] == ["b"]


def test_fingerprint_binds_exact_candidates_and_criteria():
    value = payload()
    first = review(value)
    assert first == review(value)
    value["candidates"][2]["text"] += " additional"
    assert review(value)["review_sha256"] != first["review_sha256"]
    value = payload()
    value["criteria"][0]["literal"] = "alpha"
    assert review(value)["review_sha256"] != first["review_sha256"]


@pytest.mark.parametrize("invalid", ["duplicate_criterion", "duplicate_candidate",
                                     "contradiction", "blank_text", "too_many"])
def test_invalid_proposals(invalid):
    value = payload()
    if invalid == "duplicate_criterion":
        value["criteria"][1]["id"] = "a"
    elif invalid == "duplicate_candidate":
        value["candidates"][1]["id"] = "first"
    elif invalid == "contradiction":
        value["criteria"][2]["literal"] = "Alpha"
    elif invalid == "blank_text":
        value["candidates"][0]["text"] = " "
    else:
        value["candidates"].append({"id": "fourth", "text": "Alpha"})
    with pytest.raises(ValueError):
        review(value)


def test_registered_endpoint_auth_bounds_and_no_echo(monkeypatch):
    token = "test-token-" + "x" * 40
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", token)
    value = payload()
    value["candidates"][0]["text"] += " PRIVATE_SENTINEL"
    with TestClient(main.app) as client:
        url = "/studio/api/answer/review"
        headers = {"Authorization": "Bearer " + token}
        assert client.post(url, json=value).status_code == 401
        result = client.post(url, json=value, headers=headers)
        assert result.status_code == 200
        assert result.headers["cache-control"] == "no-store"
        assert "PRIVATE_SENTINEL" not in result.text
        assert "Alpha" not in result.text
        assert result.json()["automatic_application"] is False
        value["execute"] = True
        assert client.post(url, json=value, headers=headers).status_code == 422
        assert client.post(url, content=b"x" * 65537, headers=headers).status_code == 413
