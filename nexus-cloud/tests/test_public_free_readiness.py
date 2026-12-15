import json

import anyio
import httpx
import pytest

from public_free_readiness import OPENROUTER_CURRENT_KEY, SAMPLE_PROMPT, ENGLISH_SAMPLE_PROMPT, main, matches_persian_sample, matches_english_sample, provider_key_status, startup_key_preflight
from studio_model import OPENROUTER_CHAT_COMPLETIONS, PUBLIC_FREE_MAX_TOKENS, public_free_settings


@pytest.mark.parametrize(("response", "expected"), [
    (httpx.Response(200, json={"data": {"is_free_tier": True, "is_management_key": False}}),
     "FREE_TIER_KEY_REPORTED"),
    (httpx.Response(200, json={"data": {"is_free_tier": False, "is_management_key": False}}),
     "KEY_NOT_FREE_TIER"),
    (httpx.Response(200, json={"data": {"is_free_tier": True, "is_management_key": True}}),
     "KEY_NOT_FREE_TIER"),
    (httpx.Response(200, json={"data": {"is_free_tier": "true", "is_management_key": False}}),
     "INVALID_METADATA"),
    (httpx.Response(200, content=b"x" * 16_385), "INVALID_METADATA"),
    (httpx.Response(200, headers={"Content-Encoding": "gzip"}), "INVALID_METADATA"),
    (httpx.Response(302, headers={"Location": "https://elsewhere.invalid/"}), "METADATA_UNAVAILABLE"),
    (httpx.Response(401), "KEY_REJECTED"),
    (httpx.Response(429), "METADATA_UNAVAILABLE"),
])
def test_key_metadata_is_bounded_and_never_runs_model(response, expected):
    calls = []

    def provider(request):
        calls.append(str(request.url))
        assert request.method == "GET" and not request.content
        assert request.headers["authorization"] == "Bearer synthetic-key"
        return response

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(provider)) as client:
            assert await provider_key_status(client, "synthetic-key") == expected

    anyio.run(run)
    assert calls == [OPENROUTER_CURRENT_KEY]


def test_disabled_preflight_never_opens_provider_client(monkeypatch, capsys):
    monkeypatch.delenv("NEXUS_PUBLIC_FREE_CHAT", raising=False)
    assert anyio.run(main) == 1
    assert "PUBLIC_ROUTE_UNCONFIGURED" in capsys.readouterr().out

