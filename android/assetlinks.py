#!/usr/bin/env python3
"""Generate or check the public association for Studio’s Android app."""

import argparse
import json
from pathlib import Path
import re
import sys
from urllib.error import URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener


PACKAGE_NAME = "com.merikation.nexus.studio"
ASSET_LINKS_URL = "https://nexus-studio-merikation.onrender.com/.well-known/assetlinks.json"
RELATION = "delegate_permission/common.handle_all_urls"
MAX_BYTES = 65536
FINGERPRINT = re.compile(r"(?:[0-9A-Fa-f]{2}:){31}[0-9A-Fa-f]{2}")


def sha256_fingerprint(value):
    if not FINGERPRINT.fullmatch(value):
        raise argparse.ArgumentTypeError("expected 32 colon-separated hexadecimal SHA-256 bytes")
    return value.upper()


def public_fingerprints(statements):
    if not isinstance(statements, list):
        raise ValueError("expected a JSON array of statements")
    fingerprints = set()
    for statement in statements:
        if not isinstance(statement, dict) or set(statement) != {"relation", "target"}:
            raise ValueError("only direct Studio association statements are allowed")
        target = statement.get("target")
        if (not isinstance(target, dict)
            or set(target) != {"namespace", "package_name", "sha256_cert_fingerprints"}
            or target.get("package_name") != PACKAGE_NAME):
            raise ValueError("association must target only the Studio Android package")
        relation = statement.get("relation")
        if target.get("namespace") != "android_app" or relation != [RELATION]:
            raise ValueError("Studio statement must delegate only URL handling to the Android app")
        values = target.get("sha256_cert_fingerprints")
        if not isinstance(values, list) or not values:
            raise ValueError("Studio statement is missing certificates")
        for value in values:
            if not isinstance(value, str) or not FINGERPRINT.fullmatch(value):
                raise ValueError("Studio statement contains an invalid certificate fingerprint")
            fingerprints.add(value.upper())
    return fingerprints


def unique_json_object(pairs):
    fields = {}
    for key, value in pairs:
        if key in fields:
            raise ValueError("association document contains a duplicate JSON key")
        fields[key] = value
    return fields


def check_document(raw, fingerprints):
    if len(raw) > MAX_BYTES:
        raise ValueError("association document exceeds the size limit")
    statements = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_json_object)
    if public_fingerprints(statements) != set(fingerprints):
        raise ValueError("Studio certificates differ from the approved fingerprints")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        return None


def check_public(fingerprints, opener=None):
    request = Request(ASSET_LINKS_URL, headers={"Accept": "application/json"})
    opener = opener or build_opener(NoRedirect())
    with opener.open(request, timeout=12) as response:
        if response.status != 200 or response.geturl() != ASSET_LINKS_URL:
            raise ValueError("association must return HTTP 200 at the exact public URL")
        if response.headers.get_content_type() != "application/json":
            raise ValueError("association must serve application/json")
        raw = response.read(MAX_BYTES + 1)
    check_document(raw, fingerprints)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check-public", action="store_true", help="verify the live HTTPS association")
    mode.add_argument("--check-local", type=Path, metavar="FILE",
                      help="verify a proposed association file without network access")
    parser.add_argument("fingerprints", nargs="+", type=sha256_fingerprint)
    arguments = parser.parse_args()
    if arguments.check_public or arguments.check_local is not None:
        try:
            if arguments.check_public:
                check_public(arguments.fingerprints)
            else:
                with arguments.check_local.open("rb") as document:
                    check_document(document.read(MAX_BYTES + 1), arguments.fingerprints)
        except (URLError, OSError, ValueError) as error:
            print(f"Android association blocked: {error}", file=sys.stderr)
            return 1
        print(f"Android association verified for {PACKAGE_NAME}")
        return 0

    statement = {
        "relation": [RELATION],
        "target": {
            "namespace": "android_app",
            "package_name": PACKAGE_NAME,
            "sha256_cert_fingerprints": list(dict.fromkeys(arguments.fingerprints)),
        },
    }
    print(json.dumps([statement], indent=2))


if __name__ == "__main__":
    sys.exit(main())
