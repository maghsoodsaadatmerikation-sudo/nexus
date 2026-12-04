"""Optional per-process resource envelope for authenticated text inference.

Counts reserved request ceilings, not actual tokens, dollars or provider usage.
No refunds after admission. Process restarts and other workers have independent
counters. Existing provider-side spend controls and durable attempt caps remain.
"""
from __future__ import annotations

import json
import os
from threading import Lock

OUTPUT_ENV = "NEXUS_MODEL_MAX_RESERVED_OUTPUT_TOKENS_PER_PROCESS"
INPUT_ENV = "NEXUS_MODEL_MAX_RESERVED_INPUT_BYTES_PER_PROCESS"
MAX_OUTPUT_LIMIT = 4096 * 8192
MAX_INPUT_LIMIT = 4096 * 262144


def parse_limit(raw: str | None, maximum: int) -> int | None:
    if raw is None:
        return None
    if (type(raw) is str and raw.isascii() and raw.isdecimal()
            and len(raw) <= 10 and int(raw) <= maximum):
        return int(raw)
    raise ValueError("Invalid resource envelope")


def message_bytes(messages: list[dict]) -> int:
    """Canonical UTF-8 bytes of message data, not provider tokenization."""
    return len(json.dumps(messages, ensure_ascii=True, separators=(",", ":"),
                          allow_nan=False).encode("ascii"))


class CognitiveEconomyBudget:
    """Serialize optional resource admission with the existing attempt budget."""

    def __init__(self, *, output_raw: str | None = None,
                 input_raw: str | None = None):
        self.enabled = output_raw is not None or input_raw is not None
        self.valid = True
        try:
            self.output_limit = parse_limit(output_raw, MAX_OUTPUT_LIMIT)
            self.input_limit = parse_limit(input_raw, MAX_INPUT_LIMIT)
        except ValueError:
            self.valid = False
            self.output_limit = self.input_limit = 0
        self.output_reserved = self.input_reserved = 0
        self._lock = Lock()

    @classmethod
    def from_env(cls):
        return cls(output_raw=os.getenv(OUTPUT_ENV), input_raw=os.getenv(INPUT_ENV))

    def reserve(self, attempt_budget, *, input_bytes: int, output_tokens: int) -> bool:
        if not self.enabled:
            return attempt_budget.reserve()
        if (type(input_bytes) is not int or input_bytes < 1
                or type(output_tokens) is not int or not 1 <= output_tokens <= 8192):
            return False
        with self._lock:
            if not self.valid:
                return False
            if (self.output_limit is not None and
                    self.output_reserved + output_tokens > self.output_limit):
                return False
            if (self.input_limit is not None and
                    self.input_reserved + input_bytes > self.input_limit):
                return False
            # Rejected resource requests do not consume an attempt. A failed
            # attempt reservation does not consume resource units. Admission
            # commits before dispatch; no cancellation or retry refunds.
            if not attempt_budget.reserve():
                return False
            self.output_reserved += output_tokens
            self.input_reserved += input_bytes
            return True

    def snapshot(self) -> dict:
        with self._lock:
            def dimension(limit, reserved):
                return {"limit": limit, "reserved": reserved,
                        "remaining": None if limit is None else max(0, limit - reserved)}
            return {
                "enabled": self.enabled,
                "configuration_valid": self.valid,
                "scope": "one_process_until_restart",
                "output_token_ceiling": dimension(self.output_limit, self.output_reserved),
                "canonical_message_bytes": dimension(self.input_limit, self.input_reserved),
                "actual_usage_verified": False,
                "currency_cap": False,
            }
