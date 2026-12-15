import anyio
import httpx
import json
import pytest

from cloudflare_candidate import CloudflarePilotBudget, PilotGate, complete_candidate
from durable_model_budget import DurablePublicFreeBudget

ENV = {"NEXUS_CF_ACCOUNT_ID": "a" * 32, "NEXUS_CF_AI_TOKEN": "synthetic-token-" + "x" * 24}
GATE = PilotGate(True, True, True, True)
PROMPT = "A fictional test question."

@pytest.fixture
def budget(tmp_path):
    tmp_path.chmod(0o700)
    path = tmp_path / "cloudflare-pilot-attempts.counter"
    path.write_text("0\n")
    path.chmod(0o600)
    b = CloudflarePilotBudget(str(tmp_path))
    yield b
    b.close()

def call(budget, responder, **overrides):
    args = dict(gate=GATE, selected_provider="cloudflare", consented_provider="cloudflare",
                prompt=PROMPT, consented_prompt=PROMPT, env=ENV, budget=budget)
    args.update(overrides)
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(responder), trust_env=False) as client:
            return await complete_candidate(client, **args)
    return anyio.run(run)

def forbid(req):
    pytest.fail("unexpected provider contact")

def ok(req):
    assert req.url.host == "api.cloudflare.com"
    assert req.url.path.endswith("/ai/run/@cf/google/gemma-4-26b-a4b-it")
    body = json.loads(req.content)
    assert body["messages"] == [{"role": "user", "content": PROMPT}]
    assert body["store"] is False
    assert body["max_completion_tokens"] == 512
    return httpx.Response(200, json={"success": True, "result": {"choices": [
        {"finish_reason": "stop", "message": {"role": "assistant", "content": "Fictional answer."}}]}})

@pytest.mark.parametrize("changes,status", [
    ({"gate": PilotGate()}, "PILOT_DISABLED"),
    ({"gate": PilotGate(True, True, False, True)}, "PILOT_DISABLED"),
    ({"selected_provider": "openrouter"}, "EXPLICIT_DESTINATION_REQUIRED"),
    ({"consented_provider": "openrouter"}, "EXPLICIT_DESTINATION_REQUIRED"),
    ({"consented_prompt": "different"}, "EXACT_PROMPT_CONSENT_REQUIRED"),
    ({"prompt": "x"*4097, "consented_prompt": "x"*4097}, "PROMPT_LIMIT"),
    ({"env": {}}, "PRIVATE_CONFIGURATION_REQUIRED"),
])
def test_gates_never_send_or_reserve(budget, changes, status):
    assert call(budget, forbid, **changes).status == status
    assert budget.snapshot() == (8, 0)

def test_separate_persistent_budget_and_no_billing_claim(budget, tmp_path):
    path = tmp_path / "public-free-attempts.counter"
    path.write_text("0\n")
    path.chmod(0o600)
    other = DurablePublicFreeBudget(str(tmp_path), 8)
    try:
        for _ in range(8):
            result = call(budget, ok)
            assert result.status == "ANSWER_COST_UNVERIFIED"
            assert result.answer == "Fictional answer." and result.billing_verified is False
        assert other.snapshot() == (8, 0)
        assert call(budget, forbid).status == "PILOT_BUDGET_CLOSED"
        reopened = CloudflarePilotBudget(str(tmp_path))
        try:
            assert call(reopened, forbid).status == "PILOT_BUDGET_CLOSED"
        finally:
            reopened.close()
    finally:
        other.close()

@pytest.mark.parametrize("status", [401, 402, 403, 429])
def test_provider_fault_persists_without_fallback(budget, tmp_path, status):
    assert call(budget, lambda req: httpx.Response(status)).status == "PILOT_SUSPENDED"
    reopened = CloudflarePilotBudget(str(tmp_path))
    try:
        assert call(reopened, forbid).status == "PILOT_BUDGET_CLOSED"
    finally:
        reopened.close()

def test_missing_counter_fails_closed(tmp_path):
    tmp_path.chmod(0o700)
    b = CloudflarePilotBudget(str(tmp_path))
    try:
        assert call(b, forbid).status == "PILOT_BUDGET_CLOSED"
    finally:
        b.close()

def test_failure_consumes_slot_and_never_redirects(budget):
    calls = []
    def responder(req):
        calls.append(req)
        return httpx.Response(302, headers={"Location": "https://example.invalid"})
    assert call(budget, responder).status == "PROVIDER_UNAVAILABLE"
    assert len(calls) == 1
    assert budget.snapshot() == (7, 0)
