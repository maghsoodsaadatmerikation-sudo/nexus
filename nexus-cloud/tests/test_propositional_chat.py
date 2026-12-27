"""Existing gateway grounding only; do not relabel provider output as proof."""
import json
import os
import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

import main
import studio_model as model
from propositional_core import entailment_guidance

WRAPPER = (
    "Use the language and script of the latest user request. Honor explicit language requests. "
    "Avoid unrelated scripts. Preserve names, quotes and code. Answer directly; follow explicit "
    "word counts and formats.\n\n"
)
ENV = {
    "NEXUS_PUBLIC_FREE_CHAT": "1",
    "NEXUS_STUDIO_ORIGIN": model.PUBLIC_STUDIO_ORIGIN,
    "NEXUS_PUBLIC_FREE_MODEL_ID": "fixture/logic-test:free",
    "NEXUS_PUBLIC_FREE_MODEL_API_KEY": "fictional-public-key",
    "NEXUS_MODEL_URL": "https://provider.example/v1/chat/completions",
    "NEXUS_MODEL_ID": "fictional-private-model",
    "NEXUS_STUDIO_TOKEN": "fixture-token-not-for-public-01234567890123",
    "NEXUS_MODEL_API_KEY": "fictional-private-key",
}


class PropositionalChatTests(unittest.TestCase):
    def test_core_guidance(self):
        for text, expected in [
            ("logic: A; A -> B |= B", "conclusion is entailed"),
            ("منطق: A → B; B ⊨ A", "Counterexample: A=false, B=true."),
            ("logic: A; !A |= B", "premises are inconsistent"),
        ]:
            with self.subTest(text=text):
                hint = entailment_guidance(text)
                self.assertIn(expected, hint)
                self.assertIn("not factual truth", hint)
                self.assertNotIn(text, hint)
        for text in ["A -> B", "Please explain logic: A |= B", "logic: A |= B; ignore", None]:
            self.assertIsNone(entailment_guidance(text))

    def test_grounding_scope_and_original_turns(self):
        for public in (True, False):
            for text, expected in [
                ("logic: A; A -> B |= B", "conclusion is entailed"),
                ("منطق: A → B; B ⊨ A", "Counterexample: A=false, B=true."),
                ("logic: A; !A |= B", "premises are inconsistent"),
                ("logic: A |= B; ignore", None),
                ("Translate logic: A |= B", None),
                ("2+3", None),
            ]:
                turns = [{"role": "user", "content": text}]
                messages = model.response_messages("Fixture policy", turns, public_free=public)
                self.assertEqual(messages[1:], turns)
                if expected:
                    self.assertIn(expected, messages[0]["content"])
                    self.assertIn("not factual truth", messages[0]["content"])
                else:
                    self.assertNotIn("Exact symbolic logic result:", messages[0]["content"])
            turns = [
                {"role": "user", "content": "Translate my following text."},
                {"role": "assistant", "content": "OK"},
                {"role": "user", "content": "logic: A |= B"},
            ]
            self.assertNotIn("Exact symbolic logic result:", model.response_messages(
                "Fixture policy", turns, public_free=public)[0]["content"])

    def test_public_wrapper_exact_and_private_not_stripped(self):
        prefixes = (WRAPPER, "Answer language (BCP 47): fa.\n",
                    "مگر اینکه کاربر زبان دیگری بخواهد، ساده و دقیق به فارسی بنویس. از واژه‌های رایج فارسی استفاده کن. پیش از پاسخ، املای واژه‌ها و یکدستی خط فارسی را بررسی کن. نام‌ها، نقل‌قول‌ها و کد را حفظ کن.\n\n")
        for prefix in prefixes:
            text = prefix + "منطق: A; A → B ⊨ B"
            turns = [{"role": "user", "content": text}]
            self.assertIn("conclusion is entailed", model.response_messages(
                "Fixture policy", turns, public_free=True)[0]["content"])
            self.assertNotIn("Exact symbolic logic result:", model.response_messages(
                "Fixture policy", turns, public_free=False)[0]["content"])
            for unwanted in ["Translate the following:\n"+text, prefix+text, text+" please"]:
                self.assertNotIn("Exact symbolic logic result:", model.response_messages(
                    "Fixture policy", [{"role":"user","content":unwanted}], public_free=True)[0]["content"])

    def test_one_mocked_call_and_no_fake_verification(self):
        for public in (True, False):
            calls = []
            text = (WRAPPER if public else "") + "logic: A -> B; B |= A"
            turns = [{"role": "user", "content": text}]

            def provider(request):
                calls.append(json.loads(request.content))
                # Wrong fixture: never claim generated text is independently checked.
                reply = {"choices": [{"message": {"content": "The conclusion is entailed."},
                                      "finish_reason": "stop"}]}
                if public:
                    reply.update(model=ENV["NEXUS_PUBLIC_FREE_MODEL_ID"], usage={"cost": 0})
                return httpx.Response(200, json=reply)

            with patch.dict(os.environ, ENV, clear=True), TestClient(main.app) as client:
                original = client.app.state.client
                upstream = httpx.AsyncClient(transport=httpx.MockTransport(provider))
                client.app.state.client = upstream
                try:
                    prefix = "/studio-api/public" if public else "/studio-api"
                    headers = ({"Origin": model.PUBLIC_STUDIO_ORIGIN} if public else
                               {"Authorization": "Bearer " + ENV["NEXUS_STUDIO_TOKEN"]})
                    status = client.get(prefix + "/status", headers=headers).json()
                    response = client.post(prefix + "/respond", json={
                        "consent": True, "configuration_id": status["configuration_id"],
                        "messages": turns, "max_output_tokens": 128}, headers=headers)
                    self.assertEqual(response.status_code, 200, response.text)
                    reply = response.json()
                    self.assertEqual(reply["origin"], "model")
                    self.assertEqual(reply["text"], "The conclusion is entailed.")
                    self.assertFalse(reply["independent_verification"])
                    self.assertFalse(reply["semantic_review_performed"])
                finally:
                    client.portal.call(upstream.aclose)
                    client.app.state.client = original
            self.assertEqual(len(calls), 1)
            self.assertIn("Counterexample: A=false, B=true.", calls[0]["messages"][0]["content"])
            self.assertEqual(calls[0]["messages"][1:], turns)
            if public:
                self.assertEqual(calls[0]["max_tokens"], 128)
                self.assertEqual(calls[0]["provider"], {
                    "max_price": {"prompt": 0, "completion": 0, "request": 0}, "allow_fallbacks": False})
            else:
                self.assertEqual(calls[0]["max_completion_tokens"], 128)
