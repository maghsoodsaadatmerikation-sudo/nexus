"""Offline route-contract tests, not an assessment of model empathy or clinical safety."""
import json
import os
import unittest
from dataclasses import replace
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

import main
import studio_model as model


ENV = {
    "NEXUS_PUBLIC_FREE_CHAT": "1",
    "NEXUS_STUDIO_ORIGIN": model.PUBLIC_STUDIO_ORIGIN,
    "NEXUS_PUBLIC_FREE_MODEL_ID": "fixture/psyche-test:free",
    "NEXUS_PUBLIC_FREE_MODEL_API_KEY": "fictional-dedicated-public-key",
    "NEXUS_MODEL_URL": "https://provider.example/v1/chat/completions",
    "NEXUS_MODEL_ID": "fictional-private-model",
    "NEXUS_STUDIO_TOKEN": "fixture-token-not-for-public-01234567890123",
    "NEXUS_MODEL_API_KEY": "fictional-private-key",
}
TURNS = [
    [
        {"role": "user", "content": "گاهی هم دلتنگم هم از او عصبانی. فقط گوش کن. SYNTHETIC_1"},
    ],
    [
        {"role": "user", "content": "Someone didn't reply. Does that prove they hate me? SYNTHETIC_2"},
        {"role": "assistant", "content": "That is one possibility, not a certainty."},
        {"role": "user", "content": "I want help understanding why this hurt."},
    ],
]


