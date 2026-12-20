#!/usr/bin/env python3
"""Read-only public chat readiness witness. No credentials or inference."""
import argparse
import json
import re
import socket
import ssl
import time
import urllib.request
import urllib.error
import unittest

GATEWAY = "https://nexus-studio-connections.onrender.com"
ORIGIN = "https://nexus-studio-merikation.onrender.com"
PATH = "/studio-api/public/status"
MAX_BYTES = 32768
MAX_STATUS_RETRY_SECONDS = 60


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


def failure_kind(error):
    """Report only fixed categories, never exception strings, URLs or response bodies."""
    if isinstance(error, urllib.error.HTTPError):
        return "HTTP_ERROR"
    if isinstance(error, urllib.error.URLError):
        error = error.reason
    if isinstance(error, TimeoutError):
        return "TIMEOUT"
    if isinstance(error, socket.gaierror):
        return "DNS_ERROR"
    if isinstance(error, ssl.SSLError):
        return "TLS_ERROR"
    if isinstance(error, ConnectionError):
        return "CONNECTION_ERROR"
    if isinstance(error, (ValueError, TypeError, RecursionError)):
        return "INVALID_RESPONSE"
    return "TRANSPORT_ERROR"


def retry_after_seconds(error):
    # Only an unambiguous bounded delta-seconds header is actionable.
    # Do not log or retry on arbitrary header text, dates, duplicates or long waits.
    if error.headers is None:
        return None
    values = error.headers.get_all("Retry-After") or []
    if len(values) != 1 or re.fullmatch(r"[0-9]{1,3}", values[0]) is None:
        return None
    delay = int(values[0])
    return max(5, delay) if delay <= MAX_STATUS_RETRY_SECONDS else None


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
    except (OSError, ValueError, TypeError, RecursionError) as error:
        report["failure_kind"] = failure_kind(error)
        if isinstance(error, urllib.error.HTTPError):
            if type(error.code) is int and 100 <= error.code <= 599:
                report["http_status"] = error.code
            if error.code == 429:
                delay = retry_after_seconds(error)
                if delay is not None:
                    report["status_retry_delay_seconds"] = delay
    return report


def observe_with_retry(get=fetch, sleep=time.sleep):
    """Retry a read-only rate-limited status once, only on an explicit safe delay."""
    first = observe(get)
    delay = first.get("status_retry_delay_seconds")
    if first.get("http_status") != 429 or delay is None:
        return first
    sleep(delay)
    final = observe(get)
    final["initial_http_status"] = 429
    final["status_retry_performed"] = True
    final["initial_retry_delay_seconds"] = delay
    return final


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
        result = observe(fail)
        self.assertNotIn("private", json.dumps(result))
        self.assertEqual(result["failure_kind"], "TRANSPORT_ERROR")
        self.assertEqual(result["status"], "UNREACHABLE_OR_INVALID")

    def test_rate_limit_retry(self):
        from email.message import Message
        for headers, expected_delay in [
            (["0"], 5), (["30"], 30), (["60"], 60),
            ([], None), (["61"], None), (["-1"], None),
            (["30", "30"], None), (["private"], None),
        ]:
            with self.subTest(headers_count=len(headers), delay=expected_delay):
                waits, calls = [], []
                message = Message()
                for value in headers:
                    message.add_header("Retry-After", value)
                def get():
                    calls.append(True)
                    if len(calls) == 1:
                        raise urllib.error.HTTPError("https://private.invalid", 429,
                                                     "private", message, None)
                    return (200, [ORIGIN], "no-store", {
                        "configured": False, "authority": "none",
                        "provider_access_verified": False, "remaining_process_attempts": 0,
                        "retry_after_seconds": None, "max_input_bytes": 8192,
                        "max_output_tokens": 512, "max_messages": 9})
                report = observe_with_retry(get, waits.append)
                self.assertEqual(waits, [] if expected_delay is None else [expected_delay])
                self.assertEqual(len(calls), 1 if expected_delay is None else 2)
                self.assertFalse(report["inference_performed"])
                self.assertNotIn("private", json.dumps(report))
                if expected_delay is None:
                    self.assertEqual(report["status"], "UNREACHABLE_OR_INVALID")
                else:
                    self.assertEqual(report["initial_http_status"], 429)
                    self.assertTrue(report["status_retry_performed"])
                    self.assertEqual(report["status"], "REACHABLE_DISABLED")

    def test_repeated_rate_limit_stays_failure(self):
        from email.message import Message
        headers = Message()
        headers.add_header("Retry-After", "15")
        calls, waits = [], []
        def get():
            calls.append(True)
            raise urllib.error.HTTPError("https://private.invalid", 429, "private", headers, None)
        report = observe_with_retry(get, waits.append)
        self.assertEqual(len(calls), 2)
        self.assertEqual(waits, [15])
        self.assertEqual(report["status"], "UNREACHABLE_OR_INVALID")
        self.assertEqual(report["http_status"], 429)

    def test_failure_categories(self):
        cases = [
            (TimeoutError("secret"), "TIMEOUT"),
            (urllib.error.URLError(socket.gaierror("secret")), "DNS_ERROR"),
            (urllib.error.URLError(ssl.SSLError("secret")), "TLS_ERROR"),
            (ConnectionResetError("secret"), "CONNECTION_ERROR"),
            (ValueError("secret"), "INVALID_RESPONSE"),
            (urllib.error.URLError("secret"), "TRANSPORT_ERROR"),
            (urllib.error.HTTPError("https://secret.invalid", 503, "secret", {}, None),
             "HTTP_ERROR"),
        ]
        for error, expected in cases:
            with self.subTest(category=expected):
                def fail():
                    raise error
                result = observe(fail)
                self.assertEqual(result["status"], "UNREACHABLE_OR_INVALID")
                self.assertEqual(result["failure_kind"], expected)
                self.assertFalse(result["inference_performed"])
                self.assertFalse(result["provider_access_verified"])
                self.assertNotIn("secret", json.dumps(result))
                if expected == "HTTP_ERROR":
                    self.assertEqual(result["http_status"], 503)
                else:
                    self.assertNotIn("http_status", result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        return 0 if unittest.TextTestRunner().run(
            unittest.defaultTestLoader.loadTestsFromTestCase(Tests)).wasSuccessful() else 1
    report = observe_with_retry()
    print(json.dumps(report, sort_keys=True))
    return 0 if report["status"].startswith("REACHABLE_") else 1


if __name__ == "__main__":
    raise SystemExit(main())
