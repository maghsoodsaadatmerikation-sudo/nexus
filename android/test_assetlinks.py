"""Digital Asset Links verification fixtures using synthetic certificates."""
from email.message import Message
from io import BytesIO
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

import assetlinks

APP_CERT = ":".join(["AB"] * 32)
OTHER_CERT = ":".join(["CD"] * 32)


def statement(fingerprints, package=assetlinks.PACKAGE_NAME):
    return {
        "relation": [assetlinks.RELATION],
        "target": {
            "namespace": "android_app",
            "package_name": package,
            "sha256_cert_fingerprints": fingerprints,
        },
    }


class Response(BytesIO):
    def __init__(self, payload, status=200, mime="application/json", url=assetlinks.ASSET_LINKS_URL):
        super().__init__(payload)
        self.status = status
        self.url = url
        self.headers = Message()
        self.headers["Content-Type"] = mime

    def geturl(self):
        return self.url


class Opener:
    def __init__(self, response):
        self.response = response

    def open(self, request, timeout):
        assert request.full_url == assetlinks.ASSET_LINKS_URL
        assert timeout > 0
        return self.response


class AssociationTests(unittest.TestCase):
    def check(self, statements, **kwargs):
        return assetlinks.check_public([APP_CERT], Opener(Response(json.dumps(statements).encode(), **kwargs)))

    def test_matches_only_the_studio_certificate(self):
        self.check([statement([APP_CERT.lower()])])

    def test_rejects_additional_targets_and_indirect_statements(self):
        for extra in (statement([OTHER_CERT], "other.app"),
                      statement([APP_CERT], assetlinks.PACKAGE_NAME + ".debug"),
                      {"include": "https://example.invalid/assetlinks.json"}):
            with self.subTest(extra=extra), self.assertRaises(ValueError):
                self.check([statement([APP_CERT]), extra])

    def test_accepts_separate_direct_studio_statements_for_approved_certificates(self):
        raw = json.dumps([statement([APP_CERT]), statement([OTHER_CERT])]).encode()
        assetlinks.check_document(raw, [APP_CERT, OTHER_CERT])

    def test_rejects_missing_wrong_or_additional_studio_certificates(self):
        for statements in ([], [statement([OTHER_CERT])], [statement([APP_CERT, OTHER_CERT])],
                           [statement([APP_CERT], "com.merikation.nexus.studio.debug")],
                           [statement(["not-a-fingerprint"])]):
            with self.subTest(statements=statements), self.assertRaises(ValueError):
                self.check(statements)

    def test_requires_exact_https_response(self):
        for kwargs in ({"status": 302}, {"mime": "text/html"}, {"url": "https://example.invalid/"}):
            with self.subTest(kwargs=kwargs), self.assertRaises(ValueError):
                self.check([statement([APP_CERT])], **kwargs)

    def test_rejects_large_and_malformed_documents(self):
        for raw in (b"x" * (assetlinks.MAX_BYTES + 1), b"{}", b"\xff"):
            with self.subTest(length=len(raw)), self.assertRaises(ValueError):
                assetlinks.check_public([APP_CERT], Opener(Response(raw)))

    def test_matches_relation_as_a_list(self):
        existing = statement([APP_CERT])
        existing["relation"] = assetlinks.RELATION
        with self.assertRaises(ValueError):
            self.check([existing])

    def test_rejects_unexpected_delegation_to_the_studio_app(self):
        existing = statement([APP_CERT])
        existing["relation"].append("delegate_permission/common.get_login_creds")
        with self.assertRaises(ValueError):
            self.check([existing])

    def test_rejects_ambiguous_duplicate_json_keys(self):
        document = json.dumps([statement([APP_CERT])])
        raw = document.replace('"package_name":', '"package_name": "other.app", "package_name":').encode()
        with self.assertRaises(ValueError):
            assetlinks.check_public([APP_CERT], Opener(Response(raw)))

    def test_local_cli_checks_the_same_document_before_upload(self):
        command = [sys.executable, str(Path(assetlinks.__file__))]
        generated = subprocess.check_output([*command, APP_CERT, OTHER_CERT], timeout=5)
        with TemporaryDirectory() as directory:
            path = Path(directory) / "assetlinks.json"
            path.write_bytes(generated)
            for expected, exit_code in (([APP_CERT, OTHER_CERT], 0), ([APP_CERT], 1)):
                result = subprocess.run([*command, "--check-local", str(path), *expected],
                                        capture_output=True, text=True, timeout=5)
                self.assertEqual(result.returncode, exit_code, result.stderr)


if __name__ == "__main__":
    unittest.main()
