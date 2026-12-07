# NEXUS Operational Readiness Controller

## Purpose

A small, read-only, fail-closed evaluator for operational evidence. It does not
deploy, restart, modify Railway, read provider credentials, access production
volumes, or authorize a release. It reports whether a supplied evidence packet
meets the minimum declared checks.

## Run locally

```bash
python scripts/nexus-readiness.py --evidence /path/to/evidence.json
```

Exit codes: `0` = evidence packet satisfies this policy; `1` = blocked;
`2` = evidence file cannot be read or parsed.

## Evidence contract

The JSON packet must use schema `nexus.operational-readiness.v1` and include:

- An offset-aware `observed_at` timestamp no more than 24 hours old.
- Candidate and runtime commit SHA-1 identifiers containing exactly 40
  lowercase hexadecimal characters, plus matching lowercase source-tree
  SHA-256 digests.
- Passing, individually referenced evidence for source identity, runtime
  identity, service health, storage health, backup integrity, and restore drill.
- `backup_integrity.offsite=true`.
- `restore_drill.isolated_restore_verified=true`.
- Explicit `production_mutation_performed=false`.

Evidence references are provenance labels, not cryptographic verification.
The evaluator validates structure, declared values, freshness, and consistency;
it cannot independently authenticate provider observations or prove that a
backup is decryptable. Those checks must be performed by the operator and
their evidence retained independently.

## Safety boundary

- No credentials or secrets belong in the evidence packet.
- Do not use synthetic CI evidence as proof of production readiness.
- A READY result is necessary evidence for a later human review, never release
  authorization or permission to mutate production.
- Any missing, stale, inconsistent, or non-passing evidence produces BLOCKED.
- The controller is deliberately independent of the existing deployment and
  release workflows.

## Validation

The workflow runs deterministic standard-library unit tests, including
runtime drift, stale evidence, missing restore proof, malformed commit
identifiers, and missing or non-string provenance references.
It does not contact production services or perform a deployment.
