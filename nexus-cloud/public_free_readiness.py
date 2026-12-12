"""Private checks for the isolated Studio free-chat key and model."""
from __future__ import annotations

import argparse
from decimal import Decimal
import json
import os
import re
from typing import NamedTuple

import anyio
import httpx

from studio_model import (
    MAX_OUTPUT,
    MODEL_TIMEOUT,
    PUBLIC_FREE_MAX_TOKENS,
    ModelSettings,
    accepted_buffered_answer,
    dedicated_free_model_settings,
    dedicated_free_config_issue,
    provider_headers,
    provider_payload,
    public_free_settings,
    strict_provider_json,
)

OPENROUTER_CURRENT_KEY = "https://openrouter.ai/api/v1/key"
MAX_METADATA_BYTES = 16_384
SAMPLE_PROMPT = "به فارسی و در یک جمله بگو برنامه‌ریزی روزانه چه فایده‌ای دارد."
ENGLISH_SAMPLE_PROMPT = "In one English sentence, explain a benefit of daily planning."


def matches_persian_sample(content: str) -> bool:
    """Check script and planning-benefit cues for this fixed prompt only."""
    normalized = content.translate(str.maketrans("يىك\u200c", "ییک "))
    letters = [char for char in normalized if char.isalpha()]
    if not letters:
        return False
    arabic_script_count = sum("\u0600" <= char <= "\u06ff" for char in letters)
    words = set(re.findall(r"[^\W\d_]+", normalized))
    persian_cue = bool(set("پچژگ") & set(normalized) or words & {"را", "می", "شود", "کند"})
    benefit_cue = bool(words & {"زمان", "وقت", "اولویت", "تمرکز", "نظم", "استرس", "کارها", "بهره"})
    # This single planning prompt needs no foreign names, URLs or code.
    # Do not impose this restriction on multilingual user conversations.
    return (len(words) >= 5 and arabic_script_count == len(letters)
            and persian_cue and benefit_cue)


def matches_english_sample(content: str) -> bool:
    """Narrow script and topic cue check, not general language or quality evaluation."""
    letters = [char for char in content if char.isalpha()]
    if not letters:
        return False
    ascii_letters = sum(char.isascii() for char in letters)
    words = re.findall(r"[a-z]+", content.lower())
    cues = {"time", "tasks", "prioritize", "prioritise", "priorities", "focus",
            "organize", "organise", "organization", "organisation", "stress",
            "productivity", "schedule", "efficiently", "efficiency"}
    return len(words) >= 5 and 10 * ascii_letters >= 9 * len(letters) and bool(cues.intersection(words))


class ProviderResponse(NamedTuple):
    status_code: int
    body: bytes
    retry_after_seconds: int | None = None


class ProbeResult(NamedTuple):
    status: str
    zero_cost_reported: bool = False
    http_status: int | None = None
    retry_after_seconds: int | None = None


def is_reported_zero(value: object) -> bool:
    return type(value) in {int, Decimal} and value == 0


async def bounded_provider_json(
    client: httpx.AsyncClient, method: str, url: str, headers: dict[str, str],
    *, timeout: int, max_bytes: int, payload: dict | None = None,
) -> ProviderResponse:
    raw = bytearray()
    with anyio.fail_after(timeout):
        async with client.stream(
            method, url, headers=headers, json=payload, follow_redirects=False,
        ) as response:
            if response.status_code != 200:
                delays = response.headers.get_list("retry-after")
                delay = None
                if len(delays) == 1 and re.fullmatch(r"[0-9]{1,4}", delays[0]):
                    seconds = int(delays[0])
                    if seconds <= 3600:
                        delay = seconds
                return ProviderResponse(response.status_code, b"", delay)
            if response.headers.get("content-encoding", "identity").lower() != "identity":
                raise ValueError("unexpected encoding")
            async for chunk in response.aiter_bytes(chunk_size=4096):
                if len(raw) + len(chunk) > max_bytes:
                    raise ValueError("response exceeded limit")
                raw.extend(chunk)
    return ProviderResponse(200, bytes(raw))


