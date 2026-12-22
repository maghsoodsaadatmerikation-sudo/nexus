#!/usr/bin/env python3
"""Read-only public Studio gateway observation; no inference or credentials."""
import argparse
import json
import re
import time
import urllib.request
import urllib.error
import unittest

GATEWAY = "https://nexus-studio-connections.onrender.com"
ORIGIN = "https://nexus-studio-merikation.onrender.com"
LIMIT = 32768

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def fetch(path):
    if path not in ("/healthz", "/studio-api/status"):
        raise ValueError("unexpected path")
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    req = urllib.request.Request(GATEWAY + path, headers={
        "Origin": ORIGIN, "Accept": "application/json",
        "User-Agent": "NEXUS-public-gateway-readonly/1",
    }, method="GET")
    with opener.open(req, timeout=30) as response:
        body = response.read(LIMIT + 1)
        if len(body) > LIMIT:
            raise ValueError("response limit")
        if response.headers.get_content_type() != "application/json":
            raise ValueError("unexpected response type")
        return response.status, response.headers.get("Access-Control-Allow-Origin"), json.loads(body)

def observe(get=fetch):
    report = {"scope": "public_transport_and_configuration_only",
              "authority": "none", "inference_performed": False,
              "provider_access_verified": False, "quality_verified": False,
              "production_mutation": False}
    for path, key in (("/healthz", "health"), ("/studio-api/status", "model_status")):
        entry = {"valid": False, "cors": False}
        try:
            code, cors, value = get(path)
            entry["http_status"] = code
            entry["cors"] = cors == ORIGIN
            if code == 200 and type(value) is dict:
                if key == "health":
                    entry["valid"] = value == {"status": "ok", "scope": "transport-liveness-only"}
                else:
                    configured = value.get("configured")
                    entry["valid"] = (type(configured) is bool
                        and value.get("authority") == "none"
                        and ((configured and isinstance(value.get("configuration_id"), str)
                              and re.fullmatch(r"[a-f0-9]{64}", value["configuration_id"]) is not None
                              and value.get("reply_receipt_version") == 1)
                             or (configured is False and value.get("configuration_id") is None)))
                    if entry["valid"]:
                        entry["configured"] = configured
        except (OSError, ValueError, TypeError, urllib.error.URLError):
            entry["error"] = "unavailable_or_invalid"
        report[key] = entry
    report["status"] = ("PASS_TRANSPORT_ONLY" if all(
        report[k]["valid"] and report[k]["cors"] for k in ("health", "model_status"))
        else "BLOCKED_TRANSPORT_OR_CORS")
    return report

class ProbeTests(unittest.TestCase):
    def test_configured_not_inference(self):
        def fake(path):
            return 200, ORIGIN, ({"status":"ok","scope":"transport-liveness-only"}
                if path == "/healthz" else {"configured":True,"authority":"none",
                "configuration_id":"a"*64,"reply_receipt_version":1,
                "model":"private fixture name"})
        out = observe(fake)
        self.assertEqual(out["status"],"PASS_TRANSPORT_ONLY")
        self.assertTrue(out["model_status"]["configured"])
        self.assertFalse(out["provider_access_verified"])
        self.assertNotIn("private fixture",json.dumps(out))
    def test_unconfigured_is_distinct_from_unreachable(self):
        def fake(path):
            return 200, ORIGIN, ({"status":"ok","scope":"transport-liveness-only"}
                if path == "/healthz" else {"configured":False,"authority":"none","configuration_id":None})
        out=observe(fake)
        self.assertEqual(out["status"],"PASS_TRANSPORT_ONLY")
        self.assertFalse(out["model_status"]["configured"])
    def test_wrong_origin_rejected(self):
        out=observe(lambda path:(200,"*",{"status":"ok","scope":"transport-liveness-only"}))
        self.assertEqual(out["status"],"BLOCKED_TRANSPORT_OR_CORS")
    def test_unavailable_redacted(self):
        def fake(path):
            raise OSError("sensitive exception")
        out=observe(fake)
        self.assertEqual(out["status"],"BLOCKED_TRANSPORT_OR_CORS")
        self.assertNotIn("sensitive",json.dumps(out))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test",action="store_true")
    args=parser.parse_args()
    if args.self_test:
        suite=unittest.defaultTestLoader.loadTestsFromTestCase(ProbeTests)
        return 0 if unittest.TextTestRunner().run(suite).wasSuccessful() else 1
    for attempt in range(3):
        report=observe()
        if report["status"] == "PASS_TRANSPORT_ONLY":
            break
        if attempt<2:
            time.sleep(3)
    print(json.dumps(report,sort_keys=True))
    return 0 if report["status"]=="PASS_TRANSPORT_ONLY" else 1

if __name__=="__main__":
    raise SystemExit(main())
