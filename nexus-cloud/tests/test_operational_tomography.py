"""Tests for fixed aggregate telemetry and actual gateway observation paths."""
import json

import anyio
import httpx
import pytest
from fastapi.testclient import TestClient

import main
import operational_tomography as ot
import studio_model as model
from test_studio_model import configured, BODY, AUTH, sse, DONE

PATH = "/studio-api/operator-tomography"


def test_fixed_buckets_and_snapshot_are_detached(monkeypatch):
    times = iter([0, 0.9, 0, 1, 0, 5, 0, 15, 0, 45])
    monkeypatch.setattr(ot, "monotonic", lambda: next(times))
    m = ot.OperationalTomography()
    for _ in range(5):
        start = m.begin("private_buffered")
        m.finish("private_buffered", start, "complete")
    m.reject("private_buffered", "capacity")
    row = m.snapshot()["routes"]["private_buffered"]
    assert row["provider_phase_started"] == 5
    assert row["provider_phase_active"] == 0
    assert row["peak_provider_phase_active"] == 1
    assert row["provider_phase_duration_buckets"] == dict.fromkeys(ot.DURATION_BUCKETS, 1)
    assert row["outcomes"]["complete"] == 5
    row["outcomes"]["complete"] = 0
    assert m.snapshot()["routes"]["private_buffered"]["outcomes"]["complete"] == 5


@pytest.mark.parametrize("status,finish,outcome", [
    (200, "stop", "complete"), (200, "length", "truncated"),
    (429, "stop", "provider_capacity"), (402, "stop", "provider_rejected"),
    (200, "tool_calls", "invalid_response"),
])
def test_real_buffered_route_observed_once(monkeypatch, status, finish, outcome):
    calls = []

    def provider(request):
        calls.append(request)
        return httpx.Response(status, json={"choices": [{
            "message": {"content": "PRIVATE_MODEL_ANSWER"}, "finish_reason": finish,
        }]})

    with configured(monkeypatch, provider) as client:
        assert client.get(PATH).status_code == 401
        before = client.get(PATH, headers=AUTH).json()
        assert before["routes"]["private_buffered"]["provider_phase_started"] == 0
        assert client.post("/studio-api/respond", json=BODY).status_code == 401
        assert client.post("/studio-api/respond", json={**BODY, "consent": False},
                           headers=AUTH).status_code == 422
        client.post("/studio-api/respond", json=BODY, headers=AUTH)
        result = client.get(PATH, headers=AUTH)
        assert result.status_code == 200 and result.headers["cache-control"] == "no-store"
        row = result.json()["routes"]["private_buffered"]
        assert row["provider_phase_started"] == 1
        assert row["provider_phase_active"] == 0
        assert row["outcomes"][outcome] == 1 and sum(row["outcomes"].values()) == 1
        assert sum(row["provider_phase_duration_buckets"].values()) == 1
        assert len(calls) == 1
        assert "PRIVATE_MODEL_ANSWER" not in result.text
        assert BODY["messages"][0]["content"] not in result.text
        assert "provider-secret-not-for-browser" not in result.text
        assert result.json()["cost_verified"] is False
        assert result.json()["client_delivery_verified"] is False
        assert result.json()["authority"] == "none"


def test_budget_rejection_distinct_from_provider_attempt(monkeypatch):
    monkeypatch.setenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", "0")
    with configured(monkeypatch, lambda _: pytest.fail("unexpected provider")) as client:
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 429
        row = client.get(PATH, headers=AUTH).json()["routes"]["private_buffered"]
        assert row["provider_phase_started"] == 0
        assert row["local_rejections"]["budget"] == 1


@pytest.mark.parametrize("finish,expected", [("stop", "complete"), ("length", "truncated"),
                                               (None, "invalid_response")])
def test_stream_terminal_observation_not_http_success(monkeypatch, finish, expected):
    monkeypatch.setenv("NEXUS_MODEL_STREAMING", "1")
    wire = sse({"content": "PRIVATE_STREAM"}) + (sse({}, finish) + DONE if finish else b"")
    with configured(monkeypatch, lambda _: httpx.Response(
        200, headers={"content-type": "text/event-stream"}, content=wire,
    )) as client:
        config = client.get("/studio-api/status").json()["configuration_id"]
        response = client.post("/studio-api/respond-stream",
                               json={**BODY, "configuration_id": config}, headers=AUTH)
        assert response.status_code == 200
        report = client.get(PATH, headers=AUTH).json()
        row = report["routes"]["private_stream"]
        assert row["provider_phase_started"] == 1
        assert row["provider_phase_active"] == 0
        assert row["outcomes"][expected] == 1
        assert report["routes"]["private_buffered"]["provider_phase_started"] == 0
        assert "PRIVATE_STREAM" not in json.dumps(report)


def test_public_observation_is_separate_and_operator_only(monkeypatch):
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_CHAT", "1")
    monkeypatch.setenv("NEXUS_STUDIO_ORIGIN", model.PUBLIC_STUDIO_ORIGIN)
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_ID", "test/model:free")
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_API_KEY", "synthetic-public-only")
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", AUTH["authorization"].removeprefix("Bearer "))
    with TestClient(main.app) as client:
        original = client.app.state.client
        upstream = httpx.AsyncClient(transport=httpx.MockTransport(lambda _: httpx.Response(
            200, json={"model": "test/model:free", "usage": {"cost": 0},
                       "choices": [{"message": {"content": "PRIVATE_PUBLIC"}, "finish_reason": "stop"}]},
        )))
        client.app.state.client = upstream
        try:
            status = client.get("/studio-api/public/status").json()
            body = {**BODY, "configuration_id": status["configuration_id"],
                    "max_output_tokens": 512}
            assert client.post("/studio-api/public/respond", json=body,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN}).status_code == 200
            assert client.get(PATH).status_code == 401
            report = client.get(PATH, headers=AUTH).json()
            assert report["routes"]["public_buffered"]["outcomes"]["complete"] == 1
            assert report["routes"]["private_buffered"]["provider_phase_started"] == 0
            assert "PRIVATE_PUBLIC" not in json.dumps(report)
        finally:
            client.portal.call(upstream.aclose)
            client.app.state.client = original


def test_counters_reset_per_process_instance():
    m = ot.OperationalTomography()
    start = m.begin("private_stream")
    m.finish("private_stream", start, "interrupted")
    assert m.snapshot()["routes"]["private_stream"]["outcomes"]["interrupted"] == 1
    assert ot.OperationalTomography().snapshot()["routes"]["private_stream"]["provider_phase_started"] == 0
