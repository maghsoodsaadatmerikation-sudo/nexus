from contextlib import contextmanager
import json

import anyio
import httpx
import pytest
from fastapi.testclient import TestClient
import main
import studio_model as model

TOKEN='studio-access-token-01234567890123456789'
AUTH={'authorization':'Bearer '+TOKEN}
BODY={'consent':True,'configuration_id':model.configuration_id(('https://provider.example/v1/chat/completions','configured-test-model')),'messages':[{'role':'user','content':'Reviewed exact prompt'}]}

@contextmanager
def configured(monkeypatch, handler=None):
    monkeypatch.setenv('NEXUS_MODEL_URL','https://provider.example/v1/chat/completions')
    monkeypatch.setenv('NEXUS_MODEL_ID','configured-test-model')
    monkeypatch.setenv('NEXUS_STUDIO_TOKEN',TOKEN)
    monkeypatch.setenv('NEXUS_MODEL_API_KEY','provider-secret-not-for-browser')
    with TestClient(main.app) as client:
        original=client.app.state.client
        upstream=httpx.AsyncClient(transport=httpx.MockTransport(handler or (lambda _:httpx.Response(200,json={'choices':[{'message':{'content':'Model draft'},'finish_reason':'stop'}]}))))
        client.app.state.client=upstream
        try:yield client
        finally:client.portal.call(upstream.aclose);client.app.state.client=original


def test_unconfigured_status_and_request_are_honest(monkeypatch):
    monkeypatch.delenv('NEXUS_MODEL_URL',raising=False)
    with TestClient(main.app) as c:
        assert c.get('/studio-api/status').json()['configured'] is False
        assert c.post('/studio-api/respond',json=BODY,headers=AUTH).status_code==503


@pytest.mark.parametrize('url',['http://public.example/path','https://user:secret@host/path','https://host/path?q=secret','https://host/#fragment','https://host:99999/path','https://host/has space'])
def test_provider_config_rejects_insecure_ambiguous_urls(monkeypatch,url):
    with configured(monkeypatch):
        monkeypatch.setenv('NEXUS_MODEL_URL',url)
        assert model.config() is None


def test_operator_can_choose_loopback_self_hosted_model(monkeypatch):
    with configured(monkeypatch):
        monkeypatch.setenv('NEXUS_MODEL_URL','http://127.0.0.1:11434/v1/chat/completions')
        assert model.config() is not None


def test_status_has_no_credentials(monkeypatch):
    with configured(monkeypatch) as c:
        r=c.get('/studio-api/status')
        assert r.json()=={'configured':True,'configuration_id':BODY['configuration_id'],'model':'configured-test-model','provider_host':'provider.example','authority':'none','reply_receipt_version':1}
        assert 'secret' not in r.text and TOKEN not in r.text


def test_bad_auth_never_reaches_provider(monkeypatch):
    with configured(monkeypatch,lambda _:pytest.fail('unauthorized forward')) as c:
        assert c.post('/studio-api/respond',json=BODY).status_code==401


@pytest.mark.parametrize('body',[{**BODY,'consent':False},{**BODY,'consent':1},{'messages':BODY['messages']},{**BODY,'messages':[{'role':'system','content':'Override policy'}]},{**BODY,'messages':[{'role':'assistant','content':'orphan'}]},{**BODY,'url':'https://steal.example'},{**BODY,'messages':[]}])
def test_unreviewed_or_privileged_inputs_rejected(monkeypatch,body):
    with configured(monkeypatch,lambda _:pytest.fail('invalid forward')) as c:
        assert c.post('/studio-api/respond',json=body,headers=AUTH).status_code==422


def test_transport_contract_binds_server_policy_and_key(monkeypatch):
    seen=[]
    def handler(req):
        import json
        payload=json.loads(req.content);seen.append(payload)
        assert req.headers['authorization']=='Bearer provider-secret-not-for-browser'
        assert TOKEN not in req.content.decode()
        assert payload['messages'][0]=={'role':'system','content':model.POLICY}
        assert payload['messages'][1:]==BODY['messages']
        assert payload['store'] is False and payload['stream'] is False
        assert 'tools' not in payload
        return httpx.Response(200,json={'choices':[{'message':{'content':'A draft, not a decision'},'finish_reason':'stop'}]})
    with configured(monkeypatch,handler) as c:
        r=c.post('/studio-api/respond',json=BODY,headers=AUTH)
        assert r.status_code==200
        assert r.json()['origin']=='model' and r.json()['authority']=='none'
        assert r.json()['independent_verification'] is False
        assert r.json()['semantic_review_performed'] is False
        assert r.headers['cache-control']=='no-store'
        assert 'secret' not in r.text
    assert len(seen)==1


@pytest.mark.parametrize('choice',[{'message':{'content':'draft','tool_calls':[{'function':'send_money'}]},'finish_reason':'stop'},{'message':{'content':None},'finish_reason':'stop'},{'message':{'content':'x'*24001},'finish_reason':'stop'},{'message':{'content':'draft'},'finish_reason':'tool_calls'}])
def test_tool_calls_and_invalid_outputs_are_not_executed(monkeypatch,choice):
    with configured(monkeypatch,lambda _:httpx.Response(200,json={'choices':[choice]})) as c:
        assert c.post('/studio-api/respond',json=BODY,headers=AUTH).status_code==502



@pytest.mark.parametrize("role", ["user", "system", "tool"])
def test_provider_cannot_masquerade_as_non_assistant_role(monkeypatch, role):
    with configured(monkeypatch, lambda _: httpx.Response(200, json={
        "choices": [{"message": {"role": role, "content": "Untrusted role"}, "finish_reason": "stop"}],
    })) as c:
        assert c.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 502


def test_ambiguous_provider_choices_are_rejected(monkeypatch):
    choice = {"message": {"role": "assistant", "content": "Draft"}, "finish_reason": "stop"}
    with configured(monkeypatch, lambda _: httpx.Response(200, json={
        "choices": [choice, choice],
    })) as c:
        response = c.post("/studio-api/respond", json=BODY, headers=AUTH)
        assert response.status_code == 502
        assert response.json()["detail"] == "Invalid text-only model response"


@pytest.mark.parametrize("content,code", [
    ("🌙" * 12000, 200),  # 24,000 UTF-16 code units, but 12,000 Python code points.
    ("🌙" * 12001, 502),  # 24,002 UTF-16 code units; reject before browser storage.
    ("a" * 24000, 200),
    ("a" * 24001, 502),
])
def test_buffered_model_reply_matches_browser_unicode_limit(monkeypatch, content, code):
    # UTF-8 bytes avoid JSON's optional ASCII escaping inflating the mock provider body.
    raw = json.dumps({"choices": [{"message": {"role": "assistant", "content": content},
                                  "finish_reason": "stop"}]}, ensure_ascii=False).encode("utf-8")
    with configured(monkeypatch, lambda _: httpx.Response(
        200, content=raw, headers={"content-type": "application/json"},
    )) as c:
        response = c.post("/studio-api/respond", json=BODY, headers=AUTH)
        assert response.status_code == code
        if code == 200:
            assert response.json()["text"] == content


def test_policy_requires_direct_answers_and_honest_source_limits(monkeypatch):
    assert "user's language" in model.POLICY
    assert "concrete, checkable steps" in model.POLICY
    assert "excerpts are incomplete" in model.POLICY
    assert "interpret short follow-ups in context" in model.POLICY
    assert "directly in the chat by default" in model.POLICY
    assert "Never claim an unavailable tool ran" in model.POLICY
    assert "missed requirements, contradictions, arithmetic" in model.POLICY
    assert "unit errors, unsupported factual claims, and invented execution receipts" in model.POLICY
    assert "Correct concrete defects within the same response" in model.POLICY
    assert "planned, attempted, locally observed and independently verified results" in model.POLICY
    assert "a user's approval as evidence of completion" in model.POLICY
    assert "Do not claim independent verification from this self-check" in model.POLICY
    assert "reassess affected conclusions" in model.POLICY
    assert "preserve unaffected supported conclusions" in model.POLICY
    assert "do not establish truth or independence" in model.POLICY
    assert "Do not force objections or suppress relevant contrary evidence" in model.POLICY
    assert "most useful next check without claiming it was performed" in model.POLICY
    with configured(monkeypatch, lambda req: httpx.Response(200, json={
        "choices": [{"message": {"role": "assistant", "content": "Reviewed draft"},
                     "finish_reason": "stop"}],
    })) as c:
        assert c.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 200


def test_quality_self_check_does_not_trigger_extra_inference(monkeypatch):
    calls = []

    def handler(req):
        payload = json.loads(req.content)
        calls.append(payload)
        assert payload["messages"][0]["content"] == model.POLICY
        assert payload["messages"][1:] == BODY["messages"]
        return httpx.Response(200, json={
            "choices": [{"message": {"role": "assistant", "content": "An action was planned, not executed."},
                         "finish_reason": "stop"}],
        })

    with configured(monkeypatch, handler) as client:
        response = client.post("/studio-api/respond", json=BODY, headers=AUTH)
        assert response.status_code == 200
        assert response.json()["text"] == "An action was planned, not executed."
        assert response.json()["authority"] == "none"
    assert len(calls) == 1


def test_oversized_input_is_rejected(monkeypatch):
    with configured(monkeypatch,lambda _:pytest.fail('oversized forward')) as c:
        assert c.post('/studio-api/respond',content=b'x'*96001,headers={**AUTH,'content-type':'application/json'}).status_code==413


def test_upstream_redirect_not_followed(monkeypatch):
    calls=[]
    def handler(req):calls.append(req);return httpx.Response(307,headers={'location':'https://steal.example'})
    with configured(monkeypatch,handler) as c:
        assert c.post('/studio-api/respond',json=BODY,headers=AUTH).status_code==502
    assert len(calls)==1


def test_capacity_is_released_on_invalid_input(monkeypatch):
    with configured(monkeypatch) as c:
        for _ in range(8):assert c.post('/studio-api/respond',json={},headers=AUTH).status_code==422
        assert c.post('/studio-api/respond',json=BODY,headers=AUTH).status_code==200


def test_changed_provider_requires_new_review(monkeypatch):
    with configured(monkeypatch,lambda _:pytest.fail('stale configuration forwarded')) as c:
        monkeypatch.setenv('NEXUS_MODEL_ID','changed-model')
        assert c.post('/studio-api/respond',json=BODY,headers=AUTH).status_code==409


def test_provider_settings_snapshot_is_frozen_and_secret_safe(monkeypatch):
    from dataclasses import FrozenInstanceError
    with configured(monkeypatch):
        settings = model.read_model_settings()
        assert settings is not None and settings.adapter == "generic"
        assert settings.provider_api_key == "provider-secret-not-for-browser"
        assert settings.studio_token == TOKEN
        assert settings.policy == model.POLICY
        assert "provider-secret-not-for-browser" not in repr(settings)
        assert TOKEN not in repr(settings)
        with pytest.raises(FrozenInstanceError):
            settings.adapter = "gemini"
        assert model.config() == (settings.endpoint, settings.model_id,
                                  settings.studio_token, settings.provider_host)


@pytest.mark.parametrize("initial_kind", ["generic", "gemini"])
def test_mid_request_rotation_does_not_mix_provider_key_adapter_or_policy(monkeypatch, initial_kind):
    monkeypatch.setenv("NEXUS_MODEL_ADAPTER", initial_kind)
    seen = []
    old_policy = model.POLICY
    def handler(req):
        seen.append((str(req.url), req.headers.get("authorization"), json.loads(req.content)))
        return httpx.Response(200, json={"choices": [
            {"message": {"role": "assistant", "content": "Snapshot accepted"},
             "finish_reason": "stop"},
        ]})

    with configured(monkeypatch, handler) as c:
        if initial_kind == "gemini":
            monkeypatch.setenv("NEXUS_MODEL_URL", model.GEMINI_CHAT_COMPLETIONS)
        original = model.read_model_settings()
        assert original is not None and original.adapter == initial_kind
        reviewed = {**BODY, "configuration_id": model.configuration_id(original)}
        unmodified_reader = model.read_bounded_body
        switched = False

        async def rotate_after_read(*args, **kwargs):
            nonlocal switched
            result = await unmodified_reader(*args, **kwargs)
            if not switched:
                switched = True
                other = "gemini" if initial_kind == "generic" else "generic"
                monkeypatch.setenv("NEXUS_MODEL_ADAPTER", other)
                monkeypatch.setenv("NEXUS_MODEL_URL",
                                   model.GEMINI_CHAT_COMPLETIONS if other == "gemini"
                                   else "https://other-provider.example/v1/chat/completions")
                monkeypatch.setenv("NEXUS_MODEL_ID", "new-model-after-review")
                monkeypatch.setenv("NEXUS_MODEL_API_KEY", "rotated-upstream-secret")
                monkeypatch.setenv("NEXUS_STUDIO_TOKEN", "new-studio-token-01234567890123456789")
                monkeypatch.setenv("NEXUS_MODEL_STREAMING", "1")
                monkeypatch.setattr(model, "POLICY", old_policy + " Rotated policy.")
            return result

        monkeypatch.setattr(model, "read_bounded_body", rotate_after_read)
        response = c.post("/studio-api/respond", json=reviewed, headers=AUTH)
        assert response.status_code == 200, response.text
        assert response.json()["text"] == "Snapshot accepted"
        assert response.json()["model"] == original.model_id
        assert len(seen) == 1
        destination, provider_auth, payload = seen[0]
        assert destination == original.endpoint
        assert provider_auth == "Bearer provider-secret-not-for-browser"
        assert payload["model"] == original.model_id
        assert payload["messages"][0] == {"role": "system", "content": old_policy}
        assert payload["max_tokens" if initial_kind == "gemini" else "max_completion_tokens"] == 2048
        assert ("store" not in payload) if initial_kind == "gemini" else (payload["store"] is False)
        assert "rotated-upstream-secret" not in json.dumps(payload)
        assert c.get("/studio-api/status").json()["configuration_id"] != reviewed["configuration_id"]
        assert c.post("/studio-api/respond", json=reviewed, headers=AUTH).status_code == 401
        updated_auth = {"authorization": "Bearer new-studio-token-01234567890123456789"}
        assert c.post("/studio-api/respond", json=reviewed, headers=updated_auth).status_code == 409
        assert len(seen) == 1


def test_policy_change_invalidates_review_and_does_not_contact_provider(monkeypatch):
    calls = []
    def handler(req):
        calls.append(json.loads(req.content))
        return httpx.Response(200, json={"choices": [
            {"message": {"role": "assistant", "content": "Current policy answer"},
             "finish_reason": "stop"},
        ]})
    with configured(monkeypatch, handler) as c:
        old_id = c.get("/studio-api/status").json()["configuration_id"]
        assert old_id == BODY["configuration_id"]
        monkeypatch.setattr(model, "POLICY", model.POLICY + " Updated reviewed constraints.")
        new_id = c.get("/studio-api/status").json()["configuration_id"]
        assert new_id != old_id
        assert c.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 409
        assert not calls
        response = c.post("/studio-api/respond",
                          json={**BODY, "configuration_id": new_id}, headers=AUTH)
        assert response.status_code == 200
        assert calls[0]["messages"][0]["content"] == model.POLICY



