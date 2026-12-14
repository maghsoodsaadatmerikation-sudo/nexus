# MERIKATION AI public source recovery

## Pre-deployment recovery target observed on 14 December 2026

Render reported static service `srv-dbrjurc9v7es73cqe0v0` live on `0a19fc2a2e4f184d908cbbaa6c329b21fc56ebb2` with deploy `dep-dcft6bgm7kps73fhjvr0`. The fallback workflow checks all 19 assets against this revision. Preserve older source and deployment pairs for historical archive verification. The ZIP covers public client code only. Provider rollback, private data recovery and the gateway require separate verification.

## Historical pin — 9 December 2026

Read-only Render inspection confirms the same workspace `tea-dabhioe10ojc73acbs8g`, static service `srv-dbrjurc9v7es73cqe0v0`, repo and `main` branch, AutoDeploy off, build `python3 scripts/build-studio-static.py --check` and publish directory `public/studio`. The current live deploy is `dep-dc9s1pp7lnhs739jq91g` at source `669fea000732e2e33e94776b085d08c462eefaa1`, completed 5 December at 07:44:58 UTC. The workflow now pins that revision and deploy ID with the same 19-file inventory; the 3 December snapshot remains accepted for historical verification only. The new HTTPS parity and restore drill must succeed before claiming a fresh recovery archive. Provider rollback eligibility and owner authorization remain unverified. No deployment was performed. The dated section below is retained as historical evidence, not the current pin.

## Read-only Render metadata — 4 December 2026

