"""Read-only eligibility check for the isolated Studio free-chat key."""
from __future__ import annotations

import json

import anyio
import httpx

from studio_model import public_free_settings

OPENROUTER_CURRENT_KEY = "https://openrouter.ai/api/v1/key"
MAX_METADATA_BYTES = 16_384


async def provider_key_status(client: httpx.AsyncClient, key: str) -> str:
    """Return a fixed diagnostic without exposing the key or provider metadata."""
    raw = bytearray()
    try:
        with anyio.fail_after(10):
            async with client.stream(
                "GET", OPENROUTER_CURRENT_KEY,
                headers={"Authorization": f"Bearer {key}", "Accept-Encoding": "identity"},
                follow_redirects=False,
            ) as response:
                if response.status_code in {401, 403}:
                    return "KEY_REJECTED"
                if response.status_code != 200:
                    return "METADATA_UNAVAILABLE"
                if response.headers.get("content-encoding", "identity").lower() != "identity":
                    return "INVALID_METADATA"
                async for chunk in response.aiter_bytes(chunk_size=4096):
                    if len(raw) + len(chunk) > MAX_METADATA_BYTES:
                        return "INVALID_METADATA"
                    raw.extend(chunk)
        data = json.loads(raw)["data"]
        if not isinstance(data, dict):
            return "INVALID_METADATA"
        free_tier, management = data.get("is_free_tier"), data.get("is_management_key")
        if type(free_tier) is not bool or type(management) is not bool:
            return "INVALID_METADATA"
        if management or not free_tier:
            return "KEY_NOT_FREE_TIER"
        return "FREE_TIER_KEY_REPORTED"
    except (httpx.RequestError, TimeoutError):
        return "METADATA_UNAVAILABLE"
    except (KeyError, TypeError, ValueError):
        return "INVALID_METADATA"


async def main() -> int:
    config = public_free_settings()
    if config is None:
        status = "PUBLIC_ROUTE_UNCONFIGURED"
    else:
        async with httpx.AsyncClient(trust_env=False) as client:
            status = await provider_key_status(client, config.provider_api_key)
    print(json.dumps({
        "status": status,
        "inference_attempted": False,
        "remaining_free_requests_verified": False,
        "billing_and_provider_controls_verified": False,
    }))
    return 0 if status == "FREE_TIER_KEY_REPORTED" else 1


if __name__ == "__main__":
    raise SystemExit(anyio.run(main))