def test_operator_readiness_requires_single_valid_studio_bearer_without_provider_contact(monkeypatch):
    monkeypatch.setenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", "2")
    with configured(monkeypatch, lambda _: pytest.fail("diagnostics contacted provider")) as client:
        endpoint = "/studio-api/operator-readiness"
        assert client.get(endpoint).status_code == 401
        assert client.get(endpoint, headers={"authorization": "Bearer wrong"}).status_code == 401
        assert client.get(endpoint, headers={"authorization": "Basic " + TOKEN}).status_code == 401
        duplicate_headers = [("authorization", "Bearer " + TOKEN),
                             ("authorization", "Bearer " + TOKEN)]
        assert client.get(endpoint, headers=duplicate_headers).status_code == 401
        assert client.app.state.model_budget.snapshot()["attempted"] == 0


def test_operator_readiness_is_redacted_offline_and_uses_atomic_budget_snapshot(monkeypatch):
    monkeypatch.setenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", "2")
    calls = []
    def handler(request):
        calls.append(request)
        return httpx.Response(200, json={"choices": [
            {"message": {"role": "assistant", "content": "Accepted text"},
             "finish_reason": "stop"}]})
    with configured(monkeypatch, handler) as client:
        endpoint = "/studio-api/operator-readiness"
        ready = client.get(endpoint, headers=AUTH)
        assert ready.status_code == 200
        assert ready.headers["cache-control"] == "no-store"
        payload = ready.json()
        assert payload == {
            "readiness": "READY_TO_TEST",
            "configuration_valid": True,
            "model": "configured-test-model",
            "provider_host": "provider.example",
            "adapter": "generic",
            "streaming": False,
            "local_request_budget": {"limit": 2, "attempted": 0, "remaining": 2},
            "budget_scope": "one_process_until_restart",
            "provider_live_verification": "NOT_RECORDED",
            "provider_contact_attempted": False,
            "operator_next_step": "explicit_single_probe_smoke",
            "authority": "none",
        }
        for secret in [TOKEN, "provider-secret-not-for-browser",
                       "https://provider.example/v1/chat/completions"]:
            assert secret not in ready.text
        assert not calls
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 200
        state = client.get(endpoint, headers=AUTH).json()
        assert state["local_request_budget"] == {"limit": 2, "attempted": 1, "remaining": 1}
        assert state["provider_live_verification"] == "NOT_RECORDED"
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 200
        exhausted = client.get(endpoint, headers=AUTH).json()
        assert exhausted["readiness"] == "LOCAL_BUDGET_EXHAUSTED"
        assert exhausted["local_request_budget"] == {"limit": 2, "attempted": 2, "remaining": 0}
        assert exhausted["operator_next_step"] == "restart_or_set_provider_quota"
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 429
        assert len(calls) == 2
        assert client.get(endpoint, headers=AUTH).json()["local_request_budget"] == exhausted["local_request_budget"]


def test_operator_readiness_is_available_without_provider_when_studio_token_is_valid(monkeypatch):
    monkeypatch.delenv("NEXUS_MODEL_URL", raising=False)
    monkeypatch.delenv("NEXUS_MODEL_ID", raising=False)
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", TOKEN)
    monkeypatch.setenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", "1")
    with TestClient(main.app) as client:
        response = client.get("/studio-api/operator-readiness", headers=AUTH)
        assert response.status_code == 200
        payload = response.json()
        assert payload["readiness"] == "NOT_CONFIGURED"
        assert payload["configuration_valid"] is False
        assert payload["model"] is None and payload["provider_host"] is None
        assert payload["adapter"] is None and payload["streaming"] is False
        assert payload["operator_next_step"] == "configure_model_on_server"
        assert payload["local_request_budget"]["remaining"] == 1
        assert payload["provider_contact_attempted"] is False


def test_operator_readiness_unavailable_without_secure_studio_token(monkeypatch):
    monkeypatch.delenv("NEXUS_MODEL_URL", raising=False)
    monkeypatch.delenv("NEXUS_STUDIO_TOKEN", raising=False)
    with TestClient(main.app) as client:
        assert client.get("/studio-api/operator-readiness").status_code == 503
    monkeypatch.setenv("NEXUS_STUDIO_TOKEN", "short")
    with TestClient(main.app) as client:
        assert client.get("/studio-api/operator-readiness",
                          headers={"authorization": "Bearer short"}).status_code == 503


def test_operator_readiness_reports_gemini_without_verifying_remote_provider(monkeypatch):
    monkeypatch.setenv("NEXUS_MODEL_ADAPTER", "gemini")
    monkeypatch.setenv("NEXUS_MODEL_STREAMING", "1")
    with configured(monkeypatch, lambda _: pytest.fail("diagnostic reached Gemini")) as client:
        monkeypatch.setenv("NEXUS_MODEL_URL", model.GEMINI_CHAT_COMPLETIONS)
        response = client.get("/studio-api/operator-readiness", headers=AUTH)
        assert response.status_code == 200
        body = response.json()
        assert body["readiness"] == "READY_TO_TEST"
        assert body["provider_host"] == "generativelanguage.googleapis.com"
        assert body["adapter"] == "gemini" and body["streaming"] is True
        assert body["provider_live_verification"] == "NOT_RECORDED"
        assert body["provider_contact_attempted"] is False
        assert "provider-secret-not-for-browser" not in response.text


def test_operator_readiness_disabled_budget_never_claims_remote_availability(monkeypatch):
    monkeypatch.setenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", "0")
    with configured(monkeypatch, lambda _: pytest.fail("disabled diagnostic contacted provider")) as client:
        r = client.get("/studio-api/operator-readiness", headers=AUTH)
        assert r.status_code == 200
        assert r.json()["readiness"] == "LOCAL_BUDGET_EXHAUSTED"
        assert r.json()["local_request_budget"] == {"limit": 0, "attempted": 0, "remaining": 0}
        assert r.json()["provider_live_verification"] == "NOT_RECORDED"
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 429


def test_model_budget_defaults_to_small_local_attempt_limit_and_is_secret_safe(monkeypatch):
    monkeypatch.delenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", raising=False)
    budget = model.ModelRequestBudget()
    assert budget.limit == 32
    assert "secret" not in repr(budget)
    for _ in range(32):
        assert budget.reserve() is True
    assert budget.reserve() is False


@pytest.mark.parametrize("value", ["", "-1", "not-a-number", "4097", "99999999999",
                                     " 2 ", "9" * 5000, "0x1", "1.0"])
def test_malformed_model_budget_fail_closed_before_provider(monkeypatch, value):
    monkeypatch.setenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", value)
    calls = []
    def handler(request):
        calls.append(request)
        return httpx.Response(200, json={"choices": [
            {"message": {"content": "should never reach provider"}, "finish_reason": "stop"}]})
    with configured(monkeypatch, handler) as client:
        assert client.app.state.model_budget.limit == 0
        response = client.post("/studio-api/respond", json=BODY, headers=AUTH)
        assert response.status_code == 429
        assert response.headers.get("cache-control") == "no-store"
    assert not calls


def test_request_budget_charges_only_authorized_reviewed_upstream_attempts(monkeypatch):
    monkeypatch.setenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", "2")
    calls = []
    def handler(request):
        calls.append(request)
        return httpx.Response(200, json={"choices": [
            {"message": {"role": "assistant", "content": "Capped model draft"},
             "finish_reason": "stop"}]})
    with configured(monkeypatch, handler) as client:
        budget = client.app.state.model_budget
        assert budget.limit == 2
        assert client.post("/studio-api/respond", json=BODY).status_code == 401
        assert client.post("/studio-api/respond",
                           json={**BODY, "consent": False}, headers=AUTH).status_code == 422
        assert client.post("/studio-api/respond",
                           json={**BODY, "configuration_id": "0" * 64}, headers=AUTH).status_code == 409
        assert budget._attempted == 0
        for _ in range(2):
            reply = client.post("/studio-api/respond", json=BODY, headers=AUTH)
            assert reply.status_code == 200
            assert reply.json()["text"] == "Capped model draft"
        assert budget._attempted == 2
        for _ in range(4):
            capped = client.post("/studio-api/respond", json=BODY, headers=AUTH)
            assert capped.status_code == 429
            assert capped.json()["detail"] == "Local model request budget exhausted or disabled"
        assert len(calls) == 2
        assert budget._attempted == 2


def test_request_budget_counts_stream_and_buffered_against_same_limit(monkeypatch):
    monkeypatch.setenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", "1")
    monkeypatch.setenv("NEXUS_MODEL_STREAMING", "1")
    calls = []
    def handler(request):
        calls.append(request)
        payload = json.loads(request.content)
        assert payload["stream"] is True
        wire = sse({"role": "assistant"}) + sse({"content": "Streamed model draft"}) + sse({}, "stop") + DONE
        return httpx.Response(200, content=wire,
                              headers={"content-type": "text/event-stream"})
    with configured(monkeypatch, handler) as client:
        reviewed = {**BODY,
                    "configuration_id": client.get("/studio-api/status").json()["configuration_id"]}
        response = client.post("/studio-api/respond-stream", json=reviewed, headers=AUTH)
        assert response.status_code == 200
        assert any(frame["type"] == "done" for frame in map(json.loads, response.text.splitlines()))
        assert client.app.state.model_budget._attempted == 1
        capped = client.post("/studio-api/respond", json=reviewed, headers=AUTH)
        assert capped.status_code == 429
    assert len(calls) == 1


def test_model_request_budget_is_atomic_under_concurrency():
    from concurrent.futures import ThreadPoolExecutor
    budget = model.ModelRequestBudget("3")
    with ThreadPoolExecutor(max_workers=16) as pool:
        admitted = list(pool.map(lambda _: budget.reserve(), range(200)))
    assert admitted.count(True) == 3
    assert admitted.count(False) == 197
    assert budget._attempted == 3



def test_durable_budget_prevents_model_calls_after_gateway_restart(monkeypatch, tmp_path):
    root = tmp_path / "model-budget"
    root.mkdir(mode=0o700)
    monkeypatch.setenv("NEXUS_MODEL_BUDGET_DIR", str(root))
    monkeypatch.setenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", "1")
    calls = []
    def handler(request):
        calls.append(1)
        return httpx.Response(200, json={"choices": [
            {"message": {"role": "assistant", "content": "A safe bounded model draft"},
             "finish_reason": "stop"}]})
    with configured(monkeypatch, handler) as client:
        status = client.get("/studio-api/operator-readiness", headers=AUTH).json()
        assert status["budget_scope"] == "one_private_host_directory_until_explicit_reset"
        assert status["readiness"] == "READY_TO_TEST"
        assert status["local_request_budget"] == {"limit": 1, "attempted": 0, "remaining": 1}
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 200
    with configured(monkeypatch, handler) as client:
        status = client.get("/studio-api/operator-readiness", headers=AUTH).json()
        assert status["budget_scope"] == "one_private_host_directory_until_explicit_reset"
        assert status["readiness"] == "LOCAL_BUDGET_EXHAUSTED"
        assert status["local_request_budget"] == {"limit": 1, "attempted": 1, "remaining": 0}
        assert status["operator_next_step"] == "review_persistent_attempt_limit_and_provider_quota"
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 429
        assert client.app.state.model_budget.snapshot()["attempted"] == 1
    assert calls == [1]


def test_durable_budget_storage_unavailable_denies_provider_and_reports_honestly(monkeypatch, tmp_path):
    monkeypatch.setenv("NEXUS_MODEL_BUDGET_DIR", str(tmp_path / "missing-dir"))
    monkeypatch.setenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", "3")
    with configured(monkeypatch, lambda _: pytest.fail("fail-closed quota reached provider")) as client:
        status = client.get("/studio-api/operator-readiness", headers=AUTH)
        assert status.status_code == 200
        payload = status.json()
        assert payload["readiness"] == "LOCAL_BUDGET_UNAVAILABLE"
        assert payload["budget_scope"] == "durable_store_unavailable"
        assert payload["local_request_budget"] == {"limit": 3, "attempted": None, "remaining": 0}
        assert payload["operator_next_step"] == "repair_private_budget_storage"
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 429


def test_durable_budget_corruption_mid_gateway_denies_next_request(monkeypatch, tmp_path):
    root = tmp_path / "private-budget"
    root.mkdir(mode=0o700)
    monkeypatch.setenv("NEXUS_MODEL_BUDGET_DIR", str(root))
    monkeypatch.setenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", "2")
    calls = []
    def handler(request):
        calls.append(1)
        return httpx.Response(200, json={"choices": [
            {"message": {"content": "Safe draft"}, "finish_reason": "stop"}]})
    with configured(monkeypatch, handler) as client:
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 200
        counter = root / "model-attempts.counter"
        counter.write_text("invalid\n")
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 429
        status = client.get("/studio-api/operator-readiness", headers=AUTH).json()
        assert status["readiness"] == "LOCAL_BUDGET_UNAVAILABLE"
        assert status["budget_scope"] == "one_private_host_directory_until_explicit_reset"
        assert status["local_request_budget"]["attempted"] is None
        assert calls == [1]


def test_gateway_restart_recreates_local_budget_not_global_provider_spend(monkeypatch):
    monkeypatch.setenv("NEXUS_MODEL_MAX_REQUESTS_PER_PROCESS", "1")
    with configured(monkeypatch) as first:
        assert first.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 200
        assert first.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 429
    # A separate worker/restart gets its own cap. This must not be presented
    # as a provider-side cost limit or a durable service-wide quota.
    with configured(monkeypatch) as second:
        assert second.app.state.model_budget.limit == 1
        assert second.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 200


