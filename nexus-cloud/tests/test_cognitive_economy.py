"""Offline resource-envelope tests; no external model or billing claims."""
from concurrent.futures import ThreadPoolExecutor

import pytest

from cognitive_economy import (
    CognitiveEconomyBudget, MAX_OUTPUT_LIMIT, message_bytes, parse_limit,
)
from studio_model import ModelRequestBudget


@pytest.mark.parametrize("raw,expected", [(None, None), ("0", 0), ("512", 512)])
def test_limit(raw, expected):
    assert parse_limit(raw, MAX_OUTPUT_LIMIT) == expected


@pytest.mark.parametrize("raw", ["", "-1", "1.5", " 1", "１２", "99999999999",
                                 str(MAX_OUTPUT_LIMIT + 1)])
def test_invalid_limit(raw):
    with pytest.raises(ValueError):
        parse_limit(raw, MAX_OUTPUT_LIMIT)


def test_canonical_message_bytes_are_not_tokens():
    assert message_bytes([{"role": "user", "content": "سلام"}]) > message_bytes(
        [{"role": "user", "content": "abcd"}])


def test_rejection_does_not_consume_attempt_or_resource():
    attempts = ModelRequestBudget("2")
    economy = CognitiveEconomyBudget(output_raw="1024", input_raw="200")
    assert economy.reserve(attempts, input_bytes=100, output_tokens=512)
    assert not economy.reserve(attempts, input_bytes=101, output_tokens=512)
    assert not economy.reserve(attempts, input_bytes=100, output_tokens=513)
    assert attempts.snapshot()["attempted"] == 1
    assert economy.snapshot()["output_token_ceiling"]["reserved"] == 512
    assert economy.reserve(attempts, input_bytes=100, output_tokens=512)
    assert not economy.reserve(attempts, input_bytes=1, output_tokens=1)
    assert attempts.snapshot()["attempted"] == 2


def test_attempt_exhaustion_does_not_charge_resource():
    attempts = ModelRequestBudget("0")
    economy = CognitiveEconomyBudget(output_raw="1000")
    assert not economy.reserve(attempts, input_bytes=100, output_tokens=100)
    assert economy.snapshot()["output_token_ceiling"]["reserved"] == 0


def test_invalid_configuration_fails_closed():
    attempts = ModelRequestBudget("2")
    economy = CognitiveEconomyBudget(output_raw="bad")
    assert not economy.reserve(attempts, input_bytes=100, output_tokens=100)
    assert economy.snapshot()["configuration_valid"] is False
    assert attempts.snapshot()["attempted"] == 0


def test_disabled_envelope_keeps_old_attempt_behavior():
    attempts = ModelRequestBudget("1")
    economy = CognitiveEconomyBudget()
    assert economy.reserve(attempts, input_bytes=100, output_tokens=100)
    assert not economy.reserve(attempts, input_bytes=100, output_tokens=100)
    assert economy.snapshot()["enabled"] is False


def test_concurrent_admission_does_not_overdraw():
    attempts = ModelRequestBudget("20")
    economy = CognitiveEconomyBudget(output_raw="1000", input_raw="1000")
    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(lambda _: economy.reserve(
            attempts, input_bytes=100, output_tokens=100), range(30)))
    assert sum(results) == 10
    assert attempts.snapshot()["attempted"] == 10
    result = economy.snapshot()
    assert result["output_token_ceiling"]["remaining"] == 0
    assert result["canonical_message_bytes"]["remaining"] == 0
    assert result["currency_cap"] is False
    assert result["actual_usage_verified"] is False
