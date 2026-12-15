import anyio
import httpx
import pytest
import json
from cloudflare_free_probe import probe, ACK, MODEL

ENV = {"NEXUS_CF_ACCOUNT_ID": "a" * 32, "NEXUS_CF_AI_TOKEN": "synthetic-token-" + "x" * 24}

def call(env, language, approval, responder):
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(responder)) as client:
            return await probe(client, env, language, approval)
    return anyio.run(run)

def test_disabled_and_bad_config_never_contact_provider():
    def forbidden(req):
        pytest.fail("unexpected provider contact")
    assert call(ENV, "fa", "", forbidden) == "OWNER_FREE_PLAN_CONFIRMATION_REQUIRED"
    assert call({}, "fa", ACK, forbidden) == "PRIVATE_CONFIGURATION_REQUIRED"
    assert call({**ENV, "NEXUS_CF_ACCOUNT_ID": "../bad"}, "fa", ACK, forbidden) == "PRIVATE_CONFIGURATION_REQUIRED"
    assert call(ENV, "xx", ACK, forbidden) == "UNSUPPORTED_SAMPLE"

@pytest.mark.parametrize("language,answer", [
    ("fa", "برنامه ریزی روزانه به مدیریت زمان و تمرکز کمک می کند."),
    ("en", "Daily planning helps organize tasks and manage time."),
])
def test_one_fixed_synthetic_call(language, answer):
    calls = []
    def responder(req):
        calls.append(req)
        assert req.method == "POST"
        assert str(req.url) == f"https://api.cloudflare.com/client/v4/accounts/{'a'*32}/ai/run/{MODEL}"
        assert req.headers["authorization"] == "Bearer " + ENV["NEXUS_CF_AI_TOKEN"]
        body = json.loads(req.content)
        assert body["max_completion_tokens"] == 512 and body["stream"] is False and body["store"] is False
        assert body["chat_template_kwargs"] == {"enable_thinking": False}
        assert len(body["messages"]) == 1
        return httpx.Response(200, json={"success": True, "result": {"choices": [{"finish_reason": "stop", "message": {"role": "assistant", "content": answer}}]}})
    assert call(ENV, language, ACK, responder) == "SYNTHETIC_ANSWER_ACCEPTED_COST_UNVERIFIED"
    assert len(calls) == 1

@pytest.mark.parametrize("code,expected", [(402,"BILLING_OR_PLAN_REJECTED"),(429,"QUOTA_OR_RATE_LIMIT"),(503,"PROVIDER_BUSY"),(302,"PROVIDER_REJECTED")])
def test_failures_never_retry(code, expected):
    calls = []
    def responder(req):
        calls.append(req)
        return httpx.Response(code, headers={"Location": "https://example.invalid"}, content=b"PRIVATE")
    assert call(ENV, "fa", ACK, responder) == expected
    assert len(calls) == 1

def test_invalid_and_wrong_language():
    assert call(ENV, "fa", ACK, lambda r: httpx.Response(200,json={"success":False})) == "INVALID_RESPONSE"
    assert call(ENV, "fa", ACK, lambda r: httpx.Response(200,json={"success":True,"result":{"choices":[{"finish_reason":"stop","message":{"role":"assistant","content":"Unrelated English text."}}]}})) == "SAMPLE_LANGUAGE_OR_TOPIC_UNVERIFIED"


@pytest.mark.parametrize("reason,extra,expected", [
    ("length", {}, "SAMPLE_TOKEN_LIMIT"),
    ("content_filter", {}, "SAMPLE_NON_STOP_FINISH"),
    (None, {}, "SAMPLE_NON_STOP_FINISH"),
    ("stop", {"content": " "}, "SAMPLE_EMPTY_TEXT"),
    ("stop", {"tool_calls": [{"id": "synthetic"}]}, "INVALID_RESPONSE"),
    ("stop", {"role": "user"}, "INVALID_RESPONSE"),
])
def test_incomplete_or_non_text_reply_is_not_a_pass(reason, extra, expected):
    message = {"role": "assistant", "content": "Daily planning helps manage time.", **extra}
    reply = {"success": True, "result": {"choices": [{"finish_reason": reason, "message": message}]}}
    assert call(ENV, "en", ACK, lambda r: httpx.Response(200, json=reply)) == expected


@pytest.mark.parametrize("status,expected", [("SYNTHETIC_ANSWER_ACCEPTED_COST_UNVERIFIED", 0), ("SAMPLE_TOKEN_LIMIT", 1)])
def test_cli_exit_status_and_no_billing_claim(monkeypatch, capsys, status, expected):
    import cloudflare_free_probe as module
    async def fake_probe(*args):
        return status
    monkeypatch.setattr(module, "probe", fake_probe)
    assert anyio.run(module.run, "fa", ACK) == expected
    report = json.loads(capsys.readouterr().out)
    assert report["status"] == status
    assert report["billing_verified"] is False
    assert report["public_route_enabled"] is False
    assert report["max_completion_tokens"] == 512
    assert report["thinking_requested"] is False