def test_real_loopback_http_provider_transport(monkeypatch):
    import json
    import threading
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
    seen=[]
    class Provider(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_POST(self):
            seen.append((self.path,self.headers.get('authorization'),json.loads(self.rfile.read(int(self.headers['content-length'])))))
            raw=json.dumps({'choices':[{'message':{'content':'Synthetic loopback provider response'},'finish_reason':'stop'}]}).encode()
            self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
    server=ThreadingHTTPServer(('127.0.0.1',0),Provider)
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    try:
        monkeypatch.setenv('NEXUS_MODEL_URL',f'http://127.0.0.1:{server.server_port}/v1/chat/completions')
        monkeypatch.setenv('NEXUS_MODEL_ID','synthetic-loopback')
        monkeypatch.setenv('NEXUS_STUDIO_TOKEN',TOKEN)
        monkeypatch.setenv('NEXUS_MODEL_API_KEY','loopback-provider-key')
        body={**BODY,'configuration_id':model.configuration_id(model.config())}
        with TestClient(main.app) as c:
            response=c.post('/studio-api/respond',json=body,headers=AUTH)
            assert response.status_code==200,response.text
            assert response.json()['text']=='Synthetic loopback provider response'
        assert len(seen)==1
        assert seen[0][0]=='/v1/chat/completions' and seen[0][1]=='Bearer loopback-provider-key'
        assert seen[0][2]['messages'][0]['content']==model.POLICY
    finally:server.shutdown();server.server_close();thread.join(timeout=2)


def test_short_gateway_credentials_leave_model_disabled(monkeypatch):
    with configured(monkeypatch):
        monkeypatch.setenv('NEXUS_STUDIO_TOKEN','short')
        assert model.config() is None


@pytest.mark.parametrize('mode,expected',[('thinking','enabled'),('non-thinking','disabled')])
def test_deepseek_modes_bind_review_and_forward_real_flag(monkeypatch,mode,expected):
    import json
    monkeypatch.setenv('NEXUS_MODEL_ADAPTER','deepseek')
    def handler(req):
        payload=json.loads(req.content)
        assert payload['thinking']=={'type':expected}
        assert payload['max_tokens']==4096 and 'max_completion_tokens' not in payload
        return httpx.Response(200,json={'choices':[{'message':{'content':'Result','reasoning_content':'private reasoning not returned'},'finish_reason':'stop'}]})
    with configured(monkeypatch,handler) as c:
        status=c.get('/studio-api/status').json()
        assert mode in status['modes']
        assert status['configuration_id']!=BODY['configuration_id']
        assert c.post('/studio-api/respond',json=BODY,headers=AUTH).status_code==409
        r=c.post('/studio-api/respond',json={**BODY,'configuration_id':status['configuration_id'],'mode':mode,'max_output_tokens':4096},headers=AUTH)
        assert r.status_code==200 and r.json()['mode']==mode
        assert 'private reasoning' not in r.text



def test_gemini_config_is_disabled_without_exact_host_path_and_provider_key(monkeypatch):
    monkeypatch.setenv("NEXUS_MODEL_ADAPTER", "gemini")
    with configured(monkeypatch):
        monkeypatch.setenv("NEXUS_MODEL_URL", model.GEMINI_CHAT_COMPLETIONS)
        assert model.config() is not None
        monkeypatch.setenv("NEXUS_MODEL_API_KEY", "")
        assert model.config() is None
        monkeypatch.setenv("NEXUS_MODEL_API_KEY", "gemini-test-secret")
        for url in [
            "https://provider.example/v1beta/openai/chat/completions",
            "http://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
            "https://generativelanguage.googleapis.com:444/v1beta/openai/chat/completions",
            "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions/",
            "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions?key=secret",
            "https://generativelanguage.googleapis.com/v1beta/openai/other",
            "https://generativelanguage.googleapis.com.evil.invalid/v1beta/openai/chat/completions",
        ]:
            monkeypatch.setenv("NEXUS_MODEL_URL", url)
            assert model.config() is None, url
        monkeypatch.setenv("NEXUS_MODEL_URL", model.GEMINI_CHAT_COMPLETIONS)
        assert model.config() is not None


def test_gemini_buffered_completion_requires_consent_and_uses_compatible_wire(monkeypatch):
    monkeypatch.setenv("NEXUS_MODEL_ADAPTER", "gemini")
    requests = []
    def handler(request):
        payload = json.loads(request.content)
        requests.append(payload)
        assert str(request.url) == model.GEMINI_CHAT_COMPLETIONS
        assert request.headers["authorization"] == "Bearer provider-secret-not-for-browser"
        assert payload["model"] == "configured-test-model"
        assert payload["messages"][0] == {"role": "system", "content": model.POLICY}
        assert payload["messages"][1:] == BODY["messages"]
        assert payload["max_tokens"] == 2048
        assert payload["stream"] is False
        assert not any(key in payload for key in ("max_completion_tokens", "store",
                                                 "tools", "thinking", "reasoning_effort"))
        return httpx.Response(200, json={
            "choices": [{"message": {"role": "assistant", "content": "Gemini-compatible draft"},
                         "finish_reason": "stop"}],
        })
    with configured(monkeypatch, handler) as c:
        monkeypatch.setenv("NEXUS_MODEL_URL", model.GEMINI_CHAT_COMPLETIONS)
        status = c.get("/studio-api/status").json()
        assert status["configured"] is True
        assert status["provider_host"] == "generativelanguage.googleapis.com"
        assert status["authority"] == "none"
        assert "modes" not in status
        assert status["configuration_id"] != BODY["configuration_id"]
        assert "provider-secret-not-for-browser" not in json.dumps(status)
        assert c.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 409
        reviewed = {**BODY, "configuration_id": status["configuration_id"]}
        assert c.post("/studio-api/respond", json=reviewed, headers=AUTH).json()["text"] == "Gemini-compatible draft"
        assert c.post("/studio-api/respond", json={**reviewed, "mode": "thinking"}, headers=AUTH).status_code == 422
        assert c.post("/studio-api/respond", json={**reviewed, "mode": "non-thinking"}, headers=AUTH).status_code == 422
        assert c.post("/studio-api/respond", json={**reviewed, "consent": False}, headers=AUTH).status_code == 422
        assert c.post("/studio-api/respond", json=reviewed, headers={}).status_code == 401
        monkeypatch.setenv("NEXUS_MODEL_ADAPTER", "generic")
        assert c.post("/studio-api/respond", json=reviewed, headers=AUTH).status_code == 409
    assert len(requests) == 1


def test_gemini_streaming_preserves_text_only_approval_and_no_tools(monkeypatch):
    monkeypatch.setenv("NEXUS_MODEL_ADAPTER", "gemini")
    monkeypatch.setenv("NEXUS_MODEL_STREAMING", "1")
    wire = sse({"role": "assistant", "reasoning_content": "private thoughts"}) + \
        sse({"content": "Reviewed streaming reply"}) + sse({}, "stop") + DONE
    def handler(request):
        payload = json.loads(request.content)
        assert str(request.url) == model.GEMINI_CHAT_COMPLETIONS
        assert payload["stream"] is True and payload["max_tokens"] == 2048
        assert "store" not in payload and "tools" not in payload
        return httpx.Response(200, headers={"content-type": "text/event-stream"}, content=wire)
    with configured(monkeypatch, handler) as client:
        monkeypatch.setenv("NEXUS_MODEL_URL", model.GEMINI_CHAT_COMPLETIONS)
        status = client.get("/studio-api/status").json()
        assert status["streaming"] is True
        reviewed = {**BODY, "configuration_id": status["configuration_id"]}
        response = client.post("/studio-api/respond-stream", json=reviewed, headers=AUTH)
        assert response.status_code == 200
        frames = [json.loads(line) for line in response.text.splitlines()]
        assert [f["type"] for f in frames] == ["delta", "done"]
        assert frames[0]["text"] == "Reviewed streaming reply"
        assert frames[-1]["authority"] == "none" and frames[-1]["origin"] == "model"
        assert "private thoughts" not in response.text


@pytest.mark.parametrize('fields',[{'mode':'thinking'},{'mode':'non-thinking'},{'max_output_tokens':True},{'max_output_tokens':8193},{'max_output_tokens':0},{'max_output_tokens':1.2},{'mode':'made-up'}])
def test_modes_and_budgets_fail_before_upstream(monkeypatch,fields):
    with configured(monkeypatch,lambda _:pytest.fail('unsupported input reached provider')) as c:
        assert c.post('/studio-api/respond',json={**BODY,**fields},headers=AUTH).status_code==422


@pytest.mark.parametrize('raw',[
    b'[' * 40000 + b'0' + b']' * 40000,
    b'{"choices":[{"message":{"content":"\\ud800"},"finish_reason":"stop"}]}',
],ids=['deeply-nested-json','invalid-unicode-text'])
def test_malformed_provider_output_is_contained_and_capacity_recovers(monkeypatch,raw):
    replies=iter([httpx.Response(200,content=raw),httpx.Response(200,json={
        'choices':[{'message':{'content':'Recovered draft'},'finish_reason':'stop'}]})])
    with configured(monkeypatch,lambda _:next(replies)) as c:
        r=c.post('/studio-api/respond',json=BODY,headers=AUTH)
        assert r.status_code==502
        assert r.json()['detail']=='Invalid text-only model response'
        assert c.post('/studio-api/respond',json=BODY,headers=AUTH).json()['text']=='Recovered draft'


def sse(delta, finish=None):
    return ("data: " + json.dumps({
        "choices": [{"index": 0, "delta": delta, "finish_reason": finish}],
    }, ensure_ascii=False) + "\r\n\r\n").encode()


DONE = b"data: [DONE]\r\n\r\n"


@pytest.mark.parametrize("finish", ["stop", "length"])
def test_streamed_transport_binds_review_and_only_emits_answer_text(monkeypatch, finish):
    monkeypatch.setenv("NEXUS_MODEL_STREAMING", "1")
    visible = "برای 🌙"
    wire = (b": keepalive\r\n\r\n" + sse({"role": "assistant", "reasoning_content": "private"})
            + sse({"content": visible}) + sse({}, finish) + DONE)

    class Bytes(httpx.AsyncByteStream):
        async def __aiter__(self):
            for offset in range(0, len(wire), 3):
                yield wire[offset:offset + 3]

    def handler(request):
        payload = json.loads(request.content)
        assert payload["stream"] is True and payload["store"] is False
        assert payload["messages"][0]["content"] == model.POLICY
        assert payload["messages"][1:] == BODY["messages"]
        assert request.headers["accept"] == "text/event-stream"
        return httpx.Response(200, headers={"content-type": "text/event-stream"}, stream=Bytes())

    with configured(monkeypatch, handler) as client:
        status = client.get("/studio-api/status").json()
        assert status["streaming"] is True
        route = "/studio-api/respond-stream"
        assert client.post(route, json=BODY, headers=AUTH).status_code == 409
        body = {**BODY, "configuration_id": status["configuration_id"]}
        assert client.post(route, json=body).status_code == 401
        assert client.post(route, json={**body, "consent": False}, headers=AUTH).status_code == 422
        response = client.post(route, json=body, headers=AUTH)
        assert response.status_code == 200
        assert response.headers["content-type"] == "application/x-ndjson"
        assert response.headers["cache-control"] == "no-store"
        assert list(map(json.loads, response.text.splitlines())) == [
            {"type": "delta", "text": visible},
            {"type": "done", "origin": "model", "model": "configured-test-model",
             "truncated": finish == "length", "authority": "none",
             "model_slot": "primary", "configuration_id": status["configuration_id"],
             "independent_verification": False, "semantic_review_performed": False},
        ]


def test_stream_is_opt_in_and_preserves_buffered_requests(monkeypatch):
    monkeypatch.delenv("NEXUS_MODEL_STREAMING", raising=False)
    with configured(monkeypatch) as client:
        assert "streaming" not in client.get("/studio-api/status").json()
        assert client.post("/studio-api/respond-stream", json=BODY, headers=AUTH).status_code == 503
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).json()["text"] == "Model draft"


@pytest.mark.parametrize(("ending", "prefix"), [
    (b"\n", b"\xef\xbb\xbf"),
    (b"\r\n", b"\xef\xbb\xbf"),
    (b"\r", b""),
    (b"\r", b"\xef\xbb\xbf"),
], ids=["lf-bom", "crlf-bom", "cr", "cr-bom"])
def test_stream_accepts_valid_sse_line_endings_and_leading_bom(monkeypatch, ending, prefix):
    monkeypatch.setenv("NEXUS_MODEL_STREAMING", "1")
    answer = "درود 🌙"
    events = sse({"content": answer}) + sse({}, "stop") + DONE
    wire = prefix + events.replace(b"\r\n", ending)

    class Fragmented(httpx.AsyncByteStream):
        async def __aiter__(self):
            for offset in range(len(wire)):
                yield wire[offset:offset + 1]

    with configured(monkeypatch, lambda _: httpx.Response(
        200, headers={"content-type": "text/event-stream"}, stream=Fragmented(),
    )) as client:
        configuration = client.get("/studio-api/status").json()["configuration_id"]
        response = client.post("/studio-api/respond-stream",
                               json={**BODY, "configuration_id": configuration}, headers=AUTH)
        assert response.status_code == 200
        delta, done = map(json.loads, response.text.splitlines())
        assert delta == {"type": "delta", "text": answer}
        assert done["type"] == "done"
        assert done["configuration_id"] == configuration


@pytest.mark.parametrize("tail", [
    b"", DONE, sse({}, "stop"), sse({"tool_calls": [{}]}) + DONE,
    sse({}, "stop") + b"data: [DONE]\r",
    sse({"content": "🌙" * 12000}) + DONE, sse({"content": "x" * 128001}) + DONE,
])
def test_stream_without_valid_bounded_completion_has_no_done_frame(monkeypatch, tail):
    monkeypatch.setenv("NEXUS_MODEL_STREAMING", "1")
    with configured(monkeypatch, lambda _: httpx.Response(
        200, headers={"content-type": "text/event-stream"}, content=sse({"content": "Draft"}) + tail,
    )) as client:
        body = {**BODY, "configuration_id": model.configuration_id(model.config())}
        for _ in range(5):
            response = client.post("/studio-api/respond-stream", json=body, headers=AUTH)
            frames = list(map(json.loads, response.text.splitlines()))
            assert frames[-1] == {"type": "error", "reason": "incomplete"}
            assert not any(frame["type"] == "done" for frame in frames)


@pytest.mark.parametrize(("status", "reason"), [
    (429, "provider_unavailable"), (503, "provider_unavailable"),
    (529, "provider_unavailable"), (402, "provider_rejected"),
    (502, "provider_rejected"),
])
def test_stream_provider_failure_is_distinct_without_retry_or_body_leak(monkeypatch, status, reason):
    monkeypatch.setenv("NEXUS_MODEL_STREAMING", "1")
    calls = []
    def handler(request):
        calls.append(request)
        return httpx.Response(status, content=b"PRIVATE UPSTREAM DETAILS")
    with configured(monkeypatch, handler) as client:
        body = {**BODY, "configuration_id": client.get("/studio-api/status").json()["configuration_id"]}
        response = client.post("/studio-api/respond-stream", json=body, headers=AUTH)
        assert response.status_code == 200
        assert list(map(json.loads, response.text.splitlines())) == [{"type": "error", "reason": reason}]
        assert len(calls) == 1
        assert client.app.state.model_budget.snapshot()["attempted"] == 1
        assert "PRIVATE UPSTREAM DETAILS" not in response.text


@pytest.mark.parametrize(("exception", "reason"), [
    (httpx.ReadTimeout, "timeout"), (httpx.ConnectError, "provider_unavailable"),
])
def test_stream_transport_failure_is_distinct_without_retry(monkeypatch, exception, reason):
    monkeypatch.setenv("NEXUS_MODEL_STREAMING", "1")
    calls = []
    def handler(request):
        calls.append(request)
        raise exception("PRIVATE TRANSPORT DETAILS", request=request)
    with configured(monkeypatch, handler) as client:
        body = {**BODY, "configuration_id": client.get("/studio-api/status").json()["configuration_id"]}
        response = client.post("/studio-api/respond-stream", json=body, headers=AUTH)
        assert list(map(json.loads, response.text.splitlines())) == [{"type": "error", "reason": reason}]
        assert len(calls) == 1
        assert client.app.state.model_budget.snapshot()["attempted"] == 1
        assert "PRIVATE TRANSPORT DETAILS" not in response.text


