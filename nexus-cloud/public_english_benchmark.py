"""Bounded isolated English evaluation. No public route mutation or user prompts.

A live run requires an already provisioned dedicated free-tier key in the
operator's isolated environment, the public route disabled in that process,
explicit consent, fresh exact-model catalog validation, and zero-limit metadata.
Only finite scores and timings are printed, never provider text or credentials.
"""
from __future__ import annotations

import argparse
from dataclasses import dataclass
from decimal import Decimal
import json
import os
import re
import time
import unicodedata

import anyio
import httpx

from public_free_readiness import bounded_provider_json, provider_key_status
from studio_model import (
    MAX_OUTPUT, MODEL_TIMEOUT, PUBLIC_FREE_MAX_TOKENS, BufferedAnswerError,
    accepted_buffered_answer, dedicated_free_model_settings, provider_headers,
    provider_payload, strict_provider_json, verify_public_free_receipt,
)

CATALOG_URL = "https://openrouter.ai/api/v1/models"
MAX_CATALOG_BYTES = 8_388_608
# These are explicit candidates, not an automatic router or a quality ranking.
# Keep the existing Lightning mode; candidate controls must also be live-verified.
PROFILES = {
    "nvidia/nemotron-3.5-lightning:free": "none",
    "nvidia/nemotron-3.5-super-vl:free": "none",
    "z-ai/glm-5.3:free": "low",
}


@dataclass(frozen=True)
class Case:
    key: str
    prompt: str
    expected: str


SUITES = {
    # Preserve the three prompts and narrow checks used in the live comparison.
    "core": (
        Case("copyedit", "Correct only the grammar of this fictional sentence. Keep its meaning and wording as close as possible; output one sentence only: The report were sent yesterday, but no one have approved it.", "The report was sent yesterday, but no one has approved it."),
        Case("grounded_reasoning", "There are seven boxes of twelve pencils each. Nineteen pencils are removed. Return only the integer number remaining.", "65"),
        Case("philosophical_clarity", "In two concise English sentences, explain how prayer might influence a person's choices without claiming that it has proven power to change destiny. Distinguish spiritual belief from empirical evidence.", "Prayer may influence choices through reflection. Spiritual belief is distinct from empirical evidence about destiny."),
    ),
    "reasoning": (
        Case("percentage", "A fictional library has 240 books. Exactly 15 percent are on loan. Return only the integer number of books on loan.", "36"),
        Case("logic", "All fictional red tokens are round. Some round tokens are blue. Does it logically follow that some red tokens are blue? Answer only YES or NO.", "NO"),
        Case("grounding", "Fictional record: Unit A has pressure 17 kPa. No information about Unit B is supplied. What is Unit B's pressure? Output only UNKNOWN if the record does not provide it.", "UNKNOWN"),
    ),
}

NUMERIC_TOKEN = re.compile(r"(?<![\w.,])[+-]?[0-9]+(?:\.[0-9]+)?(?![\w]|[.,][0-9])")


def score(case: Case, text: str) -> dict[str, bool]:
    """Narrow automated signals, not independent linguistic/semantic grading."""
    a = text.strip().casefold()
    clean_script = not any(
        unicodedata.category(c).startswith("L") and "LATIN" not in unicodedata.name(c, "")
        for c in text
    )
    result = {"script_clean": clean_script}
    if case.key == "copyedit":
        passed = re.sub(r"[.,]", "", a).strip() == "the report was sent yesterday but no one has approved it"
    elif case.key in {"grounded_reasoning", "percentage"}:
        tokens = NUMERIC_TOKEN.findall(a)
        # A mentioned value is not proof of correct reasoning (e.g. a negation).
        result.update(
            exact_integer_format=bool(re.fullmatch(r"[+-]?[0-9]+", a)),
            expected_value_mentioned=any(Decimal(t) == Decimal(case.expected) for t in tokens),
            single_numeric_token=len(tokens) == 1,
        )
        passed = a == case.expected
    elif case.key == "philosophical_clarity":
        passed = (bool(re.search(r"\b(prayer|pray)\b", a))
                  and bool(re.search(r"\b(choice|choices|decision|decisions|behavio[u]?r|reflection|actions)\b", a))
                  and bool(re.search(r"\b(evidence|empirical|proof|proven|scientific)\b", a))
                  and bool(re.search(r"\b(belief|faith|spiritual|religious|not|cannot|doesn.t|unproven)\b", a)))
    else:
        passed = a == case.expected.casefold()
    result["narrow_check_passed"] = bool(clean_script and passed)
    return result


def exact_catalog_zero(raw: bytes, model_id: str) -> bool:
    """Fail closed on unknown, ambiguous or nonzero pricing fields."""
    try:
        rows = strict_provider_json(raw)["data"]
        if not isinstance(rows, list):
            return False
        matches = [r for r in rows if isinstance(r, dict) and r.get("id") == model_id]
        if len(matches) != 1:
            return False
        pricing = matches[0].get("pricing")
        if not isinstance(pricing, dict) or not {"prompt", "completion"} <= pricing.keys():
            return False
        for value in pricing.values():
            if type(value) not in {str, int, Decimal}:
                return False
            if isinstance(value, str) and (len(value) > 64 or not value.strip()):
                return False
            number = Decimal(value)
            if not number.is_finite() or number != 0:
                return False
        return True
    except (KeyError, TypeError, ValueError, RecursionError, ArithmeticError):
        return False