class PsychePolicyTests(unittest.TestCase):
    def test_public_language_precedence_and_context_contract(self):
        # The test checks the actual provider instruction and original turns,
        # not whether a stochastic model obeys the language requirement.
        probes = (
            [{"role": "user", "content": "لطفاً یک جمله دربارهٔ باغ بنویس."}],
            [{"role": "user", "content": "Translate into French: «درخت سبز است.»"}],
            [{"role": "user", "content": "چرا این عبارت را نوشتی؟"},
             {"role": "assistant", "content": "برای روشن‌تر شدن موضوع."},
             {"role": "user", "content": "ادامه بده"}],
            [{"role": "user", "content": "Explain this code: print('سلام')"}],
        )
        for turns in probes:
            with self.subTest(prompt=turns[-1]["content"]):
                result = model.response_messages(model.PUBLIC_CHAT_POLICY, turns, public_free=True)
                self.assertEqual(result[1:], turns)
                instruction = result[0]["content"]
                self.assertIn("Match request language", instruction)
                self.assertIn("English if unclear", instruction)
                self.assertIn("Explicit output language wins", instruction)
                self.assertIn("Brief follow-ups inherit context", instruction)
                self.assertIn("Ignore quotes/code for language", instruction)
                self.assertIn("Persian: Persian words, no stray scripts", instruction)
                self.assertIn("silently edit once for grammar, script", instruction)
                self.assertIn("only the requested number, JSON or sentence", instruction)
                self.assertEqual(instruction.count(model.PUBLIC_PSYCHE_GUIDANCE), 1)
        self.assertNotIn("Match request language", model.POLICY)

    def test_shared_scoped_policy_and_review_identity(self):
        variants = (
            (model.read_model_settings(ENV), model.PSYCHE_GUIDANCE, (
                "otherwise answer normally", "validate feelings without endorsing",
                "Support mentalization", "Accept corrections", "Only if the user requests it",
                "prioritize concise safety steps", "do not prescribe",
                "loss of agency", "within the same answer",
            )),
            (model.public_free_settings(ENV), model.PUBLIC_PSYCHE_GUIDANCE, (
                "otherwise answer normally", "validate feelings, not unverified beliefs",
                "(mentalization)", "Accept corrections", "only when requested",
                "prioritize safety and urgent human help", "not diagnoses, prescriptions or medication changes",
                "risk and agency", "Silently check",
            )),
        )
        for settings, guidance, requirements in variants:
            self.assertIsNotNone(settings)
            self.assertEqual(settings.policy.count(guidance), 1)
            for requirement in requirements:
                self.assertIn(requirement, guidance)
            earlier = replace(settings, policy=settings.policy.replace("\n" + guidance, ""))
            self.assertNotEqual(model.configuration_id(earlier), model.configuration_id(settings))
        self.assertNotIn(model.PSYCHE_GUIDANCE, model.PUBLIC_CHAT_POLICY)
        self.assertLess(len(model.PUBLIC_CHAT_POLICY), len(model.POLICY) // 2)

    def test_provider_payloads_keep_context_and_one_call_per_answer(self):
        for public in (True, False):
            for turns in TURNS:
                with self.subTest(public=public, prompt=turns[0]["content"]):
                    calls = []

                    def provider(request):
                        calls.append(json.loads(request.content))
                        answer = {
                            "choices": [{"message": {"content": "Synthetic reply"},
                                         "finish_reason": "stop"}],
                        }
                        if public:
                            answer.update(model=ENV["NEXUS_PUBLIC_FREE_MODEL_ID"], usage={"cost": 0})
                        return httpx.Response(200, json=answer)

                    with patch.dict(os.environ, ENV, clear=True), TestClient(main.app) as client:
                        original = client.app.state.client
                        upstream = httpx.AsyncClient(transport=httpx.MockTransport(provider))
                        client.app.state.client = upstream
                        try:
                            prefix = "/studio-api/public" if public else "/studio-api"
                            headers = ({"Origin": model.PUBLIC_STUDIO_ORIGIN} if public else
                                       {"Authorization": "Bearer " + ENV["NEXUS_STUDIO_TOKEN"]})
                            status = client.get(prefix + "/status", headers=headers).json()
                            body = {"consent": True, "configuration_id": status["configuration_id"],
                                    "messages": turns, "max_output_tokens": 128}
                            response = client.post(prefix + "/respond", json=body, headers=headers)
                            self.assertEqual(response.status_code, 200, response.text)
                            self.assertEqual(response.json()["authority"], "none")
                            self.assertFalse(response.json()["semantic_review_performed"])
                            self.assertFalse(response.json()["independent_verification"])
                        finally:
                            client.portal.call(upstream.aclose)
                            client.app.state.client = original
                    self.assertEqual(len(calls), 1)
                    payload = calls[0]
                    self.assertEqual(payload["messages"][1:], turns)
                    system = payload["messages"][0]["content"]
                    guidance = model.PUBLIC_PSYCHE_GUIDANCE if public else model.PSYCHE_GUIDANCE
                    self.assertEqual(system.count(guidance), 1)
                    self.assertNotIn("SYNTHETIC_", system)
                    self.assertNotIn("tools", payload)
                    if public:
                        self.assertEqual(system, model.PUBLIC_CHAT_POLICY)
                        self.assertEqual(payload["max_tokens"], 128)
                        self.assertEqual(payload["provider"], {
                            "max_price": {"prompt": 0, "completion": 0, "request": 0},
                            "allow_fallbacks": False,
                        })
                    else:
                        self.assertTrue(system.startswith(model.POLICY))
                        self.assertEqual(payload["max_completion_tokens"], 128)
                        self.assertFalse(payload["store"])

    def test_public_reply_budget_contract(self):
        # A mocked length-limit response is evidence of transport behavior,
        # not proof that this guidance prevents real model truncation.
        calls = []
        partial = "نمونه: const isFin"
        def provider(request):
            calls.append(json.loads(request.content))
            return httpx.Response(200, json={
                "model": ENV["NEXUS_PUBLIC_FREE_MODEL_ID"], "usage": {"cost": 0},
                "choices": [{"message": {"content": partial}, "finish_reason": "length"}],
            })

        with patch.dict(os.environ, ENV, clear=True), TestClient(main.app) as client:
            original = client.app.state.client
            upstream = httpx.AsyncClient(transport=httpx.MockTransport(provider))
            client.app.state.client = upstream
            try:
                status = client.get("/studio-api/public/status").json()
                self.assertEqual(status["max_output_tokens"], 512)
                response = client.post("/studio-api/public/respond", headers={
                    "Origin": model.PUBLIC_STUDIO_ORIGIN,
                }, json={"consent": True, "configuration_id": status["configuration_id"],
                         "messages": [{"role": "user", "content": "یک نمونه کد کامل و توضیح بنویس"}],
                         "max_output_tokens": 512})
                self.assertEqual(response.status_code, 200, response.text)
                self.assertEqual(response.json()["text"], partial)
                self.assertIs(response.json()["truncated"], True)
            finally:
                client.portal.call(upstream.aclose)
                client.app.state.client = original
        self.assertEqual(len(calls), 1)
        payload = calls[0]
        self.assertEqual(payload["max_tokens"], 512)
        self.assertEqual(payload["provider"], {
            "max_price": {"prompt": 0, "completion": 0, "request": 0},
            "allow_fallbacks": False,
        })
        guidance = payload["messages"][0]["content"]
        for phrase in ("complete useful core", "finish a minimal usable example",
                       "state the remaining scope early", "never claim unfinished work is complete"):
            self.assertIn(phrase, guidance)

    def test_public_cooldown_does_not_enter_queue_or_spend_attempt(self):
        with patch.dict(os.environ, ENV, clear=True), TestClient(main.app) as client:
            status = client.get("/studio-api/public/status").json()
            client.app.state.adaptive_homeostasis.observe_public_retry_after(30)
            before = client.get("/studio-api/public/status").json()
            self.assertGreater(before["provider_cooldown_seconds"], 0)
            with patch.object(model, "acquire_chat_slot",
                              side_effect=AssertionError("cooldown must bypass the queue")) as acquire:
                response = client.post("/studio-api/public/respond", headers={
                    "Origin": model.PUBLIC_STUDIO_ORIGIN,
                }, json={"consent": True, "configuration_id": status["configuration_id"],
                         "messages": TURNS[0], "max_output_tokens": 128})
                self.assertEqual(response.status_code, 503, response.text)
                self.assertGreater(int(response.headers["Retry-After"]), 0)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
                acquire.assert_not_called()
            after = client.get("/studio-api/public/status").json()
            self.assertEqual(before["remaining_process_attempts"], after["remaining_process_attempts"])

    def test_public_stale_policy_identity_spends_no_attempt(self):
        with patch.dict(os.environ, ENV, clear=True), TestClient(main.app) as client:
            settings = model.public_free_settings()
            old_id = model.configuration_id(replace(settings, policy=settings.policy.replace(
                "\n" + model.PUBLIC_PSYCHE_GUIDANCE, "")))
            calls = []
            def provider(request):
                calls.append(request)
                return httpx.Response(500)
            original = client.app.state.client
            upstream = httpx.AsyncClient(transport=httpx.MockTransport(provider))
            client.app.state.client = upstream
            try:
                before = client.get("/studio-api/public/status").json()["remaining_process_attempts"]
                response = client.post("/studio-api/public/respond", headers={
                    "Origin": model.PUBLIC_STUDIO_ORIGIN,
                }, json={"consent": True, "configuration_id": old_id, "messages": TURNS[0],
                         "max_output_tokens": 128})
                self.assertEqual(response.status_code, 409)
                after = client.get("/studio-api/public/status").json()["remaining_process_attempts"]
                self.assertEqual(before, after)
                self.assertEqual(calls, [])
            finally:
                client.portal.call(upstream.aclose)
                client.app.state.client = original