def test_stream_disconnect_closes_silent_upstream_and_releases_capacity(monkeypatch):
    from types import SimpleNamespace

    async def exercise():
        first_delta = anyio.Event()
        upstream_closed = anyio.Event()
        limiter = anyio.CapacityLimiter(1)

        class Paused(httpx.AsyncByteStream):
            async def __aiter__(self):
                yield sse({"content": "Before disconnect"})
                await anyio.sleep_forever()

            async def aclose(self):
                upstream_closed.set()

        async with httpx.AsyncClient(transport=httpx.MockTransport(lambda _: httpx.Response(
            200, headers={"content-type": "text/event-stream"}, stream=Paused(),
        ))) as client:
            request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(client=client, model_limiter=limiter)))
            response = model.CompletionStream(model.response_frames(
                request, "https://provider.example", {}, {"model": "test", "stream": True},
            ))

            async def receive():
                await first_delta.wait()
                return {"type": "http.disconnect"}

            async def send(message):
                if b"Before disconnect" in message.get("body", b""):
                    assert limiter.borrowed_tokens == 1
                    first_delta.set()

            with anyio.fail_after(2):
                await response({"type": "http", "asgi": {"spec_version": "2.4"}}, receive, send)
            assert upstream_closed.is_set() and limiter.borrowed_tokens == 0

    anyio.run(exercise)


def test_budget_io_runs_outside_asgi_event_loop(monkeypatch):
    import threading

    with configured(monkeypatch) as client:
        budget = client.app.state.model_budget
        calls = []

        def observe(name, method):
            def wrapped():
                # Only an AnyIO worker can call back into its event loop.
                loop_thread = anyio.from_thread.run_sync(threading.get_ident)
                assert threading.get_ident() != loop_thread
                calls.append(name)
                return method()
            return wrapped

        monkeypatch.setattr(budget, "snapshot", observe("snapshot", budget.snapshot))
        monkeypatch.setattr(budget, "reserve", observe("reserve", budget.reserve))
        assert client.get("/studio-api/operator-readiness", headers=AUTH).status_code == 200
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 200
        assert calls == ["snapshot", "reserve"]


def enable_public_free(monkeypatch):
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_CHAT", "1")
    monkeypatch.setenv("NEXUS_STUDIO_ORIGIN", model.PUBLIC_STUDIO_ORIGIN)
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_ID", "example/test-model:free")
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_API_KEY", "isolated-public-demo-key")


def public_body(client):
    status = client.get("/studio-api/public/status").json()
    assert status["configured"] is True
    assert status["provider_access_verified"] is False
    return {"consent": True, "configuration_id": status["configuration_id"],
            "messages": [{"role":"user","content":"Synthetic public question"}],
            "max_output_tokens": 128}


def test_public_status_reports_cooldown_without_spending_or_retry(monkeypatch):
    from adaptive_homeostasis import AdaptiveHomeostasis
    enable_public_free(monkeypatch)
    now = [100.0]
    calls = []

    def provider(req):
        calls.append(req)
        return httpx.Response(429)

    with configured(monkeypatch, provider) as client:
        client.app.state.adaptive_homeostasis = AdaptiveHomeostasis(
            enabled=True, clock=lambda: now[0])
        origin = {"Origin": model.PUBLIC_STUDIO_ORIGIN}
        body = public_body(client)
        for _ in range(2):
            assert client.post("/studio-api/public/respond", json=body, headers=origin).status_code == 503
        status = client.get("/studio-api/public/status").json()
        assert status["configured"] is True
        assert status["provider_cooldown_seconds"] == 30
        assert status["remaining_process_attempts"] == 6
        assert status["provider_access_verified"] is False
        assert client.post("/studio-api/public/respond", json=body, headers=origin).status_code == 503
        assert len(calls) == 2
        assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == 6
        now[0] += 31
        status = client.get("/studio-api/public/status").json()
        assert status["provider_cooldown_seconds"] == 0
        assert status["remaining_process_attempts"] == 6
        assert len(calls) == 2


@pytest.mark.parametrize("upstream_status", [429, 503, 529])
@pytest.mark.parametrize("heuristic_enabled", [False, True])
def test_public_retry_after_saves_shared_attempts(monkeypatch, upstream_status, heuristic_enabled):
    from adaptive_homeostasis import AdaptiveHomeostasis
    enable_public_free(monkeypatch)
    now = [100.0]
    calls = []

    def provider(req):
        calls.append(req)
        return httpx.Response(upstream_status, headers={"Retry-After": "120"})

    with configured(monkeypatch, provider) as client:
        client.app.state.adaptive_homeostasis = AdaptiveHomeostasis(
            enabled=heuristic_enabled, clock=lambda: now[0])
        origin = {"Origin": model.PUBLIC_STUDIO_ORIGIN}
        body = public_body(client)
        path = "/studio-api/public/respond"
        first = client.post(path, json=body, headers=origin)
        assert first.status_code == 503 and first.headers["retry-after"] == "120"
        assert client.get("/studio-api/public/status").json()["provider_cooldown_seconds"] == 120
        remaining = client.app.state.public_free_budget.snapshot()[0]
        assert remaining == model.PUBLIC_FREE_MAX_ATTEMPTS - 1
        for elapsed in (0, 60, 119):
            now[0] = 100.0 + elapsed
            blocked = client.post(path, json=body, headers=origin)
            assert blocked.status_code == 503
            assert blocked.headers["retry-after"] == str(120 - elapsed)
            assert client.app.state.public_free_budget.snapshot()[0] == remaining
        assert len(calls) == 1
        now[0] = 220.0
        assert client.get("/studio-api/public/status").json()["provider_cooldown_seconds"] == 0
        assert len(calls) == 1  # No automatic retry.
        assert client.post(path, json=body, headers=origin).status_code == 503
        assert len(calls) == 2
        assert client.app.state.public_free_budget.snapshot()[0] == remaining - 1
        assert client.app.state.adaptive_homeostasis.retry_after("primary") == 0


@pytest.mark.parametrize("upstream_status", [503, 529])
@pytest.mark.parametrize("retry_headers", [{}, {"Retry-After": "invalid"}, {"Retry-After": "0"}])
@pytest.mark.parametrize("heuristic_enabled", [False, True])
def test_public_headerless_unavailability_has_short_shared_pause(monkeypatch, upstream_status, retry_headers, heuristic_enabled):
    from adaptive_homeostasis import AdaptiveHomeostasis
    enable_public_free(monkeypatch)
    now = [100.0]
    calls = []

    def provider(req):
        calls.append(req)
        return httpx.Response(upstream_status, headers=retry_headers)

    with configured(monkeypatch, provider) as client:
        client.app.state.adaptive_homeostasis = AdaptiveHomeostasis(
            enabled=heuristic_enabled, clock=lambda: now[0])
        origin = {"Origin": model.PUBLIC_STUDIO_ORIGIN}
        body = public_body(client)
        path = "/studio-api/public/respond"
        first = client.post(path, json=body, headers=origin)
        assert first.status_code == 503
        assert first.headers["retry-after"] == "15"
        status = client.get("/studio-api/public/status").json()
        assert status["provider_cooldown_seconds"] == 15
        remaining = status["remaining_process_attempts"]
        assert remaining == model.PUBLIC_FREE_MAX_ATTEMPTS - 1
        now[0] += 14
        blocked = client.post(path, json=body, headers=origin)
        assert blocked.status_code == 503 and blocked.headers["retry-after"] == "1"
        assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == remaining
        assert len(calls) == 1
        now[0] += 1
        assert client.get("/studio-api/public/status").json()["provider_cooldown_seconds"] == 0
        assert len(calls) == 1  # No automatic retry.
        assert client.post(path, json=body, headers=origin).status_code == 503
        assert len(calls) == 2
        assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == remaining - 1
        assert client.app.state.adaptive_homeostasis.retry_after("primary") == 0


@pytest.mark.parametrize("value", [0, -1, 3601, True, "120", None])
def test_invalid_public_retry_after_never_creates_pause(value):
    from adaptive_homeostasis import AdaptiveHomeostasis
    h = AdaptiveHomeostasis(enabled=False, clock=lambda: 100.0)
    h.observe_public_retry_after(value)
    assert h.retry_after("public") == 0


def test_public_free_route_disabled_by_default(monkeypatch):
    monkeypatch.delenv("NEXUS_PUBLIC_FREE_CHAT", raising=False)
    with configured(monkeypatch, lambda _: pytest.fail("disabled public forward")) as c:
        assert c.get("/studio-api/public/status").json()["configured"] is False
        assert c.post("/studio-api/public/respond", json=BODY).status_code == 503
        assert c.post("/studio-api/respond", json=BODY).status_code == 401


@pytest.mark.parametrize("env,value", [
    ("NEXUS_PUBLIC_FREE_MODEL_ID", "example/paid-model"),
    ("NEXUS_PUBLIC_FREE_MODEL_API_KEY", "provider-secret-not-for-browser"),
    ("NEXUS_PUBLIC_FREE_MODEL_API_KEY", ""),
    ("NEXUS_STUDIO_ORIGIN", "https://other.invalid"),
    ("NEXUS_PUBLIC_FREE_CHAT", "true"),
])
def test_public_free_settings_fail_closed(monkeypatch, env, value):
    enable_public_free(monkeypatch)
    with configured(monkeypatch, lambda _: pytest.fail("invalid public forward")) as c:
        monkeypatch.setenv(env,value)
        assert not c.get("/studio-api/public/status").json()["configured"]
        assert c.post("/studio-api/public/respond", json=BODY).status_code == 503


def test_public_policy_change_requires_fresh_review_without_spending_attempt(monkeypatch):
    enable_public_free(monkeypatch)
    calls = []
    def handler(req):
        calls.append(json.loads(req.content))
        return httpx.Response(200, json={
            "model":"example/test-model:free", "usage":{"cost":0},
            "independent_verification":True, "semantic_review_performed":True,
            "choices":[{"message":{"content":"A proposed interpretation"},"finish_reason":"stop"}]})
    with configured(monkeypatch, handler) as client:
        origin = {"Origin": model.PUBLIC_STUDIO_ORIGIN}
        old = public_body(client)
        before = client.get("/studio-api/public/status").json()["remaining_process_attempts"]
        monkeypatch.setattr(model, "PUBLIC_CHAT_POLICY", model.PUBLIC_CHAT_POLICY + " Revised evidence guidance.")
        fresh = public_body(client)
        assert fresh["configuration_id"] != old["configuration_id"]
        assert client.post("/studio-api/public/respond", json=old, headers=origin).status_code == 409
        assert not calls
        assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == before
        response = client.post("/studio-api/public/respond", json=fresh, headers=origin)
        assert response.status_code == 200
        assert response.json()["independent_verification"] is False
        assert response.json()["semantic_review_performed"] is False
        assert len(calls) == 1
        assert calls[0]["messages"][0]["content"] == model.PUBLIC_CHAT_POLICY

def test_public_free_route_bounds_quota_and_price_without_operator_access(monkeypatch):
    enable_public_free(monkeypatch)
    now = [100.0]
    monkeypatch.setattr(model, "monotonic", lambda: now[0])
    seen = []
    def handler(req):
        seen.append(json.loads(req.content))
        assert str(req.url) == model.OPENROUTER_CHAT_COMPLETIONS
        assert req.headers["authorization"] == "Bearer isolated-public-demo-key"
        assert seen[-1]["model"] == "example/test-model:free"
        assert seen[-1]["provider"] == {"max_price":{"prompt":0,"completion":0,"request":0},
                                        "allow_fallbacks":False}
        assert seen[-1]["stream"] is False and "tools" not in seen[-1]
        return httpx.Response(200,json={"model":"example/test-model:free","usage":{"cost":0},"choices":[{"message":{"content":"Draft"},"finish_reason":"stop"}]})
    with configured(monkeypatch, handler) as c:
        body = public_body(c)
        origin = {"Origin": model.PUBLIC_STUDIO_ORIGIN}
        assert c.post("/studio-api/respond",json=body,headers=origin).status_code == 401
        assert c.post("/studio-api/respond-stream",json=body,headers=origin).status_code == 401
        assert c.post("/studio-api/public/respond",json=body).status_code == 403
        assert c.post("/studio-api/public/respond",json=body,headers={**origin,**AUTH}).status_code == 403
        for bad,code in [
            ({**body,"consent":False},422),
            ({**body,"model_slot":"secondary"},422),
            ({**body,"mode":"thinking"},422),
            ({**body,"max_output_tokens":513},422),
            ({**body,"configuration_id":"b"*64},409),
            ({**body,"messages":[{"role":"assistant","content":"orphan"}]},422),
            ({**body,"messages":[{"role":"user","content":"x"*8192}]},413),
        ]:
            assert c.post("/studio-api/public/respond",json=bad,headers=origin).status_code == code
        assert not seen
        for attempt in range(model.PUBLIC_FREE_MAX_ATTEMPTS):
            if attempt == model.PUBLIC_FREE_MAX_ATTEMPTS - 1:
                now[0] += 20
            r=c.post("/studio-api/public/respond",json=body,headers=origin)
            assert r.status_code==200 and r.json()["authority"]=="none"
        exhausted = c.post("/studio-api/public/respond", json=body, headers=origin)
        assert exhausted.status_code == 429
        assert exhausted.headers["retry-after"] == str(model.PUBLIC_FREE_WINDOW_SECONDS - 20)
        assert len(seen) == model.PUBLIC_FREE_MAX_ATTEMPTS
        before = c.get("/studio-api/public/status").json()
        assert before["remaining_process_attempts"] == 0
        assert before["retry_after_seconds"] == model.PUBLIC_FREE_WINDOW_SECONDS - 20

        now[0] = 100 + model.PUBLIC_FREE_WINDOW_SECONDS - 0.1
        assert c.post("/studio-api/public/respond", json=body, headers=origin).status_code == 429
        now[0] += 0.1
        replenished = c.get("/studio-api/public/status").json()
        assert replenished["remaining_process_attempts"] == model.PUBLIC_FREE_MAX_ATTEMPTS - 1
        assert replenished["retry_after_seconds"] == 0
        assert c.post("/studio-api/public/respond", json=body, headers=origin).status_code == 200
        assert len(seen) == model.PUBLIC_FREE_MAX_ATTEMPTS + 1
        assert c.app.state.model_budget.snapshot()["attempted"] == 0


