import os

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

import cloudflare_pilot_chat as pilot
from cloudflare_candidate import CandidateResult

AUTH = {"Authorization": "Bearer " + "x"*40}
PREVIEW = "/studio-api/operator/cloudflare-preview"
RESPOND = "/studio-api/operator/cloudflare-respond"
DATA = {"provider": "cloudflare", "prompt": "Fictional test."}

@pytest.fixture
def setup(monkeypatch, tmp_path):
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", "x"*40)
    monkeypatch.setenv("NEXUS_CF_ACCOUNT_ID", "a"*32)
    monkeypatch.setenv("NEXUS_CF_AI_TOKEN", "t"*32)
    monkeypatch.setenv("NEXUS_CF_PILOT_BUDGET_DIR", str(tmp_path))
    for flag in pilot.GATE_FLAGS:
        monkeypatch.setenv(flag, "1")
    tmp_path.chmod(0o700)
    counter = tmp_path / "cloudflare-pilot-attempts.counter"
    counter.write_text("0\n")
    counter.chmod(0o600)
    app = FastAPI()
    pilot.register(app)
    calls = []
    async def fake(client, **kwargs):
        calls.append(kwargs["prompt"])
        assert kwargs["budget"].reserve()
        return CandidateResult("ANSWER_COST_UNVERIFIED", "Mock response")
    monkeypatch.setattr(pilot, "complete_candidate", fake)
    return TestClient(app), calls, counter

def review(client):
    response = client.post(PREVIEW, headers=AUTH, json=DATA)
    assert response.status_code == 200
    assert response.json()["destination"] == "api.cloudflare.com"
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["billing_verified"] is False
    return response.json()["review_id"]

def test_disabled_and_unauthenticated(setup, monkeypatch):
    client, calls, counter = setup
    assert client.post(PREVIEW, json=DATA).status_code == 401
    monkeypatch.delenv("NEXUS_CF_PILOT_ENABLED")
    assert client.post(PREVIEW, headers=AUTH, json=DATA).status_code == 503
    assert not calls and counter.read_text() == "0\n"

def test_one_use_review(setup):
    client, calls, counter = setup
    rid = review(client)
    body = dict(DATA, review_id=rid, consent=True)
    assert client.post(RESPOND, headers=AUTH, json=dict(body, consent=False)).status_code == 422
    response = client.post(RESPOND, headers=AUTH, json=body)
    assert response.status_code == 200
    assert response.json()["text"] == "Mock response"
    assert response.json()["billing_verified"] is False
    assert client.post(RESPOND, headers=AUTH, json=body).status_code == 409
    assert calls == [DATA["prompt"]] and counter.read_text() == "1\n"

def test_changed_prompt_or_credentials_never_sent(setup, monkeypatch):
    client, calls, counter = setup
    rid = review(client)
    assert client.post(RESPOND, headers=AUTH, json=dict(DATA, prompt="Changed", review_id=rid, consent=True)).status_code == 409
    rid = review(client)
    monkeypatch.setenv("NEXUS_CF_AI_TOKEN", "z"*32)
    assert client.post(RESPOND, headers=AUTH, json=dict(DATA, review_id=rid, consent=True)).status_code == 409
    assert not calls and counter.read_text() == "0\n"

def test_expired_review_and_missing_budget(setup, monkeypatch):
    client, calls, counter = setup
    monkeypatch.setattr(pilot, "monotonic", lambda: 10)
    rid = review(client)
    monkeypatch.setattr(pilot, "monotonic", lambda: 131)
    assert client.post(RESPOND, headers=AUTH, json=dict(DATA, review_id=rid, consent=True)).status_code == 409
    counter.unlink()
    assert client.post(PREVIEW, headers=AUTH, json=DATA).status_code == 503
    assert not calls
