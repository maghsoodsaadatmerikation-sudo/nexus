"""Public rate limit protection when adaptive two-signal cooldown is off."""
import os
import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

import main
import studio_model as model
from adaptive_homeostasis import AdaptiveHomeostasis


class PublicRatePause(unittest.TestCase):
    def test_limit_with_no_usable_delay_preserves_next_attempt(self):
        for headers in ([], [("Retry-After", "0")], [("Retry-After", "bad")],
                        [("Retry-After", "3601")], [("Retry-After", "2")] * 2):
            with self.subTest(headers=headers):
                self.check_pause(headers, 15)

    def test_explicit_delay_takes_precedence_at_both_bounds(self):
        for delay in (1, 3, 3600):
            with self.subTest(delay=delay):
                self.check_pause([("Retry-After", str(delay))], delay)

    def check_pause(self, headers, delay):
        env = {
            "NEXUS_PUBLIC_FREE_CHAT": "1",
            "NEXUS_STUDIO_ORIGIN": model.PUBLIC_STUDIO_ORIGIN,
            "NEXUS_PUBLIC_FREE_MODEL_ID": "fixture/limit:free",
            "NEXUS_PUBLIC_FREE_MODEL_API_KEY": "fictional-test-key",
        }
        now = [100.0]
        calls = []

        def provider(request):
            calls.append(request)
            return httpx.Response(429, headers=headers)

        with patch.dict(os.environ, env, clear=True), TestClient(main.app) as client:
            state = client.app.state
            state.adaptive_homeostasis = AdaptiveHomeostasis(clock=lambda: now[0])
            upstream = httpx.AsyncClient(transport=httpx.MockTransport(provider))
            with patch.object(state, "client", upstream):
                try:
                    def status():
                        return client.get("/studio-api/public/status").json()

                    before = status()
                    body = {"consent": True, "configuration_id": before["configuration_id"],
                            "messages": [{"role": "user", "content": "Fixture"}],
                            "max_output_tokens": 128}

                    def send():
                        return client.post("/studio-api/public/respond", json=body,
                                           headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})

                    first = send()
                    self.assertEqual(first.status_code, 503)
                    now[0] += delay - 1
                    blocked = send()
                    self.assertEqual(len(calls), 1)
                    self.assertEqual(first.headers["retry-after"], str(delay))
                    self.assertEqual(blocked.headers["retry-after"], "1")
                    self.assertEqual(status()["remaining_process_attempts"],
                                     before["remaining_process_attempts"] - 1)
                    self.assertEqual(state.adaptive_homeostasis.retry_after("primary"), 0)
                    now[0] += 1
                    self.assertEqual(status()["provider_cooldown_seconds"], 0)
                    self.assertEqual(len(calls), 1)
                    self.assertEqual(send().status_code, 503)
                    self.assertEqual(len(calls), 2)
                finally:
                    client.portal.call(upstream.aclose)
