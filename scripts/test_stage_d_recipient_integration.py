#!/usr/bin/env python3
"""Synthetic public-recipient integration tests; no production data or secrets."""
import base64
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


def module(filename):
    spec = importlib.util.spec_from_file_location(filename, Path(__file__).with_name(filename + ".py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


escrow = module("stage-d-encrypted-escrow")
anchor = module("stage-d-run-log-anchor")
retrieval = module("verify-stage-d-uploaded-artifact")
OLD = "legacy-20261111"
NEW = "candidate-20261212"
SHA = "a" * 40


class IntegrationTests(unittest.TestCase):
    def exercise(self, recipient):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            evidence = root / "synthetic"
            output = root / "ciphertext"
            evidence.mkdir()
            output.mkdir()
            for filename in escrow.EVIDENCE:
                (evidence / filename).write_text('{"synthetic":true}\n')
            digest = hashlib.sha256((evidence / escrow.EVIDENCE[0]).read_bytes()).hexdigest()
            pin = escrow.RECIPIENTS[recipient][1]
            other = escrow.RECIPIENTS[OLD if recipient == NEW else NEW][1]
            with patch.object(escrow, "validate_capture", return_value=(evidence, digest)):
                self.assertEqual(escrow.create_escrow(evidence, output,
                    recipient_id=recipient, expected_pin=pin), 0)
            env = dict(GITHUB_ACTIONS="true", GITHUB_EVENT_NAME="workflow_dispatch",
                       GITHUB_REF="refs/heads/main", GITHUB_REPOSITORY=anchor.REPO,
                       GITHUB_WORKFLOW_REF=anchor.WORKFLOW_REF, GITHUB_SHA=SHA,
                       GITHUB_RUN_ID="123", GITHUB_RUN_ATTEMPT="1")
            record = anchor.make_anchor(output, env, expected_pin=pin)
            self.assertEqual(record["recipient_cert_sha256"], pin)
            line = anchor.PREFIX + json.dumps(record)
            encoded = base64.b64encode(line.encode()).decode()
            result = retrieval.verify_retrieval(output, encoded, "123", "1", SHA, "456",
                                               expected_pin=pin)
            self.assertEqual(result["status"], "INDEPENDENT_RUNNER_CIPHERTEXT_BYTES_MATCH")
            self.assertFalse(result["ciphertext_decrypted"])
            self.assertFalse(result["independent_production_backup"])
            with self.assertRaises(ValueError):
                anchor.make_anchor(output, env, expected_pin=other)
            with self.assertRaises(ValueError):
                retrieval.verify_retrieval(output, encoded, "123", "1", SHA, "456",
                                           expected_pin=other)
            with self.assertRaises(ValueError):
                anchor.make_anchor(output, env, expected_pin="0" * 64)
            if recipient == NEW:
                with self.assertRaises(ValueError):
                    retrieval.verify_retrieval(output, encoded, "123", "1", SHA, "456")
            else:
                self.assertEqual(anchor.make_anchor(output, env), record)
            record["recipient_cert_sha256"] = other
            with self.assertRaises(ValueError):
                anchor.verify(output, anchor.PREFIX + json.dumps(record), 123, 1, SHA,
                              expected_pin=pin)

    def test_legacy_and_historical_default(self):
        self.exercise(OLD)

    def test_candidate_requires_explicit_matching_policy(self):
        self.exercise(NEW)


if __name__ == "__main__":
    unittest.main()
