"""Optional, bounded local cooldown driven by actual upstream capacity signals."""
from math import ceil
import os
from threading import Lock
from time import monotonic

ENV = "NEXUS_MODEL_ADAPTIVE_COOLDOWN"
SLOTS = ("primary", "secondary", "tertiary", "public")
SIGNAL_WINDOW_SECONDS = 60
COOLDOWN_SECONDS = 30


class AdaptiveHomeostasis:
    """Two capacity signals in a minute pause new admissions for one slot.

    This is not a provider health test, automatic retry, routing mechanism,
    billing control or scheduler. A new reviewed request is needed after expiry.
    """
    def __init__(self, *, enabled=False, clock=monotonic):
        self.enabled = enabled is True
        self._clock = clock
        self._lock = Lock()
        self._slots = {
            slot: {"first_signal": None, "paused_until": 0.0, "pauses": 0}
            for slot in SLOTS
        }

    @classmethod
    def from_env(cls):
        return cls(enabled=os.getenv(ENV) == "1")

    def retry_after(self, slot):
        if not self.enabled:
            return 0
        with self._lock:
            now = self._clock()
            return max(0, ceil(self._slots[slot]["paused_until"] - now))

    def observe_capacity(self, slot):
        if not self.enabled:
            return
        with self._lock:
            now = self._clock()
            state = self._slots[slot]
            if now < state["paused_until"]:
                return  # Do not extend an existing pause on late in-flight failures.
            first = state["first_signal"]
            if first is None or now - first > SIGNAL_WINDOW_SECONDS:
                state["first_signal"] = now
                return
            state["first_signal"] = None
            state["paused_until"] = now + COOLDOWN_SECONDS
            state["pauses"] += 1

    def snapshot(self):
        with self._lock:
            now = self._clock()
            slots = {
                slot: {
                    "retry_after_seconds": max(0, ceil(state["paused_until"] - now)),
                    "cooldown_activations": state["pauses"],
                }
                for slot, state in self._slots.items()
            }
        return {
            "enabled": self.enabled,
            "scope": "one_process_since_start",
            "signal_window_seconds": SIGNAL_WINDOW_SECONDS,
            "capacity_signals_required": 2,
            "cooldown_seconds": COOLDOWN_SECONDS,
            "slots": slots,
            "provider_health_verified": False,
            "automatic_retry": False,
            "automatic_fallback": False,
            "spending_authorized": False,
            "authority": "none",
        }
