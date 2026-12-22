"""Offline-only checks for the isolated English benchmark."""
import copy
import json
import unittest

import anyio
import httpx

import public_english_benchmark as benchmark

LIGHTNING = "nvidia/nemotron-3.5-lightning:free"
SUPER = "nvidia/nemotron-3.5-super-vl:free"
GLM = "z-ai/glm-5.3:free"
ENV = {
    "NEXUS_PUBLIC_FREE_CHAT": "0",
    "NEXUS_ENGLISH_BENCHMARK_CONSENT": "YES",
    "NEXUS_PUBLIC_FREE_MODEL_ID": LIGHTNING,
    "NEXUS_PUBLIC_FREE_MODEL_API_KEY": "fictional-dedicated-key",
    "NEXUS_MODEL_API_KEY": "fictional-private-key",
}
GOOD_KEY = {"data": {"is_free_tier": True, "is_management_key": False,
                     "limit": 0, "limit_remaining": 0}}


def catalog(model=SUPER, pricing=None):
    return {"data": [{"id": model, "pricing": {"prompt": "0", "completion": "0", "request": "0"}
                      if pricing is None else pricing}]}


def reply(model=SUPER, content="65", cost=0, finish="stop"):
    return {"model": model, "usage": {"cost": cost},
            "choices": [{"message": {"content": content}, "finish_reason": finish}]}


def execute(handler, *, env=None, model=SUPER, suite="core"):
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler), trust_env=False) as client:
            return await benchmark.run_isolated(client, dict(ENV) if env is None else env, model, suite)
    return anyio.run(run)