The owner-confirmed Render workspace \`My Workspace\` (\`tea-dabhioe10ojc73acbs8g\`) reported:

| Verified provider metadata | Observation |
|---|---|
| Static service | \`nexus-studio-merikation\`, \`srv-dbrjurc9v7es73cqe0v0\` |
| Public origin | \`https://nexus-studio-merikation.onrender.com/\` |
| **Live deploy** | \`dep-dc8kj26q1p3s738ddmcg\`, status \`live\` |
| **Live source Git commit** | \`8a9780d2727b095da3c3662ccb284badd5d2c6d3\` |
| Render deployed time | 3 December 2026, finished 10:51:11 UTC |
| Branch and repo | \`main\`, \`maghsoodsaadatmerikation-sudo/nexus\` |
| Build / publish | \`python3 scripts/build-studio-static.py --check\`, \`public/studio\` |
| Studio AutoDeploy | **OFF**, as reported in the connected Render service settings |
| Immediately preceding deploy | \`dep-dc80vh3m8hqs73dsc3h0\`, source \`9af7c2f544426ce8f7e9f98c2abcb0b0c5045d4f\`, status \`deactivated\` |

The older snapshot \`8b5da6a192e6be68283282afcb2ac9b5d0fdcd91\`, deploy \`dep-dbvvvil9fdbs73c6qb80\`, was **already deactivated** when checked. It was used by the previous 13-file/nine-HTTPS-path fallback workflow and **must not** be described as a snapshot of the currently live Studio site.

The independently observed Git \`main\` branch points to a different revision than the live Studio source; Studio AutoDeploy is disabled. The separate Render web service called \`nexus\` was also reported with **AutoDeploy OFF** on 4 December 2026; recheck both service settings before any production change.

**Important separation of evidence:** the provider API attests deploy metadata at the time of the read-only query. The following GitHub workflow independently tests public HTTPS bytes. It does **not** re-query Render deploy metadata; a matching website does not prove the provider still reports the same deploy ID later. Both observations can become stale.

## Complete read-only current-live source snapshot

The [Current-Live Complete Public Source Fallback workflow](https://github.com/maghsoodsaadatmerikation-sudo/nexus/actions/workflows/studio-live-source-fallback.yml) checks out two revisions without persistent credentials:

1. The exact candidate tool source (\`github.sha\`) containing the tested verification code.
2. The independently observed live Render Git revision \`8a9780d2727b095da3c3662ccb284badd5d2c6d3\` with exactly **19** reviewed \`public/studio/\` files.

It rejects any unlisted private file, symlink, missing module or over-limit asset and verifies that the old source's \`service-worker.js\` pins its own HTML hash. It then performs **19 real read-only GETs** at the fixed public HTTPS origin (the original 13 files, four bundled PDF module/license files the pinned astronomy module and the chat composer module). Strict MIME checks, redirects disabled, response byte bounds and PNG RGBA pixel equality prevent wrong-endpoint responses or reencoded icon containers from misleading the source match.

All HTML, JavaScript, model metadata, PDF workers/modules and license files must match source **byte-for-byte**. Only the two PNG icons may be \`PIXEL_MATCH\`, meaning their decoded RGBA pixels match despite a different PNG container. If **any** source file is unavailable, altered or incorrectly typed, the source archive is not published. A successful report proves source **parity at observation time**, not user acceptance or Render deploy identity.

On successful completion GitHub Actions retains for 30 days:
- \`nexus-studio-previous-live-source.zip\` — deterministic, SHA-bound ZIP with exactly 19 reviewed public source files; the legacy filename is retained for continuity
- \`nexus-studio-previous-live-source.zip.sha256\` — archive SHA-256 sidecar
- \`nexus-studio-previous-live-witness.json\` — source-commit/deploy-at-snapshot identifiers and 19 path status codes

The archive does **not** include user conversations, encrypted vaults, saved drafts, private environment variables, provider API keys, real model weights, Render service state or Railway Stage D volumes. It does not perform a deploy, a rollback or a recovery of browser IndexedDB storage.

The verifier and restore drill still accept the previously reviewed 17-file package and the previously allowlisted 18-file packages, including the immediately preceding 2 December deployment under their original source and deploy IDs.

## Disposable ZIP-to-browser restore drill (no Render mutation)

The fallback workflow also proves that the archived source can be **reconstituted into an entirely new, private temporary directory**, rather than relying on the already checked-out live Git source:

1. `scripts/studio-source-restore-drill.py` verifies the 19-file ZIP, its SHA-256 and the exact source manifest. It extracts only reviewed member names using exclusive file creation, never `extractall`, and rechecks every restored byte, MIME-independent SHA and the offline service-worker's HTML pin. It refuses changed PDF workers, extra/private files, symlinks, stale source SHA and existing output directories.
2. The workflow copies the browser acceptance **test code from the pinned historical Git commit** into the restored temporary source tree, not the original historical `public/studio` checkout. It launches disposable **real Chromium** over a loopback HTTP server to exercise the historical app, its encrypted synthetic browser state, offline navigation and corrupt-cache fail-closed behavior. No owner data or model-provider endpoint is used.
3. It retains `nexus-studio-restore-drill.json` and `nexus-studio-restore-browser.json` alongside the source-only ZIP, checksum and original live-source witness in one read-only Actions artifact.

**Meaning of success:** exact historical public source was rebuilt from the archived ZIP and ran its version-matched Chromium acceptance on a local temporary server. This is evidence that **source-level recovery is technically practicable**; it is **not** proof that Render retained the provider build artifact, that instant rollback will be offered in the Dashboard, that this workflow actually restored production or that user-encrypted IndexedDB archives survived a real deployment.

## Required checks before a subsequent authorized promotion

1. Re-read the static Render service and current deploy ID before promotion. **If either differs from this dated snapshot, stop and create a new exact-revision recovery witness.** The workflow's static pin intentionally does not silently follow later deploys.
2. Keep the successful GitHub ZIP, checksum and witness accessible outside any transient runner before publishing a newer site. Re-verify hashes and file count.
3. In the [Render Studio dashboard](https://dashboard.render.com/static/srv-dbrjurc9v7es73cqe0v0), check whether the prior successful deployment is *actually eligible* for Render's rollback action. The Render connector here can read deploy records but **does not expose proof of retained build artifacts or a rollback operation**. A deploy record with status \`deactivated\` does not prove Rollback is presently available.
4. Obtain separate service-specific owner permission before doing anything mutating. The connected Render \`trigger_deploy\` action does not pin a source SHA; a newer \`main\` commit could be deployed unintentionally. Use an independently reviewed exact-source deployment procedure, not an unbounded latest-branch command.
5. After deployment, require fresh public-source, real Chromium offline/encrypted-vault acceptance, Android owner-device QA and appropriate provider/cost safety checks. Independently record the new deploy ID and service settings.
6. If verification fails, a human operator can initiate a **separately authorized** rollback only if the Render Dashboard currently offers a retained build-artifact rollback. Otherwise a separate source-based restoration process may be evaluated; this ZIP is **not** an immediately deployable or guaranteed zero-downtime rollback.

## Explicit safety limits

- Passing this fixed-source workflow is **a recovery-source snapshot**, not production release permission.
- No Render or Railway tokens are made available to CI; no paid provider request or new paid service is created.
- A source ZIP cannot recover private browser data, prove actual model quality or confirm an old Render build artifact is retained.
- Existing releases may change while GitHub Actions runs. Repeat the read-only provider metadata and HTTPS observations immediately before a separately authorized deployment.
- Do not disable or modify AutoDeploy for the separate \`nexus\` web service without an explicit owner decision.
