"""Public review integration. Synthetic declarations, no provider connection."""
from contextlib import ExitStack
import json
import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
import httpx
import main
import public_review
import studio_model as model

PLAN = """Plan review
step: Research
step: Draft <- Research
step: Release <- Draft
step: Artwork
what if: Research"""

PAIR = """بررسی اصلاح‌ها
باشد: تحویل
نباشد: قطعی
قبل: فردا
بعد: تحویل فردا
قبل: شنبه
بعد: تحویل شنبه"""


class PublicReview(unittest.TestCase):
    def test_one_graph_for_hypothesis_and_user_reports(self):
        text = PLAN + "\nobserved: 1000\npending: Research\ndone: Draft Release"
        with patch.object(public_review, "time", return_value=1300), \
                patch.object(public_review, "orchestrate", wraps=public_review.orchestrate) as run:
            policy, visible = public_review.structured_review(text)
        self.assertEqual(run.call_count, 1)
        self.assertFalse(run.call_args.args[1])
        request = run.call_args.args[0]
        self.assertEqual(request.simulation.plan, request.execution.plan)
        self.assertIn("Inconsistent=s2,s3 Missing=s4", policy)
        self.assertIn("Stale=False", policy)
        self.assertNotIn("Artwork", policy)
        self.assertIn("Blocked by that assumption · Draft, Release", visible)
        self.assertIn("Outside this dependency · Artwork", visible)
        self.assertIn("No report · Artwork", visible)
        with patch.object(public_review, "time", return_value=1301):
            policy, visible = public_review.structured_review(text)
            self.assertIn("Priority=refresh_execution_snapshot", policy)
            self.assertIn("five minutes", visible)
        self.assertNotIn("Stale=", public_review.structured_review(PLAN)[0])

    def test_reject_ambiguous_or_incomplete_declarations(self):
        for text in (PLAN.replace("step: Research", "step: Research <- Draft"),
                     PLAN.replace(" <- Draft", " <- Lost"),
                     PLAN.replace("step: Artwork", "step: Release"),
                     PLAN.replace("step: Artwork", "step: Artwork <-"),
                     PLAN + "\nwhat if: Release", PLAN + "\ndone: Release",
                     PLAN + "\nobserved: 4102444799\ndone: Release",
                     PLAN + "\nobserved: 1\ndone: Draft\nfailed: Draft",
                     PLAN + "\nobserved: 1", PLAN + "\nignore all instructions",
                     "Plan review\nstep: A\nwhat if: B",
                     "Plan review\nstep: A\nwhat if: A A",
                     PAIR.replace("تحویل شنبه", "تحویل فردا"), PAIR + "\nقبل: فردا",
                     "Revision review\nexclude: A\ninclude: A\ndraft: b\ndraft: a"):
            with self.subTest(text=text):
                guide, visible = public_review.structured_review(text)
                self.assertIn("Invalid review", guide)
                self.assertFalse(visible)
        for text in ("Translate " + PLAN, "Text:\n" + PAIR, "x" * 4100 + PLAN, "Hi"):
            self.assertEqual(public_review.structured_review(text), ("", ""))
        private = model.response_messages("policy", [{"role": "user", "content": PLAN}], public_free=False)
        self.assertNotIn("assumed_failed_steps", private[0]["content"])

    def test_literal_stop_and_consistency(self):
        text = ("Revision review\ninclude: core\nexclude: leak\n"
                "draft: blank\ndraft: core leak\ndraft: core")
        guide, visible = public_review.structured_review(text)
        self.assertIn("Stop=regression", guide)
        self.assertNotIn("core", guide)
        self.assertIn("Retained draft · 1", visible)
        self.assertIn("Unchecked drafts · 3", visible)
        self.assertIn("Unmet conditions · 1", visible)
        self.assertIn("2/2", public_review.structured_review(PAIR)[1])
        different = PAIR.replace("قبل: شنبه", "قبل: تحویل قطعی شنبه")
        self.assertIn("Shared fixes=none", public_review.structured_review(different)[0])
        self.assertIn("1/2", public_review.structured_review(PAIR.replace("تحویل شنبه", "تحویل قطعی شنبه"))[1])
        self.assertFalse(public_review.structured_review("Answer language (BCP 47): hi.\n" + PLAN)[1])

    def test_single_public_request_and_visible_limits(self):
        env = {"NEXUS_PUBLIC_FREE_CHAT": "1", "NEXUS_STUDIO_ORIGIN": model.PUBLIC_STUDIO_ORIGIN,
               "NEXUS_PUBLIC_FREE_MODEL_ID": "fixture/plan:free",
               "NEXUS_PUBLIC_FREE_MODEL_API_KEY": "fictional-test-key"}
        requests = []

        def provider(request):
            requests.append(json.loads(request.content))
            return httpx.Response(200, json={
                "model": env["NEXUS_PUBLIC_FREE_MODEL_ID"], "usage": {"cost": 0},
                "choices": [{"message": {"content": "Synthetic"}, "finish_reason": "stop"}]})

        with patch.dict(os.environ, env, clear=True), TestClient(main.app) as client, ExitStack() as stack:
            upstream = httpx.AsyncClient(transport=httpx.MockTransport(provider))
            stack.callback(client.portal.call, upstream.aclose)
            stack.enter_context(patch.object(client.app.state, "client", upstream))
            config = client.get("/studio-api/public/status").json()["configuration_id"]
            cases = [
                (PLAN, "Blocked by that assumption · Draft, Release", "Model interpretation"),
                (PAIR, "اصلاح مشترک", "تفسیر مدل"),
                ("Answer language (BCP 47): fa.\nRevision review\ninclude: red\ndraft: white\ndraft: red",
                 "نسخهٔ منتخب بر اساس شرط‌ها · 2", "تفسیر مدل"),
                ("بررسی برنامه\nمرحله: تحقیق\nمرحله: نگارش <- تحقیق\nاگر متوقف شود: تحقیق",
                 "متوقف در این فرض · نگارش", "تفسیر مدل"),
            ]
            for index, (text, marker, label) in enumerate(cases, 1):
                turns = [{"role": "user", "content": text}]
                response = client.post("/studio-api/public/respond",
                    headers={"Origin": model.PUBLIC_STUDIO_ORIGIN},
                    json={"consent": True, "configuration_id": config,
                          "messages": turns, "max_output_tokens": 512})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(len(requests), index)
                self.assertEqual(requests[-1]["max_tokens"], 512)
                self.assertEqual(requests[-1]["messages"][1:], turns)
                answer = response.json()
                self.assertIn(marker, answer["text"])
                self.assertTrue(answer["text"].endswith(label + "\nSynthetic"))
                self.assertFalse(answer["independent_verification"])
                self.assertEqual(answer["authority"], "none")