def test_public_free_failed_attempt_is_not_refunded(monkeypatch):
    enable_public_free(monkeypatch)
    with configured(monkeypatch,lambda _:httpx.Response(503)) as c:
        body=public_body(c)
        assert c.post("/studio-api/public/respond",json=body,headers={"Origin":model.PUBLIC_STUDIO_ORIGIN}).status_code==503
        assert c.get("/studio-api/public/status").json()["remaining_process_attempts"]==model.PUBLIC_FREE_MAX_ATTEMPTS-1


@pytest.mark.parametrize("receipt,expected", [
    ({"model": "example/test-model:free", "usage": {"cost": 0}}, 200),
    ({"model": "example/test-model:free", "usage": {"cost": 0.0}}, 200),
    ({"model": "example/test-model:free", "usage": {"cost": False}}, 502),
    ({"model": "example/test-model:free", "usage": {"cost": "0"}}, 502),
    ({"model": "example/test-model:free", "usage": {"cost": 0.000001}}, 502),
    ({"model": "example/test-model:free", "usage": {}}, 502),
    ({"model": "example/test-model:free"}, 502),
    ({"model": "example/other-model:free", "usage": {"cost": 0}}, 502),
    ({"usage": {"cost": 0}}, 502),
])
def test_public_free_response_receipt(monkeypatch, receipt, expected):
    enable_public_free(monkeypatch)
    calls = []

    def provider(request):
        calls.append(request)
        return httpx.Response(200, json={
            **receipt,
            "choices": [{"message": {"content": "Synthetic private text"}, "finish_reason": "stop"}],
        })

    with configured(monkeypatch, provider) as client:
        body = public_body(client)
        response = client.post("/studio-api/public/respond", json=body,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
        assert response.status_code == expected
        if expected == 200:
            assert response.headers["cache-control"] == "no-store"
        if expected != 200:
            assert "Synthetic private text" not in response.text
            assert response.headers["x-merikation-upstream-category"] == "unverified_zero_cost_receipt"
            assert response.headers["cache-control"] == "no-store"
        else:
            assert response.json()["text"] == "Synthetic private text"
            assert "x-merikation-upstream-category" not in response.headers
        assert len(calls) == 1
        budget = client.app.state.public_free_budget
        assert budget.snapshot()[0] == model.PUBLIC_FREE_MAX_ATTEMPTS - 1
        status = client.get("/studio-api/public/status").json()
        if expected == 200:
            assert status["configured"] is True
            assert status["remaining_process_attempts"] == model.PUBLIC_FREE_MAX_ATTEMPTS - 1
            assert not budget.receipt_fault()
        else:
            assert status["configured"] is False
            assert status["remaining_process_attempts"] == 0
            assert status["retry_after_seconds"] is None
            assert budget.receipt_fault()
            assert client.post("/studio-api/public/respond", json=body,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN}).status_code == 503
            assert len(calls) == 1
            assert budget.snapshot()[0] == model.PUBLIC_FREE_MAX_ATTEMPTS - 1


def test_public_receipt_fault_does_not_reset_with_window_or_block_private_route(monkeypatch):
    enable_public_free(monkeypatch)
    now = [100.0]
    monkeypatch.setattr(model, "monotonic", lambda: now[0])
    calls = []

    def provider(request):
        calls.append(str(request.url))
        if str(request.url) == model.OPENROUTER_CHAT_COMPLETIONS:
            return httpx.Response(200, json={"model": "example/test-model:free",
                "usage": {"cost": 1}, "choices": [{"message": {"content": "Unverified draft"}, "finish_reason": "stop"}]})
        return httpx.Response(200, json={"choices": [{"message": {"content": "Private draft"}, "finish_reason": "stop"}]})

    with configured(monkeypatch, provider) as client:
        body = public_body(client)
        origin = {"Origin": model.PUBLIC_STUDIO_ORIGIN}
        assert client.post("/studio-api/public/respond", json=body, headers=origin).status_code == 502
        now[0] += model.PUBLIC_FREE_WINDOW_SECONDS + 1
        assert client.app.state.public_free_budget.receipt_fault()
        assert not client.app.state.public_free_budget.reserve()
        assert client.get("/studio-api/public/status").json()["configured"] is False
        assert client.post("/studio-api/public/respond", json=body, headers=origin).status_code == 503
        assert client.post("/studio-api/respond", json=BODY, headers=AUTH).status_code == 200
        assert calls == [model.OPENROUTER_CHAT_COMPLETIONS, "https://provider.example/v1/chat/completions"]



def test_adaptive_guidance_uses_one_reviewed_gateway_call(monkeypatch):
    prompt = "Compare options for this plan; self-critique. PRIVATE_SENTINEL"
    body = {**BODY, "messages": [{"role": "user", "content": prompt}]}
    seen = []

    def handler(req):
        payload = json.loads(req.content)
        seen.append(payload)
        system = payload["messages"][0]["content"]
        assert system.startswith(model.POLICY + "\n")
        assert "Compare alternatives using" in system
        assert "repair concrete defects once" in system
        assert "PRIVATE_SENTINEL" not in system
        assert payload["messages"][1:] == body["messages"]
        assert payload["max_completion_tokens"] == 2048
        assert "tools" not in payload
        return httpx.Response(200, json={"choices": [{
            "message": {"content": "Reviewed draft"}, "finish_reason": "stop"
        }]})

    with configured(monkeypatch, handler) as client:
        response = client.post("/studio-api/respond", json=body, headers=AUTH)
        assert response.status_code == 200
        assert response.json()["authority"] == "none"
    assert len(seen) == 1



def test_direct_feedback_is_one_call_and_preserves_reviewed_context(monkeypatch):
    history = [
        {"role": "user", "content": "Explain the synthetic example."},
        {"role": "assistant", "content": "A long synthetic answer. PRIVATE_PREVIOUS"},
        {"role": "user", "content": "خیلی طولانی بود"},
    ]
    seen = []

    def provider(req):
        payload = json.loads(req.content)
        seen.append(payload)
        system = payload["messages"][0]["content"]
        assert system.startswith(model.POLICY + "\n")
        assert "more concisely" in system
        assert "PRIVATE_PREVIOUS" not in system
        assert payload["messages"][1:] == history
        assert payload["max_completion_tokens"] == 2048
        assert "tools" not in payload
        return httpx.Response(200, json={"choices": [{
            "message": {"content": "Short synthetic answer"}, "finish_reason": "stop"
        }]})

    with configured(monkeypatch, provider) as client:
        response = client.post("/studio-api/respond",
                               json={**BODY, "messages": history}, headers=AUTH)
        assert response.status_code == 200
        assert response.json()["authority"] == "none"
    assert len(seen) == 1


