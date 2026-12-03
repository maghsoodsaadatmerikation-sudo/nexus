"""Regression checks for unambiguous zero-cost provider evidence."""
import anyio
import httpx
import pytest

from public_free_readiness import provider_key_status
from studio_model import verify_public_free_receipt


@pytest.mark.parametrize("raw", [
    b'{"model":"test/model:free","usage":{"cost":1,"cost":0}}',
    b'{"model":"other","model":"test/model:free","usage":{"cost":0}}',
    b'{"model":"test/model:free","usage":{"cost":1},"usage":{"cost":0}}',
    b'{"model":"test/model:free","usage":{"cost":0},"extra":NaN}',
    b'{"model":"test/model:free","usage":{"cost":0},"extra":Infinity}',
    b'{"model":"test/model:free","usage":{"cost":0,"co\\u0073t":0}}',
])
def test_ambiguous_receipt_is_rejected(raw):
    with pytest.raises(ValueError, match="unverified public free receipt"):
        verify_public_free_receipt(raw, "test/model:free")


@pytest.mark.parametrize("cost", [b"0", b"0.0", b"0e-8"])
def test_unambiguous_numeric_zero_is_accepted(cost):
    verify_public_free_receipt(
        b'{"model":"test/model:free","usage":{"cost":' + cost + b'}}',
        "test/model:free",
    )


@pytest.mark.parametrize("raw", [
    b'{"data":{"is_free_tier":false,"is_free_tier":true,"is_management_key":false}}',
    b'{"data":{"is_free_tier":true,"is_management_key":false,"limit":5,"limit":0,"limit_remaining":0}}',
    b'{"data":{"is_free_tier":true,"is_management_key":false,"limit":0,"limit_remaining":0,"extra":NaN}}',
])
def test_ambiguous_metadata_is_rejected(raw):
    def provider(request):
        assert request.method == "GET"
        return httpx.Response(200, content=raw)

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(provider)) as client:
            return await provider_key_status(client, "synthetic", require_zero_limit=True)

    assert anyio.run(run) == "INVALID_METADATA"
