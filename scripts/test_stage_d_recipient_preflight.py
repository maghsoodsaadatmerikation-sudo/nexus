#!/usr/bin/env python3
"""Public certificate tests; no production data, credentials or provider calls."""
import unittest
from unittest.mock import patch
from pathlib import Path
import tempfile
import stage_d_recipient_preflight as preflight

OLD = "legacy-20261111"
NEW = "candidate-20261212"


class RecipientTests(unittest.TestCase):
    def setUp(self):
        self.old = preflight.load_recipient(OLD, preflight.RECIPIENTS[OLD][1])
        self.new = preflight.load_recipient(NEW, preflight.RECIPIENTS[NEW][1])

    def test_exact_pins(self):
        for recipient, pem in ((OLD, self.old), (NEW, self.new)):
            self.assertEqual(preflight.pinned_recipient(
                recipient, preflight.RECIPIENTS[recipient][1], pem), pem)

    def test_no_unknown_recipient(self):
        for name in ("", "auto", "../legacy", None, []):
            with self.subTest(name=name), self.assertRaises(preflight.RecipientBlocked):
                preflight.pinned_recipient(name, preflight.RECIPIENTS[OLD][1], self.old)

    def test_wrong_expected_policy_pin(self):
        for pin in ("", None, "0" * 64, preflight.RECIPIENTS[OLD][1]):
            with self.subTest(pin=pin), self.assertRaises(preflight.RecipientBlocked):
                preflight.pinned_recipient(NEW, pin, self.new)

    def test_cross_recipient_rejected_in_both_directions(self):
        for recipient, pem in ((OLD, self.new), (NEW, self.old)):
            with self.subTest(recipient=recipient), self.assertRaises(preflight.RecipientBlocked):
                preflight.pinned_recipient(recipient, preflight.RECIPIENTS[recipient][1], pem)

    def test_modified_pem_rejected(self):
        for pem in (self.new + b"\n", self.new[:-1], b"not a certificate"):
            with self.subTest(length=len(pem)), self.assertRaises(preflight.RecipientBlocked):
                preflight.pinned_recipient(NEW, preflight.RECIPIENTS[NEW][1], pem)

    def test_symlink_rejected_even_with_correct_bytes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            target = root / "valid.pem"
            target.write_bytes(self.new)
            (root / preflight.RECIPIENTS[NEW][0]).symlink_to(target)
            with patch.object(preflight, "KEYS", root), self.assertRaises(preflight.RecipientBlocked):
                preflight.load_recipient(NEW, preflight.RECIPIENTS[NEW][1])

    def test_missing_and_oversized_rejected(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(preflight, "KEYS", Path(tmp)):
            with self.assertRaises(preflight.RecipientBlocked):
                preflight.load_recipient(NEW, preflight.RECIPIENTS[NEW][1])
            (Path(tmp) / preflight.RECIPIENTS[NEW][0]).write_bytes(b"x" * 8193)
            with self.assertRaises(preflight.RecipientBlocked):
                preflight.load_recipient(NEW, preflight.RECIPIENTS[NEW][1])


if __name__ == "__main__":
    unittest.main()
