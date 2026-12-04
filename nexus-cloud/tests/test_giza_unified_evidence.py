"""Shared evidence classifications and no implicit approval on opposition."""
import pytest

from cognitive_coordination import reviewed_claim_state
from test_giza_reconstruction import body, run


@pytest.mark.parametrize("stances,expected", [
    ([], "missing_evidence"),
    (["support"], "supporting_reports"),
    (["oppose"], "opposing_reports"),
    (["uncertain"], "uncertain_reports"),
    (["support", "oppose"], "conflicting_reports"),
])
def test_shared_evidence_state_across_all_review_layers(stances, expected):
    value = body()
    current = value["coordination"]["evidence"]
    current[:] = [row for row in current if row["claim_id"] != "base"]
    current.extend({"id": "new" + str(i), "claim_id": "base",
                    "source_family": "source" + str(i), "stance": stance}
                   for i, stance in enumerate(stances))
    value["reconstruction"]["previous_evidence"] = [dict(row) for row in current]
    result = run(value)
    integrity = next(row for row in result["integrity"]["items"] if row["claim_id"] == "base")
    reconstruction = next(row for row in result["reconstruction"]["items"] if row["claim_id"] == "base")
    assert integrity["direct_evidence"] == expected
    assert reconstruction["previous_direct_evidence"] == expected
    assert reconstruction["current_direct_evidence"] == expected
    assert reviewed_claim_state(next(row for row in result["coordination"]["interference"]
                                     if row["claim_id"] == "base")) == expected
    keys = {
        "missing_evidence": ("void", "missing_evidence_claims"),
        "supporting_reports": ("foundation", "supporting_report_claims"),
        "opposing_reports": ("foundation", "opposing_report_claims"),
        "uncertain_reports": ("void", "uncertain_report_claims"),
        "conflicting_reports": ("void", "conflicting_report_claims"),
    }
    section, key = keys[expected]
    assert "base" in result["giza"][section][key]
    assert result["authority"] == "none"
    assert result["giza"]["foundation"]["truth_verified"] is False
    assert result["reconstruction"]["targeted_review_order"] == []


def test_opposing_reports_require_review_even_without_optional_graph():
    value = body()
    value.pop("integrity")
    value.pop("reconstruction")
    value["coordination"]["evidence"][0]["stance"] = "oppose"
    result = run(value)
    assert result["next_review"] == "review_unresolved_conditions"
    assert "review_opposing_reports" in result["review_reasons"]
    assert result["giza"]["compass"]["truth"] == "review_gaps"
    assert result["completion_verified"] is False


@pytest.mark.parametrize("summary", [
    {"disposition": "supporting_reports", "declared_source_family_count": 0},
    {"disposition": "unexpected", "declared_source_family_count": 1},
])
def test_invalid_internal_evidence_summary_rejected(summary):
    with pytest.raises(ValueError):
        reviewed_claim_state(summary)