class BenchmarkTests(unittest.TestCase):
    def test_self_test_fixtures_and_numeric_diagnostics(self):
        for cases in benchmark.SUITES.values():
            for case in cases:
                self.assertTrue(benchmark.score(case, case.expected)["narrow_check_passed"], case.key)
        case = benchmark.SUITES["core"][1]
        for text, expected, fmt in (("The answer is 65.", True, False), ("64", False, True),
                                    ("-65", False, True), ("65.0", True, False),
                                    ("1,065", False, False), ("65.2", False, False),
                                    ("65 — irrelevant слово", True, False)):
            with self.subTest(text=text):
                result = benchmark.score(case, text)
                self.assertEqual(result["expected_value_mentioned"], expected)
                self.assertEqual(result["exact_integer_format"], fmt)
                self.assertFalse(result["narrow_check_passed"])

    def test_catalog_guard(self):
        for data, allowed in (
            (catalog(), True),
            (catalog(LIGHTNING), False),
            (catalog(pricing={"prompt": "0", "completion": "0", "internal_reasoning": "0.001"}), False),
            (catalog(pricing={"prompt": "0"}), False),
            (catalog(pricing={"prompt": False, "completion": 0}), False),
            (catalog(pricing={"prompt": "NaN", "completion": 0}), False),
            ({"data": [{"id": SUPER, "pricing": {"prompt": "0", "completion": "0"}}] * 2}, False),
        ):
            with self.subTest(data=data):
                self.assertEqual(benchmark.exact_catalog_zero(json.dumps(data).encode(), SUPER), allowed)
        self.assertFalse(benchmark.exact_catalog_zero(b'{"data":[],"data":[]}', SUPER))

    def test_no_contact_without_isolation_consent_or_dedicated_key(self):
        def forbidden(_):
            self.fail("unexpected network call")
        for env in (
            {**ENV, "NEXUS_PUBLIC_FREE_CHAT": "1"},
            {**ENV, "NEXUS_ENGLISH_BENCHMARK_CONSENT": "NO"},
            {**ENV, "NEXUS_PUBLIC_FREE_MODEL_API_KEY": ""},
            {**ENV, "NEXUS_PUBLIC_FREE_MODEL_API_KEY": ENV["NEXUS_MODEL_API_KEY"]},
        ):
            report = execute(forbidden, env=env)
            self.assertEqual(report["attempts"], 0)
        self.assertEqual(execute(forbidden, model="openrouter/auto")["attempts"], 0)

    def test_catalog_or_key_failure_never_dispatches_prompt(self):
        for bad_catalog, bad_key in ((True, False), (False, True)):
            paths = []
            def handler(request):
                paths.append(request.url.path)
                if request.url.path.endswith("/models"):
                    return httpx.Response(200, json=catalog(pricing={"prompt": "0.1", "completion": "0"})
                                          if bad_catalog else catalog())
                if request.url.path.endswith("/key"):
                    return httpx.Response(200, json={"data": {**GOOD_KEY["data"], "limit": 1}}
                                          if bad_key else GOOD_KEY)
                self.fail("no inference allowed")
            report = execute(handler)
            self.assertEqual(report["attempts"], 0)
            self.assertFalse(report["zero_limit_key_reported"])
            self.assertNotIn("/api/v1/chat/completions", paths)

    def test_candidate_profiles_and_bounded_three_requests(self):
        for model, effort in ((LIGHTNING, "none"), (SUPER, "none"), (GLM, "low")):
            with self.subTest(model=model):
                calls = []
                isolated = copy.deepcopy(ENV)
                def handler(request):
                    if request.url.path.endswith("/models"):
                        self.assertNotIn("authorization", request.headers)
                        return httpx.Response(200, json=catalog(model))
                    if request.url.path.endswith("/key"):
                        return httpx.Response(200, json=GOOD_KEY)
                    self.assertEqual(request.headers["authorization"], "Bearer fictional-dedicated-key")
                    payload = json.loads(request.content)
                    self.assertEqual(payload["model"], model)
                    self.assertEqual(payload["reasoning"], {"effort": effort, "exclude": True})
                    self.assertEqual(payload["provider"], {"max_price": {"prompt": 0, "completion": 0, "request": 0}, "allow_fallbacks": False})
                    self.assertEqual(payload["max_tokens"], 512)
                    self.assertFalse(payload["stream"])
                    self.assertNotIn("tools", payload)
                    case = benchmark.SUITES["core"][len(calls)]
                    self.assertEqual(payload["messages"][-1], {"role": "user", "content": case.prompt})
                    calls.append(payload)
                    return httpx.Response(200, json=reply(model=model, content=case.expected))
                report = execute(handler, env=isolated, model=model)
                self.assertEqual(report["status"], "COMPLETE_NARROW_CHECKS")
                self.assertEqual(report["attempts"], 3)
                self.assertTrue(all(r["narrow_check_passed"] and r["zero_cost_receipt"] for r in report["cases"]))
                self.assertFalse(report["public_activation_authorized"])
                self.assertEqual(isolated, ENV)
                serialized = json.dumps(report)
                self.assertNotIn("fictional-dedicated-key", serialized)
                self.assertNotIn(benchmark.SUITES["core"][0].expected, serialized)

    def test_failures_stop_after_one_attempt_and_never_report_success(self):
        for upstream in (
            httpx.Response(429, headers={"Retry-After": "30"}),
            httpx.Response(200, json=reply(cost=0.01)),
            httpx.Response(200, json=reply(model=LIGHTNING)),
            httpx.Response(200, json=reply(content=None, finish="length")),
            httpx.Response(200, json=reply(finish="length")),
        ):
            with self.subTest(status=upstream.status_code):
                post_count = []
                def handler(request):
                    if request.url.path.endswith("/models"):
                        return httpx.Response(200, json=catalog())
                    if request.url.path.endswith("/key"):
                        return httpx.Response(200, json=GOOD_KEY)
                    post_count.append(request)
                    return upstream
                result = execute(handler)
                self.assertEqual(result["attempts"], 1)
                self.assertEqual(len(post_count), 1)
                self.assertEqual(result["status"], "INCOMPLETE")
                self.assertFalse(result["cases"][0]["narrow_check_passed"])


if __name__ == "__main__":
    unittest.main()
