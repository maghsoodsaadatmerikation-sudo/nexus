#!/usr/bin/env python3
"""Stage D recipient preflight only. No provider access or activation.

The expected recipient must be supplied by a trusted capture policy, never
inferred from a receipt or selected by falling back after a mismatch.
"""
import argparse
import hashlib
from pathlib import Path
import ssl
import sys
from types import MappingProxyType

KEYS = Path(__file__).resolve().parent.parent / "docs" / "keys"
RECIPIENTS = MappingProxyType({
    "legacy-20261111": (
        "stage-d-recovery-public-cert.pem",
        "b27cc7a84e333fce78f790dce20335258b11e724bac1a91b3b7c886ac3812091",
        "115f90b142c8da53c255f226f7dd6db7777f881da7680062cc8e80fa2c58578e",
    ),
    "candidate-20261212": (
        "stage-d-recovery-public-cert-candidate-20261212.pem",
        "b3609fcf12be61c528c662bedc51601c159d3104e5144578c50ac597195ef5be",
        "8bca8944e37758a48934086955fa8d86d901c91073e434639acdf30d790ffeea",
    ),
})


class RecipientBlocked(ValueError):
    pass


def pinned_recipient(recipient_id, expected_pem_sha256, pem):
    """Return exact verified public bytes, never a private key or mutable path."""
    if type(recipient_id) is not str or recipient_id not in RECIPIENTS:
        raise RecipientBlocked("unknown recipient")
    _, pem_pin, der_pin = RECIPIENTS[recipient_id]
    if type(expected_pem_sha256) is not str or expected_pem_sha256 != pem_pin:
        raise RecipientBlocked("capture policy recipient mismatch")
    if type(pem) is not bytes or hashlib.sha256(pem).hexdigest() != pem_pin:
        raise RecipientBlocked("recipient PEM mismatch")
    try:
        der = ssl.PEM_cert_to_DER_cert(pem.decode("ascii"))
    except (ValueError, UnicodeError) as exc:
        raise RecipientBlocked("invalid recipient encoding") from exc
    if hashlib.sha256(der).hexdigest() != der_pin:
        raise RecipientBlocked("recipient DER mismatch")
    return pem


def load_recipient(recipient_id, expected_pem_sha256):
    if type(recipient_id) is not str or recipient_id not in RECIPIENTS:
        raise RecipientBlocked("unknown recipient")
    path = KEYS / RECIPIENTS[recipient_id][0]
    if path.is_symlink() or not path.is_file():
        raise RecipientBlocked("untrusted recipient path")
    with path.open("rb") as stream:
        pem = stream.read(8193)
    if len(pem) > 8192:
        raise RecipientBlocked("oversized recipient")
    return pinned_recipient(recipient_id, expected_pem_sha256, pem)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--recipient", required=True, choices=RECIPIENTS)
    parser.add_argument("--expected-pem-sha256", required=True)
    args = parser.parse_args()
    try:
        load_recipient(args.recipient, args.expected_pem_sha256)
    except (OSError, ValueError):
        print("RECIPIENT PREFLIGHT: BLOCKED", file=sys.stderr)
        return 1
    print("RECIPIENT PREFLIGHT: PASS (public pin match only; no activation)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
