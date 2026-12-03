#!/usr/bin/env python3
"""Read-only public chat readiness witness. No credentials or inference."""
import argparse
import json
import re
import urllib.request
import urllib.error
import unittest

GATEWAY = "https://nexus-studio-connections.onrender.com"
ORIGIN = "https://nexus-studio-merikation.onrender.com"
PATH = "/studio-api/public/status"
MAX_BYTES = 32768


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch():
    opener = urllib.request.build_opener(
        urllib.request.ProxyHandler({}), NoRedirect())
    request = urllib.request.Request(GATEWAY + PATH, method="GET", headers={
        "Origin": ORIGIN, "Accept": "application/json",
        "User-Agent": "NEXUS-public-chat-status-witness/1",
    })
    with opener.open(request, timeout=60) as response:
        raw = response.read(MAX_BYTES + 1)
        if len(raw) > MAX_BYTES or response.headers.get_content_type() != "application/json":
            raise ValueError("invalid response envelope")
        return (response.status, response.headers.get_all("Access-Control-Allow-Origin"),
                response.headers.get("Cache-Control"), json.loads(raw))


def observe(get=fetch):
    report = {"scope": "public_chat_status_only", "status": "UNREACHABLE_OR_INVALID",
              "inference_performed": False, "provider_access_verified": False}
    try:
        code, cors, cache, value = get()
        report["http_status"] = code
        if code != 200 or cors != [ORIGIN] or not isinstance(cache, str) or (
            "no-store" not in {x.strip().lower() for x in cache.split(",")}
        ):
            report["status"] = "HTTP_CORS_OR_CACHE_MISMATCH"
            return report
        if not isinstance(value, dict):
            return report
        configured = value.get("configured")
        remaining = value.get("remaining_process_attempts")
        retry = value.get("retry_after_seconds")
        if (type(configured) is not bool or value.get("authority") != "none"
            or value.get("provider_access_verified") is not False
            or type(remaining) is not int or not 0 <= remaining <= 8
            or any(type(value.get(k)) is not int or value[k] != v for k, v in
                   {"max_input_bytes": 8192, "max_output_tokens": 512,
                    "max_messages": 9}.items())):
            report["status"] = "STATUS_CONTRACT_MISMATCH"
            return report
        if not configured:
            if remaining != 0 or retry is not None:
                report["status"] = "STATUS_CONTRACT_MISMATCH"
                return report
            report["status"] = "REACHABLE_DISABLED"
            return report
        identity = value.get("configuration_id")
        if (not isinstance(identity, str) or re.fullmatch(r"[a-f0-9]{64}", identity) is None
            or type(value.get("reply_receipt_version")) is not int
            or value["reply_receipt_version"] != 1
            or type(retry) is not int or not 0 <= retry <= 86400
            or (remaining > 0 and retry != 0) or (remaining == 0 and retry == 0)):
            report["status"] = "STATUS_CONTRACT_MISMATCH"
            return report
        report.update(status="REACHABLE_CONFIGURED" if remaining else "REACHABLE_QUOTA_EXHAUSTED",
                      remaining_process_attempts=remaining, retry_after_seconds=retry)
    except (OSError, ValueError, TypeError, RecursionError):
        pass
    return report


class Tests(unittest.TestCase):
    def check(self, data, cors=None):
        value = {"configured": False, "authority": "none",
                 "provider_access_verified": False, "remaining_process_attempts": 0,
                 "retry_after_seconds": None, "max_input_bytes": 8192,
                 "max_output_tokens": 512, "max_messages": 9, **data}
        return observe(lambda: (200, [ORIGIN] if cors is None else cors, "no-store", value))

    def test_disabled(self):
        self.assertEqual(self.check({})["status"], "REACHABLE_DISABLED")

    def test_configured(self):
        out = self.check({"configured": True, "remaining_process_attempts": 3,
                          "retry_after_seconds": 0, "configuration_id": "a"*64,
                          "reply_receipt_version": 1, "model": "do-not-log"})
        self.assertEqual(out["status"], "REACHABLE_CONFIGURED")
        self.assertFalse(out["provider_access_verified"])
        self.assertNotIn("do-not-log", json.dumps(out))
        self.assertNotIn("a"*64, json.dumps(out))

    def test_exhausted(self):
        out = self.check({"configured": True, "retry_after_seconds": 30,
                          "configuration_id": "a"*64, "reply_receipt_version": 1})
        self.assertEqual(out["status"], "REACHABLE_QUOTA_EXHAUSTED")

    def test_bad_contract(self):
        for data in ({"remaining_process_attempts": True}, {"max_messages": 10},
                     {"provider_access_verified": True}, {"configured": True}):
            self.assertEqual(self.check(data)["status"], "STATUS_CONTRACT_MISMATCH")

    def test_cors(self):
        self.assertEqual(self.check({}, ["*"])["status"], "HTTP_CORS_OR_CACHE_MISMATCH")

    def test_failure_redacted(self):
        def fail():
            raise OSError("private exception")
        self.assertNotIn("private", json.dumps(observe(fail)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        return 0 if unittest.TextTestRunner().run(
            unittest.defaultTestLoader.loadTestsFromTestCase(Tests)).wasSuccessful() else 1
    report = observe()
    print(json.dumps(report, sort_keys=True))
    return 0 if report["status"].startswith("REACHABLE_") else 1


if __name__ == "__main__":
    raise SystemExit(main())
