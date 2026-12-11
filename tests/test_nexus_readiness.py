import importlib.util
import unittest
from datetime import datetime, timezone
from pathlib import Path

MODULE_PATH = Path(__file__).resolve().parents[1] / "scripts" / "nexus-readiness.py"
spec = importlib.util.spec_from_file_location("nexus_readiness", MODULE_PATH)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def good_evidence():
    sha = "a" * 40
    digest = "b" * 64
    checks = {
        name: {"status": "pass", "evidence_ref": f"evidence/{name}.json"}
        for name in module.REQUIRED_CHECKS
    }
    checks["backup_integrity"]["offsite"] = True
    checks["restore_drill"]["isolated_restore_verified"] = True
    return {
        "schema": module.SCHEMA,
        "observed_at": "2026-12-07T12:00:00Z",
        "candidate": {"source_sha": sha, "source_tree_sha256": digest},
        "runtime": {"source_sha": sha, "source_tree_sha256": digest},
        "checks": checks,
        "production_mutation_performed": False,
    }


class ReadinessTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 7, 12, 5, tzinfo=timezone.utc)

    def test_complete_fresh_evidence_is_ready(self):
        result = module.evaluate(good_evidence(), self.now)
        self.assertEqual(result["decision"], "READY")
        self.assertEqual(result["blockers"], [])

    def test_runtime_drift_blocks(self):
        evidence = good_evidence()
        evidence["runtime"]["source_sha"] = "c" * 40
        result = module.evaluate(evidence, self.now)
        self.assertEqual(result["decision"], "BLOCKED")
        self.assertTrue(any("does not match" in item for item in result["blockers"]))

    def test_missing_restore_proof_blocks(self):
        evidence = good_evidence()
        evidence["checks"]["restore_drill"]["isolated_restore_verified"] = False
        result = module.evaluate(evidence, self.now)
        self.assertEqual(result["decision"], "BLOCKED")

    def test_stale_evidence_blocks(self):
        evidence = good_evidence()
        evidence["observed_at"] = "2026-12-05T00:00:00Z"
        result = module.evaluate(evidence, self.now)
        self.assertEqual(result["decision"], "BLOCKED")

    def test_missing_evidence_reference_blocks(self):
        evidence = good_evidence()
        evidence["checks"]["service_health"]["evidence_ref"] = ""
        result = module.evaluate(evidence, self.now)
        self.assertEqual(result["decision"], "BLOCKED")

    def test_unknown_or_missing_mutation_attestation_blocks(self):
        evidence = good_evidence()
        del evidence["production_mutation_performed"]
        result = module.evaluate(evidence, self.now)
        self.assertEqual(result["decision"], "BLOCKED")

    def test_non_hex_commit_sha_blocks(self):
        evidence = good_evidence()
        evidence["candidate"]["source_sha"] = "g" * 40
        result = module.evaluate(evidence, self.now)
        self.assertEqual(result["decision"], "BLOCKED")
        self.assertTrue(any("lowercase hexadecimal" in item for item in result["blockers"]))

    def test_non_string_evidence_reference_blocks(self):
        evidence = good_evidence()
        evidence["checks"]["service_health"]["evidence_ref"] = 123
        result = module.evaluate(evidence, self.now)
        self.assertEqual(result["decision"], "BLOCKED")
        self.assertTrue(any("invalid evidence_ref" in item for item in result["blockers"]))

    def test_non_object_input_blocks(self):
        result = module.evaluate([], self.now)
        self.assertEqual(result["decision"], "BLOCKED")


if __name__ == "__main__":
    unittest.main()