@pytest.mark.parametrize(("cap", "response_code", "reply_model", "cost", "expected"), [
    (0, 200, "test/model:free", 0, "SAMPLE_ZERO_COST_REPORTED"),
    (0, 200, "test/model:free", 0, "SAMPLE_TEXT_BUDGET_EXHAUSTED"),
    (0, 200, "test/model:free", 0, "SAMPLE_TEXT_TRUNCATED"),
    (0, 200, "test/model:free", 0, "SAMPLE_PERSIAN_CHECK_UNMET"),
    (None, 200, "test/model:free", 0, "ZERO_LIMIT_NOT_REPORTED"),
    (False, 200, "test/model:free", 0, "ZERO_LIMIT_NOT_REPORTED"),
    (0.01, 200, "test/model:free", 0, "ZERO_LIMIT_NOT_REPORTED"),
    (0, 402, "test/model:free", 0, "SAMPLE_CREDIT_OR_LIMIT_REJECTED"),
    (0, 404, "test/model:free", 0, "SAMPLE_MODEL_OR_ROUTE_NOT_FOUND"),
    (0, 429, "test/model:free", 0, "SAMPLE_HTTP_429_UNCLASSIFIED"),
    (0, 503, "test/model:free", 0, "SAMPLE_PROVIDER_UNAVAILABLE"),
    (0, 302, "test/model:free", 0, "SAMPLE_REJECTED"),
    (0, 200, "test/other:free", 0, "SAMPLE_MODEL_MISMATCH"),
    (0, 200, "test/model:free", None, "SAMPLE_ZERO_COST_UNVERIFIED"),
    (0, 200, "test/model:free", 0.00001, "SAMPLE_ZERO_COST_UNVERIFIED"),
])
def test_private_probe(cap, response_code, reply_model, cost, expected, monkeypatch, capsys):
    monkeypatch.delenv("NEXUS_PUBLIC_FREE_CHAT", raising=False)
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_ID", "test/model:free")
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_API_KEY", "synthetic-dedicated-key")
    calls = []
    answer = ("Planning helps prioritize everyday tasks."
              if expected == "SAMPLE_PERSIAN_CHECK_UNMET"
              else "برنامه‌ریزی به تو کمک می‌کند وقتت را بهتر مدیریت کنی و کارها را در اولویت بگذاری.")

    def provider(request):
        calls.append((request.method, str(request.url)))
        assert request.headers["authorization"] == "Bearer synthetic-dedicated-key"
        if request.method == "GET":
            return httpx.Response(200, json={"data": {
                "is_free_tier": True, "is_management_key": False,
                "limit": cap, "limit_remaining": cap,
            }})
        body = json.loads(request.content)
        assert body["messages"][-1] == {"role": "user", "content": SAMPLE_PROMPT}
        assert body["model"] == "test/model:free"
        assert body["max_tokens"] == PUBLIC_FREE_MAX_TOKENS and body["stream"] is False
        assert body["provider"] == {
            "max_price": {"prompt": 0, "completion": 0, "request": 0},
            "allow_fallbacks": False,
        }
        empty = expected == "SAMPLE_TEXT_BUDGET_EXHAUSTED"
        truncated = empty or expected == "SAMPLE_TEXT_TRUNCATED"
        retry_headers = {
            402: [("Retry-After", "synthetic-private-value")],
            404: [("Retry-After", "5"), ("Retry-After", "7")],
            429: [("Retry-After", "17")],
            503: [("Retry-After", "9999")],
        }
        return httpx.Response(response_code, headers=retry_headers.get(response_code), json={
            "model": reply_model, "usage": {"cost": cost}, "choices": [{
                "message": {"role": "assistant", "content": "" if empty else answer},
                "finish_reason": "length" if truncated else "stop",
            }]})

    new_client = httpx.AsyncClient
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kwargs: new_client(
        transport=httpx.MockTransport(provider), **kwargs))
    assert public_free_settings() is None
    assert anyio.run(main, True) == (0 if expected == "SAMPLE_ZERO_COST_REPORTED" else 1)
    report = capsys.readouterr().out
    attempted = expected != "ZERO_LIMIT_NOT_REPORTED"
    assert json.loads(report) == {
        "status": expected, "inference_attempted": attempted,
        "sample_language": "fa",
        "sample_zero_cost_reported": expected in {
            "SAMPLE_ZERO_COST_REPORTED", "SAMPLE_TEXT_BUDGET_EXHAUSTED",
            "SAMPLE_TEXT_TRUNCATED", "SAMPLE_PERSIAN_CHECK_UNMET",
        },
        "sample_http_status": response_code if attempted else None,
        "sample_retry_after_seconds": 17 if attempted and response_code == 429 else None,
        "remaining_free_requests_verified": False,
        "billing_and_provider_controls_verified": False,
    }
    assert calls == ([("GET", OPENROUTER_CURRENT_KEY)] +
                     ([("POST", OPENROUTER_CHAT_COMPLETIONS)] if attempted else []))
    assert "synthetic" not in report
    assert answer not in report


def test_private_probe_missing_or_shared_key_makes_no_http_call(monkeypatch, capsys):
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_ID", "test/model:free")
    monkeypatch.delenv("NEXUS_PUBLIC_FREE_MODEL_API_KEY", raising=False)
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kwargs: pytest.fail("unexpected HTTP client"))
    assert anyio.run(main, True) == 1
    assert json.loads(capsys.readouterr().out)["status"] == "DEDICATED_MODEL_UNCONFIGURED"
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_API_KEY", "synthetic-shared")
    monkeypatch.setenv("NEXUS_MODEL_SECONDARY_API_KEY", "synthetic-shared")
    assert anyio.run(main, True) == 1
    assert json.loads(capsys.readouterr().out)["status"] == "DEDICATED_MODEL_UNCONFIGURED"

@pytest.mark.parametrize(("answer", "expected"), [
    ("برنامه‌ریزی روزانه باعث صرفه‌جویی در زمان و کاهش استرس می‌شود.", True),
    ("می‌توانید کارها را مرتب کنید و با تمرکز بیشتری انجام دهید.", True),
    ("برنامه‌ریزی به مدیریت زمان و کاهش استرストس کمک می‌کند.", False),
    ("برنامه‌ریزی باعث تمرکز بیشتر و کاهش 而 استرس می‌شود.", False),
    ("برنامه‌ریزی روزانه به مدیریت زمان و تمرکز بیشتر کمک می‌کند.", True),
    ("امروز آسمان ابری است و شاید باران ببارد.", False),
    ("يساعد التخطيط اليومي على توفير الوقت وتقليل التوتر.", False),
    ("Daily planning helps manage time and prioritize work.", False),
    ("", False),
])
def test_fixed_sample_script_and_topic(answer, expected):
    assert matches_persian_sample(answer) is expected


