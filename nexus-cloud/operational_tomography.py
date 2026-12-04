"""Fixed-size, process-local operational observations; never content telemetry."""
from threading import Lock
from time import monotonic

ROUTES = ("private_buffered", "private_stream", "public_buffered")
OUTCOMES = ("complete", "truncated", "provider_capacity", "provider_rejected",
            "invalid_response", "timeout", "transport_error", "interrupted")
REJECTIONS = ("capacity", "budget", "cooldown")
DURATION_BOUNDS = (1, 5, 15, 45)
DURATION_BUCKETS = ("under_1s", "1_to_5s", "5_to_15s", "15_to_45s", "45s_or_more")


class OperationalTomography:
    """Aggregate observed model gateway activity, not provider usage or quality.

    Fixed labels, constant memory, no prompts, identifiers, per-request logs,
    provider names, exact timestamps, network calls or persistent state.
    """
    def __init__(self):
        self._lock = Lock()
        self._rows = {
            route: {
                "provider_phase_started": 0, "provider_phase_active": 0,
                "peak_provider_phase_active": 0,
                "outcomes": dict.fromkeys(OUTCOMES, 0),
                "local_rejections": dict.fromkeys(REJECTIONS, 0),
                "provider_phase_duration_buckets": dict.fromkeys(DURATION_BUCKETS, 0),
            } for route in ROUTES
        }

    def reject(self, route, reason):
        with self._lock:
            self._rows[route]["local_rejections"][reason] += 1

    def begin(self, route):
        started = monotonic()
        with self._lock:
            row = self._rows[route]
            row["provider_phase_started"] += 1
            row["provider_phase_active"] += 1
            row["peak_provider_phase_active"] = max(
                row["peak_provider_phase_active"], row["provider_phase_active"])
        return started

    def finish(self, route, started, outcome):
        duration = max(0, monotonic() - started)
        bucket = DURATION_BUCKETS[sum(duration >= bound for bound in DURATION_BOUNDS)]
        with self._lock:
            row = self._rows[route]
            row["provider_phase_active"] -= 1
            row["outcomes"][outcome] += 1
            row["provider_phase_duration_buckets"][bucket] += 1

    def snapshot(self):
        with self._lock:
            rows = {route: {
                key: value.copy() if isinstance(value, dict) else value
                for key, value in row.items()
            } for route, row in self._rows.items()}
        return {
            "schema_version": 1,
            "scope": "one_process_since_start",
            "basis": "observed_gateway_provider_phase_and_local_admission_events",
            "routes": rows,
            "provider_receipt_or_usage_verified": False,
            "client_delivery_verified": False,
            "semantic_quality_verified": False,
            "cost_verified": False,
            "production_health_attested": False,
            "authority": "none",
        }
