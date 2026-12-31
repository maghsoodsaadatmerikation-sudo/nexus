"""Reproduce a provider pause starting after validation on the public route."""
import os
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

import anyio
import httpx
from fastapi.testclient import TestClient

import main
import studio_model as model
from adaptive_homeostasis import AdaptiveHomeostasis


class PublicAdmissionRace(unittest.TestCase):
    def test_disconnect_and_late_pause_preserve_capacity(self):
        for queued in (False, True):
            for disconnect in (False, True):
                with self.subTest(queued=queued, disconnect=disconnect):
                    self.exercise(queued, disconnect)

    def exercise(self, queued, disconnect):
        env = {
            "NEXUS_PUBLIC_FREE_CHAT": "1",
            "NEXUS_STUDIO_ORIGIN": model.PUBLIC_STUDIO_ORIGIN,
            "NEXUS_PUBLIC_FREE_MODEL_ID": "fixture/queue:free",
            "NEXUS_PUBLIC_FREE_MODEL_API_KEY": "fictional-test-key",
        }
        calls = []

        def provider(request):
            calls.append(request)
            return httpx.Response(503)

        with patch.dict(os.environ, env, clear=True), TestClient(main.app) as client:
            state = client.app.state
            state.adaptive_homeostasis = AdaptiveHomeostasis(clock=lambda: 100.0)
            limiter = state.public_free_limiter
            before = state.public_free_budget.snapshot()
            config = client.get("/studio-api/public/status").json()["configuration_id"]
            body = {"consent": True, "configuration_id": config, "max_output_tokens": 128,
                    "messages": [{"role": "user", "content": "Fixture"}]}

            async def check_connection(request):
                if not disconnect:
                    state.adaptive_homeostasis.observe_public_retry_after(23)
                return disconnect

            async def wait_for_queue():
                with anyio.fail_after(2):
                    while not limiter.statistics().tasks_waiting:
                        await anyio.sleep(0.001)

            upstream = httpx.AsyncClient(transport=httpx.MockTransport(provider))
            try:
                with patch.object(state, "client", upstream), patch.object(
                    model.Request, "is_disconnected", check_connection
                ), ThreadPoolExecutor(max_workers=1) as pool:
                    owner = object()
                    if queued:
                        client.portal.call(limiter.acquire_on_behalf_of, owner)
                    try:
                        future = pool.submit(client.post, "/studio-api/public/respond", json=body,
                                             headers={"Origin": model.PUBLIC_STUDIO_ORIGIN})
                        if queued:
                            client.portal.call(wait_for_queue)
                    finally:
                        if queued:
                            client.portal.call(limiter.release_on_behalf_of, owner)
                    response = future.result(timeout=5)
            finally:
                client.portal.call(upstream.aclose)
            self.assertEqual(len(calls), 0)
            self.assertEqual(response.status_code, 408 if disconnect else 503)
            if not disconnect:
                self.assertEqual(response.headers["retry-after"], "23")
            self.assertEqual(state.public_free_budget.snapshot(), before)
            self.assertEqual(limiter.borrowed_tokens, 0)
            self.assertEqual(limiter.statistics().tasks_waiting, 0)
