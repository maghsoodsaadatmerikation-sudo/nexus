"""Private checks for the isolated Studio free-chat key and model."""
from __future__ import annotations

import argparse
from decimal import Decimal
import json
import os

import anyio
import httpx

from studio_model import (
    MAX_OUTPUT,
    MODEL_TIMEOUT,
    PUBLIC_FREE_MAX_TOKENS,
    ModelSettings,
    accepted_buffered_answer,
    dedicated_free_model_settings,
    provider_headers,
    provider_payload,
    public_free_settings,
)

OPENROUTER_CURRENT_KEY = "https://openrouter.ai/api/v1/key"
MAX_METADATA_BYTES = 16_384
SAMPLE_PROMPT = "به فارسی و در یک جمله بگو برنامه‌ریزی روزانه چه فایده‌ای دارد."


def is_reported_zero(value: object) -> bool:
    return type(value) in {int, Decimal} and value == 0


async def bounded_provider_json(
    client: httpx.AsyncClient, method: str, url: str, headers: dict[str, str],
    *, timeout: int, max_bytes: int, payload: dict | None = None,
) -> tuple[int, bytes]:
    raw = bytearray()
    with anyio.fail_after(timeout):
        async with client.stream(
            method, url, headers=headers, json=payload, follow_redirects=False,
        ) as response:
            if response.status_code != 200:
                return response.status_code, b""
            if response.headers.get("content-encoding", "identity").lower() != "identity":
                raise ValueError("unexpected encoding")
            async for chunk in response.aiter_bytes(chunk_size=4096):
                if len(raw) + len(chunk) > max_bytes:
                    raise ValueError("response exceeded limit")
                raw.extend(chunk)
    return 200, bytes(raw)


async def provider_key_status(
    client: httpx.AsyncClient, key: str, *, require_zero_limit: bool = False,
) -> str:
    """Return a fixed diagnostic without exposing the key or provider metadata."""
    try:
        code, raw = await bounded_provider_json(
            client, "GET", OPENROUTER_CURRENT_KEY,
            {"Authorization": f"Bearer {key}", "Accept-Encoding": "identity"},
            timeout=10, max_bytes=MAX_METADATA_BYTES,
        )
        if code in {401, 403}:
            return "KEY_REJECTED"
        if code != 200:
            return "METADATA_UNAVAILABLE"
        data = json.loads(raw, parse_float=Decimal)["data"]
        if not isinstance(data, dict):
            return "INVALID_METADATA"
        free_tier, management = data.get("is_free_tier"), data.get("is_management_key")
        if type(free_tier) is not bool or type(management) is not bool:
            return "INVALID_METADATA"
        if management or not free_tier or data.get("is_provisioning_key") is True:
            return "KEY_NOT_FREE_TIER"
        if require_zero_limit and not all(
            is_reported_zero(data.get(field)) for field in ("limit", "limit_remaining")
        ):
            return "ZERO_LIMIT_NOT_REPORTED"
        return "FREE_TIER_KEY_REPORTED"
    except (httpx.RequestError, TimeoutError):
        return "METADATA_UNAVAILABLE"
    except (KeyError, TypeError, ValueError, RecursionError, ArithmeticError):
        return "INVALID_METADATA"


async def probe_completion(client: httpx.AsyncClient, config: ModelSettings) -> tuple[str, bool]:
    """Report a fixed result and whether the selected model reported zero cost."""
    payload = provider_payload(config.model_id, [
        {"role": "system", "content": config.policy},
        {"role": "user", "content": SAMPLE_PROMPT},
    ], stream=False, max_output_tokens=PUBLIC_FREE_MAX_TOKENS, adapter_name=config.adapter)
    headers = {"Accept-Encoding": "identity",
               **provider_headers(config.adapter, config.provider_api_key)}
    try:
        code, raw = await bounded_provider_json(
            client, "POST", config.endpoint, headers, timeout=MODEL_TIMEOUT,
            max_bytes=MAX_OUTPUT, payload=payload,
        )
        if code == 429:
            return "SAMPLE_PROVIDER_RATE_LIMITED", False
        if code in {503, 529}:
            return "SAMPLE_PROVIDER_UNAVAILABLE", False
        if code != 200:
            return "SAMPLE_REJECTED", False
        reply = json.loads(raw, parse_float=Decimal)
        if not isinstance(reply, dict) or reply.get("model") != config.model_id:
            return "SAMPLE_MODEL_MISMATCH", False
        usage = reply.get("usage")
        if not isinstance(usage, dict) or not is_reported_zero(usage.get("cost")):
            return "SAMPLE_ZERO_COST_UNVERIFIED", False
    except (httpx.RequestError, TimeoutError):
        return "SAMPLE_TRANSPORT_UNAVAILABLE", False
    except (TypeError, ValueError, RecursionError, ArithmeticError):
        return "SAMPLE_INVALID_RESPONSE", False

    try:
        accepted_buffered_answer(raw)
    except ValueError:
        choices = reply.get("choices")
        if isinstance(choices, list) and len(choices) == 1 and isinstance(choices[0], dict):
            choice = choices[0]
            message = choice.get("message")
            if choice.get("finish_reason") == "length" and isinstance(message, dict):
                content = message.get("content")
                if content is None or (isinstance(content, str) and not content.strip()):
                    return "SAMPLE_TEXT_BUDGET_EXHAUSTED", True
        return "SAMPLE_INVALID_RESPONSE", True
    return "SAMPLE_ZERO_COST_REPORTED", True


async def main(probe_no_byok: bool = False) -> int:
    config = (dedicated_free_model_settings(os.environ.copy())
              if probe_no_byok else public_free_settings())
    status = "DEDICATED_MODEL_UNCONFIGURED" if probe_no_byok else "PUBLIC_ROUTE_UNCONFIGURED"
    attempted = False
    zero_cost_reported = False
    if config is not None:
        async with httpx.AsyncClient(trust_env=False) as client:
            status = await provider_key_status(
                client, config.provider_api_key, require_zero_limit=probe_no_byok,
            )
            if probe_no_byok and status == "FREE_TIER_KEY_REPORTED":
                attempted = True
                status, zero_cost_reported = await probe_completion(client, config)
    print(json.dumps({
        "status": status,
        "inference_attempted": attempted,
        "sample_zero_cost_reported": zero_cost_reported,
        "remaining_free_requests_verified": False,
        "billing_and_provider_controls_verified": False,
    }))
    expected = "SAMPLE_ZERO_COST_REPORTED" if probe_no_byok else "FREE_TIER_KEY_REPORTED"
    return 0 if status == expected else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--probe-no-byok", action="store_true",
                        help="Confirm no linked provider keys and attempt one fixed sample")
    raise SystemExit(anyio.run(main, parser.parse_args().probe_no_byok))
