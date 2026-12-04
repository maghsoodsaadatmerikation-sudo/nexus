"""Bounded adaptive admission tests; all providers are synthetic."""
import httpx
import pytest

from adaptive_homeostasis import AdaptiveHomeostasis, ENV
from test_studio_model import configured, BODY, AUTH

PATH = "/studio-api/operator-tomography"


def test_disabled_and_slot_isolation():
    disabled = AdaptiveHomeostasis()
    for _ in range(3):
        disabled.observe_capacity("primary")
    assert disabled.retry_after("primary") == 0
    enabled = AdaptiveHomeostasis(enabled=True, clock=lambda: 100.0)
    enabled.observe_capacity("primary")
    assert enabled.retry_after("primary") == 0
    enabled.observe_capacity("primary")
    assert enabled.retry_after("primary") == 30
    assert all(enabled.retry_after(s) == 0 for s in ("secondary", "tertiary", "public"))


@pytest.mark.parametrize("gap,expected", [(59, 30), (60, 30), (61, 0)])
def test_signal_window_and_cooldown_expiry(gap, expected):
    clock = [100.0]
    h = AdaptiveHomeostasis(enabled=True, clock=lambda: clock[0])
    h.observe_capacity("public")
    clock[0] += gap
    h.observe_capacity("public")
    assert h.retry_after("public") == expected
    if expected:
        clock[0] += 15
        h.observe_capacity("public")
        assert h.retry_after("public") == 15
        clock[0] += 15
        assert h.retry_after("public") == 0
        assert h.snapshot()["slots"]["public"]["cooldown_activations"] == 1
        h.observe_capacity("public")
        assert h.retry_after("public") == 0


@pytest.mark.parametrize("status", [429, 503, 529])
@pytest.mark.parametrize("streaming", [False, True])
def test_actual_admission_stops_before_budget_reservation(monkeypatch, status, streaming):
    monkeypatch.setenv(ENV, "1")
    if streaming:
        monkeypatch.setenv("NEXUS_MODEL_STREAMING", "1")
    calls = []

    def provider(request):
        calls.append(request)
        return httpx.Response(status, content=b"PRIVATE_PROVIDER_TEXT")

    with configured(monkeypatch, provider) as client:
        clock = [100.0]
        client.app.state.adaptive_homeostasis = AdaptiveHomeostasis(
            enabled=True, clock=lambda: clock[0])
        body = {**BODY, "configuration_id": client.get("/studio-api/status").json()["configuration_id"]}
        path = "/studio-api/respond-stream" if streaming else "/studio-api/respond"
        for _ in range(2):
            assert client.post(path, json=body, headers=AUTH).status_code == (200 if streaming else 503)
        assert len(calls) == 2
        before = client.app.state.model_budget.snapshot()
        blocked = client.post(path, json=body, headers=AUTH)
        assert blocked.status_code == 503
        assert blocked.headers["retry-after"] == "30"
        assert client.app.state.model_budget.snapshot() == before
        assert len(calls) == 2
        assert client.get(PATH).status_code == 401
        result = client.get(PATH, headers=AUTH)
        report = result.json()
        route = "private_stream" if streaming else "private_buffered"
        assert report["routes"][route]["local_rejections"]["cooldown"] == 1
        assert report["adaptive_homeostasis"]["slots"]["primary"]["retry_after_seconds"] == 30
        assert report["adaptive_homeostasis"]["automatic_retry"] is False
        assert "PRIVATE_PROVIDER_TEXT" not in result.text
        clock[0] += 30
        assert len(calls) == 2  # Expiry alone cannot dispatch a request.
        client.post(path, json=body, headers=AUTH)
        assert len(calls) == 3


def test_non_capacity_failures_never_trigger_cooldown(monkeypatch):
    monkeypatch.setenv(ENV, "1")
    calls = []

    def provider(request):
        calls.append(request)
        return httpx.Response(402)

    with configured(monkeypatch, provider) as client:
        for _ in range(3):
            assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 502
        assert len(calls) == 3
        assert client.get(PATH, headers=AUTH).json()["adaptive_homeostasis"]["slots"]["primary"]["retry_after_seconds"] == 0


def test_default_disabled_keeps_existing_behavior(monkeypatch):
    monkeypatch.delenv(ENV, raising=False)
    calls = []

    def provider(request):
        calls.append(request)
        return httpx.Response(429)

    with configured(monkeypatch, provider) as client:
        for _ in range(3):
            assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 503
        assert len(calls) == 3
        assert client.get(PATH, headers=AUTH).json()["adaptive_homeostasis"]["enabled"] is False