@pytest.mark.parametrize("changes,cap,expected,contact", [
    ({}, 0, "FREE_TIER_KEY_REPORTED", True),
    ({}, 1, "ZERO_LIMIT_NOT_REPORTED", True),
    ({"NEXUS_PUBLIC_FREE_STARTUP_PREFLIGHT": "0"}, 0, None, False),
    ({"NEXUS_PUBLIC_FREE_CHAT": "1"}, 0, "PREFLIGHT_SKIPPED_PUBLIC_ROUTE_NOT_EXPLICITLY_DISABLED", False),
    ({"NEXUS_PUBLIC_FREE_CHAT": ""}, 0, "PREFLIGHT_SKIPPED_PUBLIC_ROUTE_NOT_EXPLICITLY_DISABLED", False),
    ({"NEXUS_PUBLIC_FREE_MODEL_API_KEY": ""}, 0, "DEDICATED_KEY_MISSING", False),
    ({"NEXUS_PUBLIC_FREE_MODEL_API_KEY": "   "}, 0, "DEDICATED_KEY_MISSING", False),
    ({"NEXUS_MODEL_API_KEY": "synthetic-dedicated-key"}, 0, "DEDICATED_KEY_REUSES_OPERATOR_KEY", False),
    ({"NEXUS_MODEL_SECONDARY_API_KEY": "synthetic-dedicated-key"}, 0, "DEDICATED_KEY_REUSES_OPERATOR_KEY", False),
    ({"NEXUS_MODEL_TERTIARY_API_KEY": " synthetic-dedicated-key "}, 0, "DEDICATED_KEY_REUSES_OPERATOR_KEY", False),
    ({"NEXUS_PUBLIC_FREE_MODEL_ID": ""}, 0, "DEDICATED_MODEL_ID_MISSING", False),
    ({"NEXUS_PUBLIC_FREE_MODEL_ID": "   "}, 0, "DEDICATED_MODEL_ID_MISSING", False),
    ({"NEXUS_PUBLIC_FREE_MODEL_ID": "test/model"}, 0, "DEDICATED_MODEL_ID_INVALID", False),
    ({"NEXUS_PUBLIC_FREE_MODEL_ID": "test/" + "x" * 151 + ":free"}, 0, "DEDICATED_MODEL_ID_INVALID", False),
    ({"NEXUS_PUBLIC_FREE_MODEL_ID": "test/model:free\n"}, 0, "DEDICATED_MODEL_ID_INVALID", False),
])
def test_startup_key_preflight_is_opt_in_and_metadata_only(changes, cap, expected, contact):
    env = {"NEXUS_PUBLIC_FREE_STARTUP_PREFLIGHT": "1",
           "NEXUS_PUBLIC_FREE_CHAT": "0",
           "NEXUS_PUBLIC_FREE_MODEL_ID": "test/model:free",
           "NEXUS_PUBLIC_FREE_MODEL_API_KEY": "synthetic-dedicated-key", **changes}
    calls = []

    def provider(request):
        calls.append(str(request.url))
        assert request.method == "GET" and not request.content
        assert request.headers["authorization"] == "Bearer synthetic-dedicated-key"
        return httpx.Response(200, json={"data": {"is_free_tier": True,
            "is_management_key": False, "limit": cap, "limit_remaining": cap,
            "label": "private fixture"}})

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(provider)) as client:
            return await startup_key_preflight(client, env)

    status = anyio.run(run)
    assert status == expected
    assert "synthetic-dedicated-key" not in (status or "")
    assert "test/model" not in (status or "")
    assert calls == ([OPENROUTER_CURRENT_KEY] if contact else [])
    if expected and expected.startswith("DEDICATED_"):
        from studio_model import dedicated_free_model_settings
        assert dedicated_free_model_settings(env) is None