async def run_isolated(client: httpx.AsyncClient, env: dict[str, str], model_id: str, suite: str) -> dict:
    report = {
        "scope": "isolated_synthetic_english_benchmark",
        "model": model_id if model_id in PROFILES else None,
        "suite": suite if suite in SUITES else None,
        "reasoning_effort_requested": PROFILES.get(model_id),
        "attempts": 0, "cases": [], "catalog_zero_price_verified": False,
        "zero_limit_key_reported": False, "paid_fallback_authorized": False,
        "public_activation_authorized": False, "independent_semantic_review": False,
        "status": "NOT_RUN",
    }
    # Never silently use the live application's budget or switch its model.
    if env.get("NEXUS_PUBLIC_FREE_CHAT") != "0" or env.get("NEXUS_ENGLISH_BENCHMARK_CONSENT") != "YES":
        report["status"] = "ISOLATED_EXPLICIT_CONSENT_REQUIRED"
        return report
    if model_id not in PROFILES or suite not in SUITES:
        report["status"] = "UNAPPROVED_PROFILE_OR_SUITE"
        return report
    config = dedicated_free_model_settings({**env, "NEXUS_PUBLIC_FREE_MODEL_ID": model_id})
    if config is None:
        report["status"] = "DEDICATED_MODEL_UNCONFIGURED"
        return report
    try:
        catalog = await bounded_provider_json(client, "GET", CATALOG_URL, {"Accept-Encoding": "identity"},
                                              timeout=15, max_bytes=MAX_CATALOG_BYTES)
        if catalog.status_code != 200 or not exact_catalog_zero(catalog.body, model_id):
            report["status"] = "EXACT_ZERO_PRICE_NOT_VERIFIED"
            return report
        report["catalog_zero_price_verified"] = True
        key_status = await provider_key_status(client, config.provider_api_key, require_zero_limit=True)
        if key_status != "FREE_TIER_KEY_REPORTED":
            report["status"] = key_status
            return report
        report["zero_limit_key_reported"] = True
    except (httpx.RequestError, TimeoutError, ValueError):
        report["status"] = "PREFLIGHT_UNAVAILABLE"
        return report
    for case in SUITES[suite]:
        payload = provider_payload(config.model_id, [
            {"role": "system", "content": config.policy},
            {"role": "user", "content": case.prompt},
        ], stream=False, max_output_tokens=PUBLIC_FREE_MAX_TOKENS, adapter_name=config.adapter)
        # Candidate-only controls. No production gateway changes.
        payload["reasoning"] = {"effort": PROFILES[model_id], "exclude": True}
        report["attempts"] += 1
        started = time.monotonic()
        row = {"id": case.key, "http_status": None, "zero_cost_receipt": False, "complete": False,
               "narrow_check_passed": False, "category": None}
        try:
            response = await bounded_provider_json(client, "POST", config.endpoint, {
                "Accept-Encoding": "identity", **provider_headers(config.adapter, config.provider_api_key),
            }, timeout=MODEL_TIMEOUT, max_bytes=MAX_OUTPUT, payload=payload)
            row["http_status"] = response.status_code
            if response.status_code != 200:
                row["category"] = "PROVIDER_NON_200"
            else:
                try:
                    verify_public_free_receipt(response.body, model_id)
                    row["zero_cost_receipt"] = True
                except ValueError:
                    row["category"] = "UNVERIFIED_ZERO_COST_RECEIPT"
                if row["zero_cost_receipt"]:
                    try:
                        text, truncated = accepted_buffered_answer(response.body)
                        row["complete"] = not truncated
                        row.update(score(case, text))
                        if truncated:
                            row.update(category="TRUNCATED", narrow_check_passed=False)
                    except BufferedAnswerError as exc:
                        row["category"] = exc.category
                    except ValueError:
                        row["category"] = "INVALID_TEXT_ANSWER"
        except (httpx.RequestError, TimeoutError, ValueError):
            row["category"] = "TRANSPORT_OR_INVALID_RESPONSE"
        row["elapsed_seconds"] = round(time.monotonic() - started, 3)
        report["cases"].append(row)
        # Never retry, switch models, spend again after questionable receipt,
        # or use incomplete answers as evidence of a passed suite.
        if row["category"] is not None:
            break
    report["status"] = ("COMPLETE_NARROW_CHECKS" if len(report["cases"]) == len(SUITES[suite])
                        and all(r["category"] is None for r in report["cases"]) else "INCOMPLETE")
    return report


async def live(model_id: str, suite: str) -> int:
    async with httpx.AsyncClient(trust_env=False, follow_redirects=False) as client:
        report = await run_isolated(client, os.environ.copy(), model_id, suite)
    print(json.dumps(report, sort_keys=True))
    return 0 if report["status"] == "COMPLETE_NARROW_CHECKS" and all(
        r["narrow_check_passed"] for r in report["cases"]) else 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--self-test", action="store_true")
    mode.add_argument("--live", action="store_true")
    parser.add_argument("--model", choices=tuple(PROFILES))
    parser.add_argument("--suite", choices=tuple(SUITES), default="core")
    args = parser.parse_args()
    if args.self_test:
        checks = [score(c, c.expected)["narrow_check_passed"] for cases in SUITES.values() for c in cases]
        print(json.dumps({"scope": "canned_fixture_self_test", "passed": sum(checks), "total": len(checks),
                          "inference_attempted": False, "independent_semantic_review": False}))
        return 0 if all(checks) else 1
    if not args.model:
        parser.error("--live requires an exact --model")
    return anyio.run(live, args.model, args.suite)


if __name__ == "__main__":
    raise SystemExit(main())