async def provider_key_status(
    client: httpx.AsyncClient, key: str, *, require_zero_limit: bool = False,
) -> str:
    """Return a fixed diagnostic without exposing the key or provider metadata."""
    try:
        response = await bounded_provider_json(
            client, "GET", OPENROUTER_CURRENT_KEY,
            {"Authorization": f"Bearer {key}", "Accept-Encoding": "identity"},
            timeout=10, max_bytes=MAX_METADATA_BYTES,
        )
        if response.status_code in {401, 403}:
            return "KEY_REJECTED"
        if response.status_code != 200:
            return "METADATA_UNAVAILABLE"
        data = strict_provider_json(response.body)["data"]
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


async def startup_key_preflight(client: httpx.AsyncClient, env: dict[str, str]) -> str | None:
    """Opt-in, private startup metadata check; never sends model prompts."""
    if env.get("NEXUS_PUBLIC_FREE_STARTUP_PREFLIGHT") != "1":
        return None
    if env.get("NEXUS_PUBLIC_FREE_CHAT") != "0":
        return "PREFLIGHT_SKIPPED_PUBLIC_ROUTE_NOT_EXPLICITLY_DISABLED"
    issue = dedicated_free_config_issue(env)
    if issue is not None:
        return issue
    config = dedicated_free_model_settings(env)
    if config is None:
        return "DEDICATED_MODEL_UNCONFIGURED"
    return await provider_key_status(client, config.provider_api_key, require_zero_limit=True)


async def probe_completion(client: httpx.AsyncClient, config: ModelSettings, language: str = "fa") -> ProbeResult:
    """Report a fixed result and whether the selected model reported zero cost."""
    if language not in {"fa", "en"}:
        raise ValueError("unsupported fixed sample language")
    prompt = SAMPLE_PROMPT if language == "fa" else ENGLISH_SAMPLE_PROMPT
    payload = provider_payload(config.model_id, [
        {"role": "system", "content": config.policy},
        {"role": "user", "content": prompt},
    ], stream=False, max_output_tokens=PUBLIC_FREE_MAX_TOKENS, adapter_name=config.adapter)
    headers = {"Accept-Encoding": "identity",
               **provider_headers(config.adapter, config.provider_api_key)}
    try:
        response = await bounded_provider_json(
            client, "POST", config.endpoint, headers, timeout=MODEL_TIMEOUT,
            max_bytes=MAX_OUTPUT, payload=payload,
        )
        code = response.status_code
        if code != 200:
            status = {
                402: "SAMPLE_CREDIT_OR_LIMIT_REJECTED",
                404: "SAMPLE_MODEL_OR_ROUTE_NOT_FOUND",
                429: "SAMPLE_PROVIDER_RATE_LIMITED",
                503: "SAMPLE_PROVIDER_UNAVAILABLE",
                529: "SAMPLE_PROVIDER_UNAVAILABLE",
            }.get(code, "SAMPLE_REJECTED")
            return ProbeResult(status, http_status=code,
                               retry_after_seconds=response.retry_after_seconds)
    except (httpx.RequestError, TimeoutError):
        return ProbeResult("SAMPLE_TRANSPORT_UNAVAILABLE")
    except ValueError:
        return ProbeResult("SAMPLE_INVALID_RESPONSE")

    try:
        reply = strict_provider_json(response.body)
        if not isinstance(reply, dict) or reply.get("model") != config.model_id:
            return ProbeResult("SAMPLE_MODEL_MISMATCH", http_status=200)
        usage = reply.get("usage")
        if not isinstance(usage, dict) or not is_reported_zero(usage.get("cost")):
            return ProbeResult("SAMPLE_ZERO_COST_UNVERIFIED", http_status=200)
    except (TypeError, ValueError, RecursionError, ArithmeticError):
        return ProbeResult("SAMPLE_INVALID_RESPONSE", http_status=200)

    try:
        content, truncated = accepted_buffered_answer(response.body)
    except ValueError:
        choices = reply.get("choices")
        if isinstance(choices, list) and len(choices) == 1 and isinstance(choices[0], dict):
            choice = choices[0]
            message = choice.get("message")
            if choice.get("finish_reason") == "length" and isinstance(message, dict):
                content = message.get("content")
                if content is None or (isinstance(content, str) and not content.strip()):
                    return ProbeResult("SAMPLE_TEXT_BUDGET_EXHAUSTED", True, 200)
        return ProbeResult("SAMPLE_INVALID_RESPONSE", True, 200)
    if truncated:
        return ProbeResult("SAMPLE_TEXT_TRUNCATED", True, 200)
    if language == "fa" and not matches_persian_sample(content):
        return ProbeResult("SAMPLE_PERSIAN_CHECK_UNMET", True, 200)
    if language == "en" and not matches_english_sample(content):
        return ProbeResult("SAMPLE_ENGLISH_CHECK_UNMET", True, 200)
    return ProbeResult("SAMPLE_ZERO_COST_REPORTED", True, 200)