def test_public_free_feedback_keeps_base_and_adds_only_brevity_guidance(monkeypatch):
    enable_public_free(monkeypatch)
    calls = []

    def provider(req):
        payload = json.loads(req.content)
        calls.append(payload)
        assert payload["messages"][0]["content"] == (
            model.PUBLIC_CHAT_POLICY + "\nTask guidance within the requested format: "
            "Revise the preceding answer more concisely; preserve necessary facts and material caveats."
        )
        return httpx.Response(200, json={
            "model": "example/test-model:free", "usage": {"cost": 0},
            "choices": [{"message": {"content": "Synthetic answer"}, "finish_reason": "stop"}],
        })

    with configured(monkeypatch, provider) as client:
        body = public_body(client)
        body["messages"] = [
            {"role": "user", "content": "Explain the synthetic example"},
            {"role": "assistant", "content": "Synthetic prior answer"},
            {"role": "user", "content": "too long"},
        ]
        response = client.post("/studio-api/public/respond", json=body,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
        assert response.status_code == 200
    assert len(calls) == 1



@pytest.mark.parametrize("prompt,expected", [
    ("Search the web for PRIVATE_SENTINEL", "Live lookup is unavailable"),
    ("Deploy the app PRIVATE_SENTINEL", "External execution is unavailable"),
    ("Read my emails PRIVATE_SENTINEL", "Private retrieval is unavailable"),
])
def test_capability_awareness_preserves_one_call_and_no_tools(monkeypatch, prompt, expected):
    calls = []

    def provider(req):
        payload = json.loads(req.content)
        calls.append(payload)
        system = payload["messages"][0]["content"]
        assert system.startswith(model.POLICY + "\n")
        assert expected in system
        assert "PRIVATE_SENTINEL" not in system
        assert payload["messages"][1:] == [{"role": "user", "content": prompt}]
        assert payload["max_completion_tokens"] == 2048
        assert "tools" not in payload
        return httpx.Response(200, json={"choices": [{
            "message": {"content": "Synthetic draft"}, "finish_reason": "stop"
        }]})

    with configured(monkeypatch, provider) as client:
        response = client.post("/studio-api/respond", headers=AUTH,
                               json={**BODY, "messages": [{"role": "user", "content": prompt}]})
        assert response.status_code == 200
        assert response.json()["authority"] == "none"
    assert len(calls) == 1



def test_resource_envelope_blocks_before_provider_and_preserves_output_limit(monkeypatch):
    from cognitive_economy import OUTPUT_ENV
    monkeypatch.setenv(OUTPUT_ENV, "512")
    calls = []

    def provider(req):
        calls.append(json.loads(req.content))
        assert calls[-1]["max_completion_tokens"] == 256
        return httpx.Response(200, json={"choices": [{
            "message": {"content": "Synthetic draft"}, "finish_reason": "stop"
        }]})

    with configured(monkeypatch, provider) as client:
        for _ in range(2):
            response = client.post("/studio-api/respond", headers=AUTH,
                                   json={**BODY, "max_output_tokens": 256})
            assert response.status_code == 200
            assert response.json()["max_output_tokens"] == 256
        response = client.post("/studio-api/respond", headers=AUTH,
                               json={**BODY, "max_output_tokens": 1})
        assert response.status_code == 429
        status = client.get("/studio-api/operator-readiness", headers=AUTH).json()
        assert status["resource_envelope"]["output_token_ceiling"]["remaining"] == 0
        assert status["local_request_budget"]["attempted"] == 2
        assert status["readiness"] == "LOCAL_RESOURCE_ENVELOPE_EXHAUSTED"
    assert len(calls) == 2


def test_bad_resource_envelope_does_not_dispatch(monkeypatch):
    from cognitive_economy import INPUT_ENV
    monkeypatch.setenv(INPUT_ENV, "invalid")
    with configured(monkeypatch, lambda _: pytest.fail("unexpected provider call")) as client:
        assert client.post("/studio-api/respond", headers=AUTH, json=BODY).status_code == 429
        status = client.get("/studio-api/operator-readiness", headers=AUTH).json()
        assert status["local_request_budget"]["attempted"] == 0
        assert status["readiness"] == "LOCAL_RESOURCE_ENVELOPE_INVALID"


def test_public_free_independent_from_private_resource_envelope(monkeypatch):
    from cognitive_economy import OUTPUT_ENV
    monkeypatch.setenv(OUTPUT_ENV, "0")
    enable_public_free(monkeypatch)
    calls = []

    def provider(req):
        calls.append(req)
        return httpx.Response(200, json={
            "model": "example/test-model:free", "usage": {"cost": 0},
            "choices": [{"message": {"content": "Synthetic answer"}, "finish_reason": "stop"}],
        })

    with configured(monkeypatch, provider) as client:
        response = client.post("/studio-api/public/respond", json=public_body(client),
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
        assert response.status_code == 200
    assert len(calls) == 1


def test_public_durable_allowance_reopens_without_reset(tmp_path, monkeypatch):
    enable_public_free(monkeypatch)
    directory = tmp_path / "public"
    directory.mkdir(mode=0o700)
    counter = directory / "public-free-attempts.counter"
    counter.write_text("0\n")
    counter.chmod(0o600)
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_BUDGET_DIR", str(directory))
    calls = []

    def provider(request):
        calls.append(str(request.url))
        return httpx.Response(200, json={"model": "example/test-model:free", "usage": {"cost": 0},
            "choices": [{"message": {"content": "Draft"}, "finish_reason": "stop"}]})

    origin = {"Origin": model.PUBLIC_STUDIO_ORIGIN}
    with configured(monkeypatch, provider) as client:
        body = public_body(client)
        assert client.post("/studio-api/public/respond", json=body, headers=origin).status_code == 200
    with configured(monkeypatch, provider) as client:
        body = public_body(client)
        assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == 7
        for _ in range(7):
            assert client.post("/studio-api/public/respond", json=body, headers=origin).status_code == 200
        assert client.get("/studio-api/public/status").json()["configured"] is False
        assert client.post("/studio-api/public/respond", json=body, headers=origin).status_code == 503
    with configured(monkeypatch, provider) as client:
        assert client.get("/studio-api/public/status").json()["configured"] is False
        assert client.post("/studio-api/public/respond", json=body, headers=origin).status_code == 503
    assert len(calls) == 8 and counter.read_text() == "8\n"


def test_public_durable_fault_survives_reopen_and_missing_file_fails_closed(tmp_path, monkeypatch):
    enable_public_free(monkeypatch)
    directory = tmp_path / "public"
    directory.mkdir(mode=0o700)
    counter = directory / "public-free-attempts.counter"
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_BUDGET_DIR", str(directory))
    origin = {"Origin": model.PUBLIC_STUDIO_ORIGIN}
    with configured(monkeypatch, lambda _: pytest.fail("missing counter allowed inference")) as client:
        assert client.get("/studio-api/public/status").json()["configured"] is False
        assert client.post("/studio-api/public/respond", json=BODY, headers=origin).status_code == 503
    counter.write_text("0\n")
    counter.chmod(0o600)
    with configured(monkeypatch, lambda _: httpx.Response(200, json={"model": "example/test-model:free",
            "usage": {"cost": 1}, "choices": [{"message": {"content": "Draft"}, "finish_reason": "stop"}]})) as client:
        body = public_body(client)
        assert client.post("/studio-api/public/respond", json=body, headers=origin).status_code == 502
        assert client.app.state.public_free_budget.receipt_fault()
    with configured(monkeypatch, lambda _: pytest.fail("persistent fault allowed inference")) as client:
        assert client.app.state.public_free_budget.receipt_fault()
        assert client.get("/studio-api/public/status").json()["configured"] is False
        assert client.post("/studio-api/public/respond", json=body, headers=origin).status_code == 503
    counter.unlink()
    with configured(monkeypatch, lambda _: pytest.fail("lost counter allowed inference")) as client:
        assert client.get("/studio-api/public/status").json()["configured"] is False
        assert client.post("/studio-api/public/respond", json=body, headers=origin).status_code == 503
    assert not counter.exists()


def test_public_durable_counter_isolated_from_private_counter(tmp_path):
    from durable_model_budget import DurablePublicFreeBudget, DurableModelRequestBudget
    directory = tmp_path / "both"
    directory.mkdir(mode=0o700)
    counter = directory / "public-free-attempts.counter"
    counter.write_text("0\n")
    counter.chmod(0o600)
    public = DurablePublicFreeBudget(str(directory), 8)
    private = DurableModelRequestBudget(str(directory), 32)
    try:
        assert public.reserve() and private.reserve()
        public.suspend_for_receipt_fault()
        assert public.admission_closed()
        assert not public.reserve()
        assert private.reserve()
        assert private.snapshot()["attempted"] == 2
    finally:
        public.close()
        private.close()


@pytest.mark.parametrize("profile,hours", [(None, 24), ("0", 24), ("8H", 24), ("8h", 8)])
def test_public_window_profiles_are_bounded_and_fixed_at_creation(monkeypatch, profile, hours):
    monkeypatch.delenv("NEXUS_PUBLIC_FREE_WINDOW", raising=False)
    if profile is not None:
        monkeypatch.setenv("NEXUS_PUBLIC_FREE_WINDOW", profile)
    now = [0]
    budget = model.PublicFreeRequestBudget(clock=lambda: now[0])
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_WINDOW", "8h" if hours == 24 else "24h")
    for _ in range(24 // hours):
        assert budget.snapshot() == (8, 0)
        assert all(budget.reserve() for _ in range(8))
        assert not budget.reserve()
        assert budget.snapshot() == (0, hours * 3600)
        now[0] += hours * 3600 - 1
        assert budget.snapshot() == (0, 1)
        assert not budget.reserve()
        now[0] += 1
    assert now[0] == 86400
    assert budget.snapshot() == (8, 0)
    budget.suspend_for_receipt_fault()
    now[0] += 86400
    assert budget.admission_closed()
    assert not budget.reserve()


def test_five_hour_public_window_concurrency_and_individual_expiry(monkeypatch):
    from concurrent.futures import ThreadPoolExecutor

    monkeypatch.setenv("NEXUS_PUBLIC_FREE_WINDOW", "5h")
    now = [0]
    budget = model.PublicFreeRequestBudget(clock=lambda: now[0])
    assert budget.window_seconds == 18000
    assert budget.reserve()
    now[0] = 60
    with ThreadPoolExecutor(max_workers=16) as pool:
        assert sum(pool.map(lambda _: budget.reserve(), range(100))) == 7
    assert budget.snapshot() == (0, 17940)
    now[0] = 18000
    assert budget.snapshot() == (1, 0)
    assert budget.reserve()
    assert budget.snapshot() == (0, 60)
    now[0] += 60
    assert budget.snapshot() == (7, 0)
    budget.suspend_for_receipt_fault()
    now[0] += 86400
    assert not budget.reserve()


def test_paced_concurrency_partial_refill_idle_and_suspension():
    from concurrent.futures import ThreadPoolExecutor

    now = [0.0]
    budget = model.PacedPublicBudget(clock=lambda: now[0])
    now[0] = 90000.25
    with ThreadPoolExecutor(max_workers=16) as pool:
        assert sum(pool.map(lambda _: budget.reserve(), range(100))) == 8
    assert budget.snapshot() == (0, 1728)
    now[0] += 1727.99
    assert budget.snapshot() == (0, 1)
    assert not budget.reserve()
    now[0] += 1
    assert budget.snapshot() == (1, 0)
    assert budget.reserve()
    now[0] += 1727
    assert budget.snapshot() == (0, 1)
    now[0] += 0.02
    assert budget.snapshot() == (1, 0)
    now[0] += 36000
    assert budget.snapshot() == (8, 0)
    budget.suspend_for_receipt_fault()
    now[0] += 172800
    assert budget.snapshot() == (0, 0)
    assert not budget.reserve()


def test_paced_daily_ceiling_and_exact_expiry():
    now = [0]
    budget = model.PacedPublicBudget(clock=lambda: now[0])
    for day in range(3):
        assert budget.snapshot() == (8, 0)
        assert all(budget.reserve() for _ in range(8))
        for _ in range(42):
            now[0] += 1728
            assert budget.reserve()
            assert not budget.reserve()
        assert budget.snapshot() == (0, 13824)
        now[0] += 13823
        assert budget.snapshot() == (0, 1)
        assert not budget.reserve()
        now[0] += 1
        assert now[0] == (day + 1) * 86400


def test_paced_public_status_and_policy_receipt(monkeypatch):
    enable_public_free(monkeypatch)
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_WINDOW", "paced")
    calls = []

    def provider(req):
        payload = json.loads(req.content)
        assert payload["messages"][0] == {"role": "system", "content": model.PUBLIC_CHAT_POLICY}
        assert payload["provider"]["allow_fallbacks"] is False
        assert set(payload["provider"]["max_price"].values()) == {0}
        calls.append(payload)
        return httpx.Response(200, json={
            "model": "example/test-model:free", "usage": {"cost": 0},
            "choices": [{"message": {"content": "This is a test response."}, "finish_reason": "stop"}],
        })

    assert "English if unclear" in model.PUBLIC_CHAT_POLICY
    assert model.PUBLIC_CHAT_POLICY.isascii()
    assert "Explicit output language wins" in model.PUBLIC_CHAT_POLICY
    assert len(model.PUBLIC_CHAT_POLICY) < len(model.POLICY) // 2
    with configured(monkeypatch, provider) as client:
        status = client.get("/studio-api/public/status").json()
        assert status["local_window_seconds"] == 86400
        assert status["local_window_limit"] == 50
        assert status["local_parallel_limit"] == 4
        assert status["local_refill_seconds"] == 1728
        assert status["local_burst_limit"] == status["remaining_process_attempts"] == 8
        body = public_body(client)
        origin = {"Origin": model.PUBLIC_STUDIO_ORIGIN}
        endpoint = "/studio-api/public/respond"
        body["messages"][0]["content"] = "یک جمله بنویس"
        result = client.post(endpoint, json=body, headers=origin)
        assert result.status_code == 200 and result.json()["text"] == "This is a test response."
        assert calls[0]["messages"][1:] == body["messages"]
        monkeypatch.setattr(model, "PUBLIC_CHAT_POLICY", model.PUBLIC_CHAT_POLICY + " Changed.")
        assert client.post(endpoint, json=body, headers=origin).status_code == 409
        assert len(calls) == 1
        assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == 7


def test_paced_does_not_override_explicit_broken_durable_budget(monkeypatch):
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_WINDOW", "paced")
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_BUDGET_DIR", "")
    budget = model.create_public_free_budget()
    assert not budget.reserve()
    assert budget.admission_closed()


def test_public_queue_serializes_two_waiters_without_spending_or_leaking():
    import anyio

    async def run():
        limiter = anyio.CapacityLimiter(1)
        order = []

        async def waiter(index):
            assert await model.acquire_chat_slot(limiter, True)
            try:
                assert limiter.borrowed_tokens == 1
                order.append(index)
            finally:
                limiter.release()

        async def blocked(public, error):
            with pytest.raises(error):
                await model.acquire_chat_slot(limiter, public, 0.02)

        assert not await model.acquire_chat_slot(limiter, True)
        async with anyio.create_task_group() as group:
            group.start_soon(blocked, True, TimeoutError)
            group.start_soon(blocked, False, anyio.WouldBlock)
        assert not limiter.statistics().tasks_waiting
        async with anyio.create_task_group() as group:
            for index in range(2):
                group.start_soon(waiter, index)
                with anyio.fail_after(2):
                    while limiter.statistics().tasks_waiting < index + 1:
                        await anyio.sleep(0)
            group.start_soon(blocked, True, anyio.WouldBlock)
            await anyio.sleep(0)
            limiter.release()
        assert order == [0, 1]
        assert limiter.borrowed_tokens == limiter.statistics().tasks_waiting == 0

    anyio.run(run)


def test_public_waiter_rechecks_receipt_suspension_before_dispatch(monkeypatch):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Event
    import time
    import anyio

    enable_public_free(monkeypatch)
    entered, finish = Event(), Event()
    calls = []

    async def provider(req):
        calls.append(1)
        entered.set()
        with anyio.fail_after(5):
            while not finish.is_set():
                await anyio.sleep(0.01)
        return httpx.Response(200, json={"model": "wrong", "usage": {"cost": 0}})

    with configured(monkeypatch, provider) as client:
        body = public_body(client)
        limiter = client.app.state.public_free_limiter

        def send():
            return client.post("/studio-api/public/respond", json=body,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN}).status_code

        with ThreadPoolExecutor(max_workers=2) as pool:
            first = pool.submit(send)
            assert entered.wait(2)
            second = pool.submit(send)
            try:
                for _ in range(100):
                    if client.portal.call(lambda: limiter.statistics().tasks_waiting) == 1:
                        break
                    time.sleep(0.01)
                else:
                    pytest.fail("No waiting request")
            finally:
                finish.set()
            assert first.result() == 502
            assert second.result() == 503
        assert calls == [1]
        assert limiter.borrowed_tokens == 0


@pytest.mark.parametrize("bad_receipt", [False, True])
def test_paced_four_active_four_waiting_and_overflow(monkeypatch, bad_receipt):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Event
    import time

    enable_public_free(monkeypatch)
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_WINDOW", "paced")
    all_active, release = Event(), Event()
    calls = []

    async def provider(req):
        calls.append(json.loads(req.content)["messages"][-1]["content"])
        if len(calls) == 4:
            all_active.set()
        with anyio.fail_after(8):
            while not release.is_set():
                await anyio.sleep(0.01)
        return httpx.Response(200, json={
            "model": "wrong" if bad_receipt else "example/test-model:free",
            "usage": {"cost": 0},
            "choices": [{"message": {"content": "OK"}, "finish_reason": "stop"}],
        })

    with configured(monkeypatch, provider) as client:
        body = public_body(client)
        limiter = client.app.state.public_free_limiter
        budget = client.app.state.public_free_budget

        def send(i):
            data = dict(body, messages=[{"role": "user", "content": str(i)}])
            return client.post("/studio-api/public/respond", json=data,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN}).status_code

        with ThreadPoolExecutor(max_workers=8) as pool:
            try:
                active = [pool.submit(send, i) for i in range(4)]
                assert all_active.wait(2)
                waiting = [pool.submit(send, i) for i in range(4, 8)]
                for _ in range(200):
                    if client.portal.call(lambda: limiter.statistics().tasks_waiting) == 4:
                        break
                    time.sleep(0.005)
                else:
                    pytest.fail("Four requests did not queue")
                assert send(8) == 429
                assert budget.snapshot() == (4, 0)
            finally:
                release.set()
            assert [f.result() for f in active] == ([502] * 4 if bad_receipt else [200] * 4)
            assert [f.result() for f in waiting] == ([503] * 4 if bad_receipt else [200] * 4)
        assert sorted(calls) == (["0", "1", "2", "3"] if bad_receipt else ["0", "1", "2", "3", "4", "5", "6", "7"])
        assert limiter.borrowed_tokens == limiter.statistics().tasks_waiting == 0
        assert budget.admission_closed() == bad_receipt
        if not bad_receipt:
            assert budget.snapshot()[0] == 0


def test_public_immediate_disconnect_preserves_capacity(monkeypatch):
    enable_public_free(monkeypatch)
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_WINDOW", "paced")
    calls = []

    async def disconnected(self):
        return True

    async def provider(req):
        calls.append(True)
        raise AssertionError("disconnected request dispatched")

    with configured(monkeypatch, provider) as client:
        body = public_body(client)
        state = client.app.state
        initial = state.public_free_budget.snapshot()
        monkeypatch.setattr(model.Request, "is_disconnected", disconnected)
        response = client.post("/studio-api/public/respond", json=body,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
        assert response.status_code == 408
        assert state.public_free_budget.snapshot() == initial
        assert state.public_free_limiter.borrowed_tokens == 0
        assert not calls


def test_paced_burst_and_recovery_without_provider():
    async def run():
        now = [0.0]
        budget = model.PacedPublicBudget(clock=lambda: now[0])
        limiter = anyio.CapacityLimiter(4)
        counts = []

        async def submit():
            try:
                queued = await model.acquire_chat_slot(limiter, True)
            except anyio.WouldBlock:
                counts.append("busy")
                return
            try:
                assert budget.reserve()
                counts.append("queued" if queued else "direct")
                await release.wait()
            finally:
                limiter.release()

        for wave in range(10):
            release = anyio.Event()
            counts.clear()
            with anyio.fail_after(10):
                async with anyio.create_task_group() as group:
                    for _ in range(100):
                        group.start_soon(submit)
                    while len(counts) < 96:
                        await anyio.sleep(0)
                    assert limiter.statistics().tasks_waiting == 4
                    assert limiter.borrowed_tokens == 4
                    assert budget.snapshot() == (4, 0)
                    release.set()
            assert (counts.count("direct"), counts.count("queued"), counts.count("busy")) == (4, 4, 92)
            assert budget.snapshot()[0] == 0
            assert limiter.borrowed_tokens == limiter.statistics().tasks_waiting == 0
            now[0] += 86400
            assert budget.snapshot() == (8, 0)

    anyio.run(run)


def test_public_invisible_turns_rejected_before_quota(monkeypatch):
    enable_public_free(monkeypatch)
    seen = []
    with configured(monkeypatch, lambda req: seen.append(req) or httpx.Response(502)) as client:
        body = public_body(client)
        budget = client.app.state.public_free_budget
        before = budget.snapshot()
        for blank in (" \n\t", "\u200c\u200b\ufeff", "\u2067\u200f\u2069", "\x00\ufe0f",
                      "\u115f\u1160\u3164\uffa0\u2800"):
            body["messages"] = [{"role": "user", "content": blank}]
            result = client.post("/studio-api/public/respond", json=body,
                                 headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
            assert result.status_code == 422
        assert budget.snapshot() == before
        assert seen == []


@pytest.mark.parametrize("value", ["\u200c \u200f", "\ufeff\u2060", "\ufe0f\x00", "\u3164\u2800"])
def test_invisible_answers_never_complete(value):
    with pytest.raises(ValueError):
        model.accepted_buffered_answer(json.dumps({"choices": [
            {"message": {"content": value}, "finish_reason": "stop"}]}).encode())
    with pytest.raises(ValueError):
        model.accepted_anthropic_answer(json.dumps({
            "type": "message", "role": "assistant", "stop_reason": "end_turn",
            "content": [{"type": "text", "text": value}]}).encode())
    stream = model.ModelAnswerStream()
    list(stream.feed(chat_delta(value, "stop")))
    with pytest.raises(ValueError):
        list(stream.feed(b"data: [DONE]\n\n"))
    assert not stream.finished


def chat_delta(value, finish=None):
    data = {"choices": [{"index": 0, "delta": {"content": value}, "finish_reason": finish}]}
    return b"data: " + json.dumps(data).encode() + b"\n\n"


@pytest.mark.parametrize("value", ["می\u200cخواهم", "👩‍⚕️", "نَعَم", "。", "42"])
def test_chat_preserves_multilingual_text_across_deltas(value):
    parts = ["\u200f", *value, "\u200c"]
    original = "".join(parts)
    assert model.Message(role="user", content=original).content == original
    stream = model.ModelAnswerStream()
    output = [delta for part in parts for delta in stream.feed(chat_delta(part))]
    list(stream.feed(chat_delta("", "stop") + b"data: [DONE]\n\n"))
    assert stream.finished and "".join(output) == original


@pytest.mark.parametrize("code,category,pause", [
    (400, "request_rejected", 0),
    (413, "request_rejected", 0),
    (422, "request_rejected", 0),
    (401, "authorization_rejected", 120),
    (403, "permission_rejected", 0),
    (402, "payment_required", 120),
    (404, "route_not_found", 120),
    (500, "provider_server_error", 30),
    (502, "provider_server_error", 30),
    (504, "provider_server_error", 30),
    (418, "other_rejection", 0),
    (302, "other_rejection", 0),
])
def test_public_upstream_rejection_is_bounded_and_classified(monkeypatch, code, category, pause):
    from adaptive_homeostasis import AdaptiveHomeostasis
    enable_public_free(monkeypatch)
    now = [100.0]
    calls = []

    def provider(req):
        calls.append(req)
        assert req.headers["authorization"] == "Bearer isolated-public-demo-key"
        payload = json.loads(req.content)
        assert payload["provider"] == {"max_price": {"prompt": 0, "completion": 0, "request": 0},
                                       "allow_fallbacks": False}
        # Untrusted body and headers must not become diagnostics or response data.
        return httpx.Response(code, content=b"private-upstream-error-marker",
                              headers={"X-Merikation-Upstream-Category": "untrusted-marker",
                                       "Retry-After": "untrusted-marker"})

    with configured(monkeypatch, provider) as client:
        client.app.state.adaptive_homeostasis = AdaptiveHomeostasis(enabled=False, clock=lambda: now[0])
        body = public_body(client)
        origin = {"Origin": model.PUBLIC_STUDIO_ORIGIN}
        endpoint = "/studio-api/public/respond"
        before = client.app.state.public_free_budget.snapshot()[0]
        first = client.post(endpoint, json=body, headers=origin)
        assert first.status_code == 502
        assert first.json() == {"detail": "Model provider rejected the request"}
        assert first.headers["x-merikation-upstream-category"] == category
        assert first.headers["cache-control"] == "no-store"
        assert "marker" not in first.text and "marker" not in str(first.headers)
        assert client.app.state.public_free_budget.snapshot()[0] == before - 1
        assert len(calls) == 1
        status = client.get("/studio-api/public/status").json()
        assert status["provider_cooldown_seconds"] == pause
        assert client.app.state.adaptive_homeostasis.retry_after("primary") == 0
        if pause:
            assert first.headers["retry-after"] == str(pause)
            blocked = client.post(endpoint, json=body, headers=origin)
            assert blocked.status_code == 503
            assert client.app.state.public_free_budget.snapshot()[0] == before - 1
            assert len(calls) == 1
            now[0] += pause
            assert client.get("/studio-api/public/status").json()["provider_cooldown_seconds"] == 0
            assert len(calls) == 1
        else:
            assert "retry-after" not in first.headers
            assert client.post(endpoint, json=body, headers=origin).status_code == 502
            assert len(calls) == 2


def test_private_rejection_has_no_public_diagnostic_header(monkeypatch):
    with configured(monkeypatch, lambda _: httpx.Response(401)) as client:
        response = client.post("/studio-api/respond", json=BODY, headers=AUTH)
        assert response.status_code == 502
        assert "x-merikation-upstream-category" not in response.headers
        assert client.app.state.adaptive_homeostasis.retry_after("public") == 0

@pytest.mark.parametrize("choice,category", [
    ({"message": {"content": None, "reasoning": "not for display"}, "finish_reason": "length"}, "answer_budget_exhausted"),
    ({"message": {"content": "   "}, "finish_reason": "length"}, "answer_budget_exhausted"),
    ({"message": {"content": None}, "finish_reason": "stop"}, "empty_text_answer"),
    ({"message": {"content": ""}, "finish_reason": "stop"}, "empty_text_answer"),
    ({"message": {"content": ["not for display"]}, "finish_reason": "stop"}, "invalid_text_answer"),
    ({"message": {"content": "not for display", "tool_calls": [{"id": "secret"}]}, "finish_reason": "length"}, "invalid_text_answer"),
    ({"message": {"content": None, "role": "user"}, "finish_reason": "length"}, "invalid_text_answer"),
    ({"message": {"content": None}, "finish_reason": "unknown"}, "invalid_text_answer"),
    (None, "invalid_text_answer"),
])
def test_public_buffered_rejection_reports_fixed_category_without_exposing_provider(monkeypatch, choice, category):
    enable_public_free(monkeypatch)
    calls = []

    def provider(req):
        calls.append(json.loads(req.content))
        return httpx.Response(200, json={
            "model": "example/test-model:free", "usage": {"cost": 0}, "choices": [choice],
        }, headers={"X-Merikation-Upstream-Category": "untrusted upstream diagnostic"})

    with configured(monkeypatch, provider) as client:
        body = {**public_body(client), "max_output_tokens": 512}
        response = client.post("/studio-api/public/respond", json=body,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
        assert response.status_code == 502
        assert response.headers["x-merikation-upstream-category"] == category
        assert response.headers["cache-control"] == "no-store"
        assert response.json() == {"detail": "Invalid text-only model response"}
        assert "not for display" not in response.text
        assert len(calls) == 1 and calls[0]["max_tokens"] == 512
        assert calls[0]["provider"] == {"max_price": {"prompt": 0, "completion": 0, "request": 0},
                                        "allow_fallbacks": False}
        status = client.get("/studio-api/public/status").json()
        assert status["configured"] is True
        assert status["remaining_process_attempts"] == model.PUBLIC_FREE_MAX_ATTEMPTS - 1
        assert not client.app.state.public_free_budget.receipt_fault()


def test_private_buffered_rejection_keeps_generic_contract(monkeypatch):
    with configured(monkeypatch, lambda _: httpx.Response(200, json={
        "choices": [{"message": {"content": None, "reasoning": "not for display"},
                     "finish_reason": "length"}],
    })) as client:
        response = client.post("/studio-api/respond", json=BODY, headers=AUTH)
        assert response.status_code == 502
        assert response.json() == {"detail": "Invalid text-only model response"}
        assert "x-merikation-upstream-category" not in response.headers

def test_lightning_free_direct_answer_uses_same_zero_price_guards(monkeypatch):
    enable_public_free(monkeypatch)
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_ID", "nvidia/nemotron-3.5-lightning:free")
    calls = []

    def provider(req):
        calls.append(json.loads(req.content))
        return httpx.Response(200, json={
            "model": "nvidia/nemotron-3.5-lightning:free", "usage": {"cost": 0},
            "choices": [{"message": {"content": "پیام دریافت شد."}, "finish_reason": "stop"}],
        })

    with configured(monkeypatch, provider) as client:
        body = {**public_body(client), "max_output_tokens": 512}
        response = client.post("/studio-api/public/respond", json=body,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
        assert response.status_code == 200 and response.json()["text"] == "پیام دریافت شد."
        assert len(calls) == 1
        assert calls[0]["reasoning"] == {"effort": "none", "exclude": True}
        assert calls[0]["max_tokens"] == 512 and calls[0]["stream"] is False
        assert calls[0]["provider"] == {"max_price": {"prompt": 0, "completion": 0, "request": 0},
                                        "allow_fallbacks": False}
        # Only the exact public free route receives the new compatibility control.
        for other_kind, other_model in [
            ("openrouter-free", "example/test-model:free"),
            ("generic", "nvidia/nemotron-3.5-lightning:free"),
        ]:
            other = model.provider_payload(other_model, [{"role": "user", "content": "test"}],
                                           stream=False, max_output_tokens=128, adapter_name=other_kind)
            assert "reasoning" not in other

@pytest.mark.parametrize("prompt,reply", [
    ("Please copyedit this sentence: The report were sent.", "The report was sent."),
    ("یک جمله درباره امید بنویس", "Hope can help us keep going when the outcome is uncertain."),
    ("Translate the word hope into Persian.", "Hope means امید in Persian."),
    ("Use the name José and the quotation «bonjour» exactly.", "José said «bonjour»."),
])
def test_public_english_first_preserves_requested_content_and_zero_price(monkeypatch, prompt, reply):
    enable_public_free(monkeypatch)
    calls = []

    def provider(req):
        calls.append(json.loads(req.content))
        return httpx.Response(200, json={
            "model": "example/test-model:free", "usage": {"cost": 0},
            "choices": [{"message": {"content": reply}, "finish_reason": "stop"}],
        })

    with configured(monkeypatch, provider) as client:
        body = {**public_body(client), "messages": [{"role": "user", "content": prompt}], "max_output_tokens": 512}
        response = client.post("/studio-api/public/respond", json=body,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
        assert response.status_code == 200 and response.json()["text"] == reply
        assert len(calls) == 1
        assert calls[0]["messages"] == [{"role": "system", "content": model.PUBLIC_CHAT_POLICY},
                                         {"role": "user", "content": prompt}]
        assert calls[0]["provider"] == {"max_price": {"prompt": 0, "completion": 0, "request": 0},
                                        "allow_fallbacks": False}
        assert calls[0]["max_tokens"] == 512
        assert "English if unclear" in model.PUBLIC_CHAT_POLICY
        assert "silently edit once" in model.PUBLIC_CHAT_POLICY
        assert "Respect privacy and human judgment" in model.PUBLIC_CHAT_POLICY
        assert "user's language" in model.POLICY  # Private multilingual contract unaffected.


def test_super_vl_direct_answer_rejects_both_prior_review_identities(monkeypatch):
    enable_public_free(monkeypatch)
    model_id = "nvidia/nemotron-3.5-super-vl:free"
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_ID", model_id)
    calls = []

    def provider(req):
        calls.append(json.loads(req.content))
        return httpx.Response(200, json={
            "model": model_id, "usage": {"cost": 0},
            "choices": [{"message": {"content": "The data show an association, not causation."}, "finish_reason": "stop"}],
        })

    with configured(monkeypatch, provider) as client:
        body = {**public_body(client), "max_output_tokens": 512}
        # Both deployed prior profiles must be rejected before admission, even
        # after unrelated policy text changes.
        import hashlib
        policy_hash = hashlib.sha256(model.PUBLIC_CHAT_POLICY.encode("utf-8")).hexdigest()
        before = client.get("/studio-api/public/status").json()["remaining_process_attempts"]
        for old_suffix in ("", "\nreasoning:low-effort-v1"):
            old_id = hashlib.sha256((model.OPENROUTER_CHAT_COMPLETIONS + "\n" + model_id
                                     + "\nadapter:openrouter-free" + old_suffix
                                     + "\npolicy-sha256:" + policy_hash).encode("utf-8")).hexdigest()
            assert old_id != body["configuration_id"]
            old = {**body, "configuration_id": old_id}
            rejected = client.post("/studio-api/public/respond", json=old,
                                   headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
            assert rejected.status_code == 409 and not calls
            assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == before
        response = client.post("/studio-api/public/respond", json=body,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
        assert response.status_code == 200 and response.json()["text"] == "The data show an association, not causation."
        assert len(calls) == 1
        assert calls[0]["model"] == model_id
        assert calls[0]["reasoning"] == {"effort": "none", "exclude": True}
        assert calls[0]["max_tokens"] == 512 and calls[0]["stream"] is False
        assert calls[0]["provider"] == {"max_price": {"prompt": 0, "completion": 0, "request": 0},
                                        "allow_fallbacks": False}


@pytest.mark.parametrize("kind,model_id,expected", [
    ("openrouter-free", "nvidia/nemotron-3.5-super-vl:free", {"effort": "none", "exclude": True}),
    ("openrouter-free", "nvidia/nemotron-3.5-lightning:free", {"effort": "none", "exclude": True}),
    ("openrouter-free", "example/other-model:free", None),
    ("generic", "nvidia/nemotron-3.5-super-vl:free", None),
    ("generic", "nvidia/nemotron-3.5-super-vl", None),
])
def test_bounded_reasoning_control_is_scoped_to_exact_free_id(kind, model_id, expected):
    for limit in (32, 128, 512):
        payload = model.provider_payload(model_id, [{"role": "user", "content": "test"}],
                                         stream=False, max_output_tokens=limit, adapter_name=kind)
        assert payload.get("reasoning") == expected
        if kind == "openrouter-free":
            assert payload["max_tokens"] == limit
            assert payload["provider"] == {"max_price": {"prompt": 0, "completion": 0, "request": 0},
                                           "allow_fallbacks": False}


@pytest.mark.parametrize("prompt,reply", [
    ("Write 75–100 words using these invented study notes: 60 participants; "
     "12 of 30 vs 6 of 30 improved; nonrandom allocation. No causal inference.",
     "Synthetic academic draft"),
    ("Write exactly 20 words for an email requesting a deadline extension.",
     "Synthetic professional draft"),
    ("Seven boxes of twelve pencils; remove nineteen. Return only the integer.",
     "65"),
])
def test_super_vl_public_length_and_research_policy_is_single_call(monkeypatch, prompt, reply):
    enable_public_free(monkeypatch)
    model_id = "nvidia/nemotron-3.5-super-vl:free"
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_ID", model_id)
    calls = []

    def provider(req):
        calls.append(json.loads(req.content))
        return httpx.Response(200, json={
            "model": model_id, "usage": {"cost": 0},
            "choices": [{"message": {"content": reply}, "finish_reason": "stop"}],
        })

    with configured(monkeypatch, provider) as client:
        origin = {"Origin": model.PUBLIC_STUDIO_ORIGIN}
        turns = [{"role": "user", "content": prompt}]
        body = {**public_body(client), "messages": turns, "max_output_tokens": 512}
        # Actual previously deployed direct-answer review identity; a policy
        # change must not reuse it, even with otherwise identical settings.
        before = client.get("/studio-api/public/status").json()["remaining_process_attempts"]
        for old_id in ("be512513898eb3f509c9c1aa247e735eba7b785849292320c8d3906d189f467d",
                       "b18c3369f9b9508aa0dfe62572986428c86f83664f31b1aa737d69cc098c038b",
                       "b3dd5e9dc2af503f4b22441399f385fd6a24a8955c0e0fe878748eafe75a7a31"):
            old = {**body, "configuration_id": old_id}
            assert client.post("/studio-api/public/respond", json=old, headers=origin).status_code == 409
            assert not calls
            assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == before
        response = client.post("/studio-api/public/respond", json=body, headers=origin)
        assert response.status_code == 200 and response.json()["text"] == reply
        assert response.json()["semantic_review_performed"] is False
        assert response.json()["independent_verification"] is False
        assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == before - 1
        assert len(calls) == 1
        payload = calls[0]
        assert payload["messages"][1:] == turns
        assert payload["messages"][0]["role"] == "system"
        if prompt.startswith("Write 75"):
            assert "75 to 100 whitespace-separated words; target 87" in payload["messages"][0]["content"]
            assert response.json()["word_count_check"] == {
                "method": "whitespace-v1", "requested_min": 75, "requested_max": 100,
                "actual": 3, "status": "below_minimum",
            }
        elif prompt.startswith("Write exactly"):
            assert "20 to 20 whitespace-separated words; target 20" in payload["messages"][0]["content"]
            assert response.json()["word_count_check"]["status"] == "below_minimum"
        else:
            assert payload["messages"][0]["content"] == model.PUBLIC_CHAT_POLICY
            assert "word_count_check" not in response.json()
        assert payload["model"] == model_id
        assert payload["max_tokens"] == 512 and payload["stream"] is False
        assert payload["reasoning"] == {"effort": "none", "exclude": True}
        assert payload["provider"] == {"max_price": {"prompt": 0, "completion": 0, "request": 0},
                                       "allow_fallbacks": False}
        policy = payload["messages"][0]["content"]
        for phrase in ("Honor word counts and ranges over brevity", "aim mid-range",
                       "silently check word count", "group counts, denominators, assignment and limits",
                       "distinguish association from causation",
                       "Never invent statistics, significance, citations or mechanisms",
                       "complete useful core", "never claim unfinished work is complete"):
            assert phrase in policy
        assert len(model.PUBLIC_CHAT_POLICY) < len(model.POLICY) // 2
        assert model.PUBLIC_PSYCHE_GUIDANCE in policy
        assert model.PUBLIC_PSYCHE_GUIDANCE not in model.POLICY
        assert "Honor word counts and ranges over brevity" not in model.POLICY


@pytest.mark.parametrize("prompt,reply,finish,expected", [
    ("Write 3–5 words about rain.", "Rain touches glass.", "stop", "within_range"),
    ("Write 5–6 words about rain.", "Rain touches glass.", "stop", "below_minimum"),
    ("Write exactly 2 words about rain.", "Rain touches glass.", "stop", "above_maximum"),
    ("Write exactly 3 words about rain.", "Rain touches glass.", "length", "incomplete"),
    ('Explain the quoted instruction: "Write 75–100 words."', "Rain touches glass.", "stop", None),
])
def test_public_word_count_metadata_preserves_answer_and_single_call(monkeypatch, prompt, reply, finish, expected):
    enable_public_free(monkeypatch)
    calls = []

    def provider(req):
        calls.append(json.loads(req.content))
        return httpx.Response(200, json={
            "model": "example/test-model:free", "usage": {"cost": 0},
            "choices": [{"message": {"content": reply}, "finish_reason": finish}],
        })

    with configured(monkeypatch, provider) as client:
        before = client.get("/studio-api/public/status").json()["remaining_process_attempts"]
        turns = [{"role": "user", "content": prompt}]
        request = {**public_body(client), "messages": turns, "max_output_tokens": 512}
        response = client.post("/studio-api/public/respond", json=request,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
        assert response.status_code == 200 and response.json()["text"] == reply
        assert response.json()["truncated"] == (finish == "length")
        assert response.json()["semantic_review_performed"] is False
        assert response.json()["independent_verification"] is False
        if expected is None:
            assert "word_count_check" not in response.json()
            assert calls[0]["messages"][0]["content"] == model.PUBLIC_CHAT_POLICY
        else:
            assert response.json()["word_count_check"]["actual"] == 3
            assert response.json()["word_count_check"]["status"] == expected
        assert len(calls) == 1
        assert calls[0]["messages"][1:] == turns
        assert calls[0]["max_tokens"] == 512
        assert calls[0]["provider"] == {"max_price": {"prompt": 0, "completion": 0, "request": 0},
                                         "allow_fallbacks": False}
        assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == before - 1


RESEARCH_COUNTS_PROMPT = (
    "Rewrite the following fictional research notes as a polished 75–100-word academic results-and-interpretation paragraph. "
    "Use no heading. Preserve all counts and the distinction between association and causation. "
    "Do not invent p-values, significance, citations, or mechanisms. Notes: 72 participants chose their own group. "
    "18 of 36 participants using a journal and 9 of 36 not using a journal reported better sleep. "
    "Assignment was not randomized. Self-selection may affect the comparison. "
    "The data cannot establish that journaling caused better sleep."
)


@pytest.mark.parametrize("prompt,reply,finish,expected", [
    (RESEARCH_COUNTS_PROMPT, "18 participants and 9 of 36 reported better sleep.", "stop", (4, 3, 2, 1, "missing_cues")),
    (RESEARCH_COUNTS_PROMPT, "Among 72 participants, 18/36 and 9 out of 36 reported better sleep.", "stop", (4, 4, 2, 2, "all_cues_present")),
    (RESEARCH_COUNTS_PROMPT, "72 participants, 18 of 36, 9 of 36.", "length", (4, 4, 2, 2, "incomplete")),
    (RESEARCH_COUNTS_PROMPT, "Seventy-two participants; eighteen of thirty-six and nine of thirty-six.", "stop", (4, 4, 2, 2, "all_cues_present")),
    (RESEARCH_COUNTS_PROMPT, "Seventy-two participants chose their own study group rather than being randomly assigned. Of the 36 participants using a journal, 18 reported better sleep, compared with 9 of 36 who did not use a journal. The journal-using group reported better sleep at twice the frequency of the non-journaling group. Because assignment was not randomized, self-selection may affect this comparison. The data show an association and cannot establish that journaling caused better sleep.", "stop", (4, 4, 2, 2, "all_cues_present")),
    (RESEARCH_COUNTS_PROMPT, "Seventy-two participants chose their own group rather than being randomly assigned. Of the 36 participants who used a journal, 18 reported better sleep, compared with 9 of the 36 who did not use one. Because assignment was not randomized and participants self-selected into conditions, the higher reported rate among journal users may reflect pre-existing differences rather than the intervention itself. These findings therefore show only an association between journaling and self-reported sleep improvement and cannot establish that journaling caused better sleep.", "stop", (4, 4, 2, 2, "all_cues_present")),
    (RESEARCH_COUNTS_PROMPT, "Seventy-two participants chose their own group, and assignment was not randomized. Of 36 participants using a journal, 18 reported better sleep; of 36 not using a journal, 9 reported better sleep. These figures show an association between journaling and self-reported sleep improvement among self-selected participants. Because groups were not randomly assigned, self-selection may affect the comparison. The data cannot establish that journaling caused better sleep.", "stop", (4, 4, 2, 2, "all_cues_present")),
    (RESEARCH_COUNTS_PROMPT, 'The study included 72 participants who selected their own groups rather than being assigned through a randomized procedure. Among participants who used a journal, 18 of 36 reported better sleep during the comparison. Among those who did not use a journal, 9 of 36 reported better sleep. Although improvement was reported more frequently in the journaling group, self-selection may affect the observed difference between groups. Consequently, these findings describe an association and cannot establish that journaling caused the improvement in sleep.', "stop", (4, 4, 2, 2, "all_cues_present")),
    ("Rewrite this academic request, preserve all counts. Notes: 72 participants, 18.5% improved.", "Synthetic response", "stop", None),
    ("Calculate seven times twelve minus nineteen; return only the integer.", "65", "stop", None),
])
def test_public_research_numeric_cues_single_call_and_no_text_modification(monkeypatch, prompt, reply, finish, expected):
    enable_public_free(monkeypatch)
    calls = []

    def provider(req):
        calls.append(json.loads(req.content))
        return httpx.Response(200, json={
            "model": "example/test-model:free", "usage": {"cost": 0},
            "choices": [{"message": {"content": reply}, "finish_reason": finish}],
        })

    with configured(monkeypatch, provider) as client:
        before = client.get("/studio-api/public/status").json()["remaining_process_attempts"]
        turns = [{"role": "user", "content": prompt}]
        request = {**public_body(client), "messages": turns, "max_output_tokens": 512}
        response = client.post("/studio-api/public/respond", json=request,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
        assert response.status_code == 200 and response.json()["text"] == reply
        assert response.json()["semantic_review_performed"] is False
        assert response.json()["independent_verification"] is False
        assert len(calls) == 1 and calls[0]["messages"][1:] == turns
        policy = calls[0]["messages"][0]["content"]
        if expected is None:
            assert "research_count_check" not in response.json()
            assert "numeric-retention checklist" not in policy
            assert "Drafting plan for this paragraph" not in policy
        else:
            assert "include the supplied integer literals 72, 18, 36, 9" in policy
            assert "count/denominator pairs intact: 18 of 36; 9 of 36." in policy
            assert "72 participants chose their own group" not in policy
            assert response.json()["research_count_check"] == {
                "method": "research-integer-cues-v1",
                **dict(zip(("number_literals_expected", "number_literals_found",
                            "pair_cues_expected", "pair_cues_found", "status"), expected)),
            }
            assert "aim for 91 words using about 6 natural sentences averaging 15–16 words" in policy
            assert policy.index("Write one coherent research paragraph") > policy.index("numeric-retention checklist")
            assert "Drafting plan for this paragraph" not in policy
            assert "Explicit prose word contract" not in policy
            assert response.json()["word_count_check"]["requested_min"] == 75
            actual = len(reply.split())
            assert response.json()["word_count_check"]["actual"] == actual
            assert response.json()["word_count_check"]["status"] == (
                "incomplete" if finish == "length" else
                "below_minimum" if actual < 75 else "within_range"
            )
        assert calls[0]["max_tokens"] == 512
        assert calls[0]["provider"] == {"max_price": {"prompt": 0, "completion": 0, "request": 0},
                                       "allow_fallbacks": False}
        assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == before - 1


def test_private_research_prompt_has_no_public_count_contract():
    turns = [{"role": "user", "content": RESEARCH_COUNTS_PROMPT}]
    private_messages = model.response_messages(model.POLICY, turns, public_free=False)
    assert private_messages[1:] == turns
    assert "numeric-retention checklist" not in private_messages[0]["content"]
    assert "Explicit prose word contract" not in private_messages[0]["content"]
    assert "Drafting plan for this paragraph" not in private_messages[0]["content"]

 
def test_public_analytical_comparison_plan_and_worded_counts_one_call(monkeypatch):
    enable_public_free(monkeypatch)
    calls = []
    prompt = (
        "Write a 60–80-word analytical paragraph summarizing the following fictional experiment. "
        "Preserve all counts, calculate the observed difference in proportions in percentage points, "
        "and distinguish observed results from statistical certainty. Use no heading. "
        "Do not invent statistical significance, confidence intervals, citations, or mechanisms. "
        "Notes: 40 seedlings were randomly assigned to two groups. 14 of 20 seedlings receiving treatment "
        "and 8 of 20 receiving the control met the growth criterion. No uncertainty estimate was provided."
    )
    reply = (
        "Forty seedlings were randomly assigned to two groups for comparison. "
        "In the treatment group, fourteen of twenty seedlings met the growth criterion, representing seventy percent. "
        "In the control group, eight of twenty seedlings met the same criterion, representing forty percent. "
        "The observed difference was thirty percentage points in favor of treatment. "
        "However, without an uncertainty estimate, the observed difference does not establish statistical certainty."
    )
    def provider(req):
        calls.append(json.loads(req.content))
        return httpx.Response(200, json={
            "model": "example/test-model:free", "usage": {"cost": 0},
            "choices": [{"message": {"content": reply}, "finish_reason": "stop"}],
        })
    with configured(monkeypatch, provider) as client:
        before = client.get("/studio-api/public/status").json()["remaining_process_attempts"]
        turns = [{"role": "user", "content": prompt}]
        request = {**public_body(client), "messages": turns, "max_output_tokens": 512}
        response = client.post("/studio-api/public/respond", json=request,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
        assert response.status_code == 200 and response.json()["text"] == reply
        assert len(calls) == 1 and calls[0]["messages"][1:] == turns
        policy = calls[0]["messages"][0]["content"]
        assert "aim for 73 words by drafting about five natural sentences averaging 14–15 words" in policy
        assert "Do not combine the two group results into one sentence" in policy
        assert "Drafting plan for this paragraph" not in policy
        assert "Explicit prose word contract" not in policy
        assert "prioritize the FIRST complete answer" not in policy
        assert "14 of 20; 8 of 20" in policy
        assert "14 of 20 = 70%; 8 of 20 = 40%" in policy
        assert "First proportion minus second = 30 percentage points" in policy
        assert "count AND corresponding percentage" in policy
        assert response.json()["word_count_check"]["status"] == "within_range"
        assert response.json()["word_count_check"]["actual"] == len(reply.split())
        assert response.json()["research_count_check"]["status"] == "all_cues_present"
        assert response.json()["semantic_review_performed"] is False
        assert calls[0]["max_tokens"] == 512
        assert calls[0]["provider"] == {"max_price": {"prompt": 0, "completion": 0, "request": 0},
                                       "allow_fallbacks": False}
        assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == before - 1

 
def test_public_research_candidate_selection_consumes_one_attempt(monkeypatch):
    enable_public_free(monkeypatch)
    calls = []
    first = (
        "Of the 72 participants who self-selected their groups, 18 of 36 journal users and 9 of 36 non-users reported better sleep. "
        "Assignment was not randomized, so self-selection may influence the comparison. "
        "Consequently, the data indicate an association between journaling and reported sleep quality but cannot establish causation."
    )
    selected = (
        "The study included 72 participants who selected their own groups rather than being assigned through a randomized procedure. "
        "Among participants who used a journal, 18 of 36 reported better sleep during the comparison. "
        "Among those who did not use a journal, 9 of 36 reported better sleep. "
        "Although improvement was reported more frequently in the journaling group, self-selection may affect the observed difference between groups. "
        "Consequently, these findings describe an association and cannot establish that journaling caused the improvement in sleep."
    )
    framed = first + "\n=== ALTERNATE DRAFT ===\n" + selected

    def provider(req):
        calls.append(json.loads(req.content))
        return httpx.Response(200, json={
            "model": "example/test-model:free", "usage": {"cost": 0},
            "choices": [{"message": {"content": framed}, "finish_reason": "stop"}],
        })
    with configured(monkeypatch, provider) as client:
        before = client.get("/studio-api/public/status").json()["remaining_process_attempts"]
        turns = [{"role": "user", "content": RESEARCH_COUNTS_PROMPT}]
        body = {**public_body(client), "messages": turns, "max_output_tokens": 512}
        response = client.post("/studio-api/public/respond", json=body,
                               headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
        assert response.status_code == 200 and response.json()["text"] == selected
        assert response.json()["word_count_check"]["status"] == "within_range"
        assert response.json()["word_count_check"]["actual"] == len(selected.split())
        assert response.json()["research_count_check"]["status"] == "all_cues_present"
        assert response.json()["semantic_review_performed"] is False
        assert response.json()["independent_verification"] is False
        assert len(calls) == 1 and calls[0]["messages"][1:] == turns
        assert "=== ALTERNATE DRAFT ===" in calls[0]["messages"][0]["content"]
        assert calls[0]["max_tokens"] == 512
        assert calls[0]["provider"] == {"max_price": {"prompt": 0, "completion": 0, "request": 0},
                                       "allow_fallbacks": False}
        assert client.get("/studio-api/public/status").json()["remaining_process_attempts"] == before - 1