@pytest.mark.parametrize("changes,cap,code,expected,contact", [
    ({}, 0, 200, "FREE_TIER_KEY_REPORTED", True),
    ({}, 1, 200, "ZERO_LIMIT_NOT_REPORTED", True),
    ({}, None, 200, "ZERO_LIMIT_NOT_REPORTED", True),
    ({}, 0, 401, "KEY_REJECTED", True),
    ({"NEXUS_PUBLIC_FREE_MODEL_API_KEY": ""}, 0, 200, "DEDICATED_KEY_MISSING", False),
    ({"NEXUS_MODEL_API_KEY": "synthetic-dedicated-key"}, 0, 200, "DEDICATED_KEY_REUSES_OPERATOR_KEY", False),
    ({"NEXUS_PUBLIC_FREE_MODEL_ID": ""}, 0, 200, "DEDICATED_MODEL_ID_MISSING", False),
    ({"NEXUS_PUBLIC_FREE_MODEL_ID": "test/model"}, 0, 200, "DEDICATED_MODEL_ID_INVALID", False),
])
def test_dedicated_metadata_only(changes, cap, code, expected, contact, monkeypatch, capsys):
    from public_free_readiness import dedicated_metadata_check
    for name in ("NEXUS_MODEL_API_KEY", "NEXUS_MODEL_SECONDARY_API_KEY",
                 "NEXUS_MODEL_TERTIARY_API_KEY"):
        monkeypatch.delenv(name, raising=False)
    for name, value in {
        "NEXUS_PUBLIC_FREE_CHAT": "0",
        "NEXUS_PUBLIC_FREE_MODEL_ID": "test/model:free",
        "NEXUS_PUBLIC_FREE_MODEL_API_KEY": "synthetic-dedicated-key",
        **changes,
    }.items():
        monkeypatch.setenv(name, value)
    calls = []

    def provider(request):
        calls.append((request.method, str(request.url)))
        assert request.method == "GET" and not request.content
        assert request.headers["authorization"] == "Bearer synthetic-dedicated-key"
        return httpx.Response(code, json={"data": {
            "is_free_tier": True, "is_management_key": False,
            "limit": cap, "limit_remaining": cap,
            "label": "PRIVATE_LABEL",
        }})

    new_client = httpx.AsyncClient
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kwargs: new_client(
        transport=httpx.MockTransport(provider), **kwargs))
    assert anyio.run(dedicated_metadata_check) == (0 if expected == "FREE_TIER_KEY_REPORTED" else 1)
    raw = capsys.readouterr().out
    assert json.loads(raw) == {
        "status": expected, "metadata_contact_attempted": contact,
        "inference_attempted": False, "remaining_free_requests_verified": False,
        "billing_and_provider_controls_verified": False,
        "public_activation_authorized": False,
    }
    assert calls == ([("GET", OPENROUTER_CURRENT_KEY)] if contact else [])
    assert "PRIVATE_LABEL" not in raw and "synthetic-dedicated-key" not in raw
    assert public_free_settings() is None


@pytest.mark.parametrize("answer,expected", [
    ("Daily planning helps manage time and prioritize tasks.", True),
    ("Planning ahead improves focus and reduces stress.", True),
    ("The weather is lovely on the island today.", False),
    ("برنامه‌ریزی به مدیریت زمان کمک می‌کند.", False),
    ("", False),
])
def test_english_sample_script_and_topic(answer, expected):
    assert matches_english_sample(answer) is expected


@pytest.mark.parametrize("answer,cost,expected", [
    ("Daily planning helps manage time and prioritize tasks.", 0, "SAMPLE_ZERO_COST_REPORTED"),
    ("برنامه‌ریزی به مدیریت زمان کمک می‌کند.", 0, "SAMPLE_ENGLISH_CHECK_UNMET"),
    ("Daily planning helps manage time and prioritize tasks.", 1, "SAMPLE_ZERO_COST_UNVERIFIED"),
])
def test_english_probe_still_sends_only_one_fixed_sample(answer, cost, expected, monkeypatch, capsys):
    for name in ("NEXUS_MODEL_API_KEY", "NEXUS_MODEL_SECONDARY_API_KEY", "NEXUS_MODEL_TERTIARY_API_KEY"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_CHAT", "0")
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_ID", "test/model:free")
    monkeypatch.setenv("NEXUS_PUBLIC_FREE_MODEL_API_KEY", "synthetic-dedicated-key")
    calls = []

    def provider(request):
        calls.append((request.method, str(request.url)))
        if request.method == "GET":
            return httpx.Response(200, json={"data": {"is_free_tier": True,
                "is_management_key": False, "limit": 0, "limit_remaining": 0}})
        body = json.loads(request.content)
        assert body["messages"][-1] == {"role": "user", "content": ENGLISH_SAMPLE_PROMPT}
        assert body["provider"] == {"max_price": {"prompt": 0, "completion": 0, "request": 0}, "allow_fallbacks": False}
        assert body["stream"] is False
        return httpx.Response(200, json={"model": "test/model:free", "usage": {"cost": cost},
            "choices": [{"message": {"role": "assistant", "content": answer}, "finish_reason": "stop"}]})

    new_client = httpx.AsyncClient
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kwargs: new_client(
        transport=httpx.MockTransport(provider), **kwargs))
    assert anyio.run(main, True, "en") == (0 if expected == "SAMPLE_ZERO_COST_REPORTED" else 1)
    report = json.loads(capsys.readouterr().out)
    assert report["status"] == expected and report["sample_language"] == "en"
    assert report["billing_and_provider_controls_verified"] is False
    assert calls == [("GET", OPENROUTER_CURRENT_KEY), ("POST", OPENROUTER_CHAT_COMPLETIONS)]
    assert public_free_settings() is None