async def dedicated_metadata_check() -> int:
    """Check a dedicated credential while public chat remains disabled.

    Unlike the private sample, this path never invokes inference, regardless
    of linked provider keys. A zero-limit report is not an account-wide cap.
    """
    env = os.environ.copy()
    status = dedicated_free_config_issue(env)
    contacted = False
    if status is None:
        config = dedicated_free_model_settings(env)
        if config is None:
            status = "DEDICATED_MODEL_UNCONFIGURED"
        else:
            contacted = True
            async with httpx.AsyncClient(trust_env=False) as client:
                status = await provider_key_status(
                    client, config.provider_api_key, require_zero_limit=True,
                )
    print(json.dumps({
        "status": status,
        "metadata_contact_attempted": contacted,
        "inference_attempted": False,
        "remaining_free_requests_verified": False,
        "billing_and_provider_controls_verified": False,
        "public_activation_authorized": False,
    }))
    return 0 if status == "FREE_TIER_KEY_REPORTED" else 1


async def main(probe_no_byok: bool = False, language: str = "fa") -> int:
    if language not in {"fa", "en"} or (not probe_no_byok and language != "fa"):
        raise ValueError("unsupported probe language")
    config = (dedicated_free_model_settings(os.environ.copy())
              if probe_no_byok else public_free_settings())
    status = "DEDICATED_MODEL_UNCONFIGURED" if probe_no_byok else "PUBLIC_ROUTE_UNCONFIGURED"
    attempted = False
    sample = None
    if config is not None:
        async with httpx.AsyncClient(trust_env=False) as client:
            status = await provider_key_status(
                client, config.provider_api_key, require_zero_limit=probe_no_byok,
            )
            if probe_no_byok and status == "FREE_TIER_KEY_REPORTED":
                attempted = True
                sample = await probe_completion(client, config, language)
                status = sample.status
    print(json.dumps({
        "status": status,
        "inference_attempted": attempted,
        "sample_language": language if probe_no_byok else None,
        "sample_zero_cost_reported": sample.zero_cost_reported if sample else False,
        "sample_http_status": sample.http_status if sample else None,
        "sample_retry_after_seconds": sample.retry_after_seconds if sample else None,
        "remaining_free_requests_verified": False,
        "billing_and_provider_controls_verified": False,
    }))
    expected = "SAMPLE_ZERO_COST_REPORTED" if probe_no_byok else "FREE_TIER_KEY_REPORTED"
    return 0 if status == expected else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--probe-no-byok", action="store_true",
                       help="Confirm no linked provider keys and attempt one fixed sample")
    modes.add_argument("--dedicated-metadata-only", action="store_true",
                       help="Check dedicated key metadata without model inference")
    parser.add_argument("--language", choices=("fa", "en"), default="fa",
                        help="Language of the single explicitly authorized sample")
    args = parser.parse_args()
    if args.language != "fa" and not args.probe_no_byok:
        parser.error("--language en requires --probe-no-byok")
    if args.dedicated_metadata_only:
        raise SystemExit(anyio.run(dedicated_metadata_check))
    raise SystemExit(anyio.run(main, args.probe_no_byok, args.language))
