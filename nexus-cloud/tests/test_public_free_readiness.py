import anyio
import httpx
import pytest

from public_free_readiness import OPENROUTER_CURRENT_KEY, main, provider_key_status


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
