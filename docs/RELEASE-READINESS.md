# NEXUS — Release Readiness Contract

**Review date:** 2026-12-07  
**Status:** Release candidate preparation; **not a production-release authorization**.  
**Scope:** Consolidate existing product surfaces and define one evidence-based go/no-go path without adding paid infrastructure or weakening the constitutional boundary.

## 1. Product definition

NEXUS is one human-directed assistant with a simple chat-first entry point. Its purpose is to help people converse, write, research, analyze supplied information and use tools while keeping evidence, uncertainty, machine analysis and human judgment distinct.

> NEXUS may assist judgment; NEXUS must not own judgment.

The constitutional invariant is **A_out <= A_in**. A model response is machine output, not verified truth, human approval or authorization to execute an action.

## 2. Canonical product surfaces

| Surface | Role | Release treatment |
| --- | --- | --- |
| NEXUS Studio | Primary user-facing chat and workspace | Primary product candidate; publish only after exact-source public acceptance |
| Static/offline pilot | No-account, local browser decision workspace | Separate offline product; do not describe it as the authenticated online assistant |
| Rust gateway / constitutional core | Authenticated request boundary and policy-enforced execution infrastructure | Separate protected service; do not imply that a static page is connected to it |
| Local labs (writing, files, analysis, research, code, charts, music and voice) | Optional tools inside Studio | Discoverable on demand; document limits and keep advanced panels out of the default chat view |
| Optional model bridge | Reviewed, server-configured model requests | Disabled/unavailable until a real provider is configured and an end-to-end live acceptance test passes |

These are related components, not interchangeable deployments. A successful test or deployment of one surface does not certify another.

## 3. Default user journey

1. Open NEXUS and land in Chat.
2. Start a conversation or create a project with concise first-run guidance.
3. Use Projects to organize work; use Tools only when needed.
4. Review the exact context and destination before any external model request.
5. See whether a reply came from a local deterministic guide, an on-device model, or a remote provider. Never label a non-generative guide as AI generation.
6. Save or export only through an explicit user action. Show unsaved state and preserve the encrypted-backup path.
7. Keep machine analysis separate from registered human judgment.

Navigation must not mutate workspace state. Tool handoff must be explicit and reversible. A missing provider must produce a clear unavailable state, not a fabricated answer or silent downgrade.

## 4. Release blockers observed on 2026-12-07

### P0 — Live generative chat is not accepted

The latest recorded NEXUS Private Free Chat Probe run (ID 47576125074, candidate commit 669fea000732e2e33e94776b085d08c462eefaa1) installed the locked dependencies successfully, then received HTTP 429 from the selected free provider. The result was SAMPLE_PROVIDER_RATE_LIMITED; zero-cost behavior and remaining free-request capacity were not verified.

**Interpretation:** CI setup passed; live model acceptance failed. This is a provider availability/rate-limit result, not evidence that the application code or dependency installation failed. Do not claim that free generative chat is working until a new authorized probe returns a real response and its cost/usage assertions pass. Do not repeatedly retry a rate-limited provider or expose provider credentials in logs.

### Public Studio observation recorded — 2026-12-06

The read-only `NEXUS Studio Static Source Release Candidate` workflow (run `47700788501`) completed successfully for the PR merge-tree SHA `27a3e2b45d55951fbc0a42c837b2b8be2754eeeb`, which combines the current `main` base `669fea000732e2e33e94776b085d08c462eefaa1` and documentation-only candidate head `812fd9be5d0257572f0c76d04bbbe15c5af1e16f`. It built and verified the source-bound ZIP, passed disposable real-Chromium/offline checks, and observed all 19 reviewed public HTTPS assets as `SOURCE_MATCH_ONLY` (19/19). The resulting decision was `HOLD_PROVIDER_RECOVERY_AND_OWNER_EVIDENCE`, with `ready_to_promote=false`, `authority=none`, and no deployment attempted. The retained artifact is `nexus-studio-static-review-candidate` (artifact ID `16009073037`, SHA-256 `c2cbf2df02fe097a92c640280fa6d5e75907647ff2b96a2fe2e6583fb08c13bf`).

Live Render independently reports the current public deploy `dep-dc9s1pp7lnhs739jq91g` as `live`, sourced from base commit `669fea000732e2e33e94776b085d08c462eefaa1`. Since the PR change is documentation-only and the 19 public assets match the candidate merge tree, this is source-content parity evidence—not evidence that the documentation commit itself was deployed, nor proof that a rollback artifact is currently restorable. The preceding deploy `dep-dc9bp0mtlv9c73ennq4g` is listed as `deactivated`; the connected inspection did not establish that Render can restore it. Keep rollback readiness and owner approval as explicit blockers.

### P0 — Public Studio source promotion is unverified

The Studio static Render service has AutoDeploy disabled. Merging source does not publish it. The exact candidate must be built, independently compared against all 19 reviewed public HTTPS assets, and accepted by the public Chromium/offline workflow. The existing public deployment is pinned to `669fea000732e2e33e94776b085d08c462eefaa1`; it is not presumed to contain any later candidate.

**Live Render configuration verified (2026-12-07):** in the existing `My Workspace`, the Static Site `nexus-studio-merikation` (`srv-dbrjurc9v7es73cqe0v0`) is connected to this repository's `main` branch, with build command `python3 scripts/build-studio-static.py --check`, publish directory `public/studio`, and AutoDeploy disabled. Its latest live deploy is `dep-dc9s1pp7lnhs739jq91g`, pinned to source commit `669fea000732e2e33e94776b085d08c462eefaa1` (deployed 2026-12-05). This confirms provider configuration and deploy metadata, not current public asset bytes, rollback artifact availability, or permission to promote. The static service is intentionally not declared in the committed `render.yaml`, which currently describes the separate Docker-based `nexus-durable-stage-d` service.

### P0 — Exact release candidate and evidence must agree

Every release report must name one immutable commit SHA. Source tests, deterministic package checks, public asset identity, browser acceptance and deployment evidence must refer to that same SHA. A green workflow on a different commit is not release evidence.

### P1 — Mobile field acceptance remains distinct

Chromium acceptance is not a physical Android accessibility, installation, audio or retention test. Keep hardware acceptance explicitly pending unless a real device witness is recorded.

### P1 — Rust Stage D is a separate release track

The v2.5.0 seal certifies its stated transport-authentication boundary only. Later single-host and provider-deployment work must pass its own exact-commit readiness, persistence/recovery, runtime identity and rollback evidence. Do not use the historical v2.5.0 seal as blanket certification of current Stage D deployment.

### Live Railway Stage D observation — 2026-12-07 (read-only)

A fresh read-only inspection of the connected Railway project confirms that Stage D is a separate, older deployment track and is **not promoted by the green GitHub CI checks above**.

- Exact project: `NEXUS Stage D`; production environment ID `56c4bc45-0e62-4aa9-832f-884bb1aa620c`. The similarly named `nexus-stage-d` project has no services and must not be selected by name alone.
- Main service: `nexus-stage-d` (`0032fc74-2c52-475d-b9df-9dca59237d93`), public domain `nexus-stage-d-production.up.railway.app`, port 3000, persistent volume mounted at `/data`.
- Its current deployment is `32cdcb2b-c03c-4a6f-b028-27a9977717ce`, status `SLEEPING`, built from `9abbc067aad3ebbb0956432cf6682d2ea70e2824`. The release-readiness PR base is `669fea000732e2e33e94776b085d08c462eefaa1`; therefore the live Stage D service is not on that current base, much less the documentation PR head. `sleepApplication=true` is configured, so the sleeping state must not be described as always-on availability.
- Railway reports zero failed/crashed deployments and zero active warnings/criticals in the inspected 168-hour window. Public HTTP logs from 2026-12-04 through 2026-12-06 include successful `GET /v1/runtime-identity` responses (200), successful `GET /` responses (200), and protected workspace preflight responses (401). These are useful runtime observations, but the log record does not independently distinguish missing-token from wrong-token tests, nor does it prove the full twelve-phase Stage D evidence protocol.
- The live deployment metadata reports `canRollback=true` and `canRedeploy=true`. No rollback or redeploy was performed; this is provider-reported capability, not a rehearsed operator procedure.
- An uncommitted, non-destructive Railway patch (`5439a0d6-3921-4746-8545-29313d3d7437`) remains staged. It changes the healthcheck path from `/` to `/readyz`; the recorded `sleepApplication` value remains `true`. The live service configuration still has `/` as its healthcheck path. The new `/readyz` path has not been verified by the observed HTTP logs. Do not commit this patch merely because it exists.
- The main service's latest deployment is sleeping, not failed. Several auxiliary services are offline or sleeping; the `stage-d-operator` service has a successful deployment but its current environment status must not be conflated with the main gateway's status.
- The owner-side independent encrypted backup, recovery-key possession, real replacement-survival, destructive-absence and restore rehearsal remain separate evidence requirements. Synthetic CI tests and the committed historical evidence pack do not substitute for those live owner/provider observations.

**Decision:** keep Stage D promotion on HOLD. The immediate technical next step is a read-only, exact-commit reconciliation of the live Railway service against the Stage D cutover gate, including the pending healthcheck patch and the required owner-held recovery evidence. No Railway changes, deployment, restart, rollback or volume mutation were made during this inspection.

## 5. Reproducible Studio build contract

The reviewed source defines this build chain:

1. `python scripts/build-studio.py` generates the standalone `web/studio.html` from the reviewed module graph and theme.
2. `python scripts/build-device-model.py` generates the separately reviewed on-device model assets.
3. `python scripts/build-studio-static.py` assembles the isolated static package under `public/studio/`, including the scoped PWA manifest and hash-verifying service worker.

For a non-mutating integrity check, run the three corresponding commands with `--check`. The maintenance auditor (`python scripts/studio-maintenance.py --reproducible`) independently builds twice in clean detached worktrees and reports generated drift; it does not deploy. The static release gate (`scripts/studio-static-release-gate.py`) can create and verify an exact-commit review ZIP and perform a bounded read-only public asset comparison. Its own contract explicitly does not authorize or perform Render deployment, and a `SOURCE_MATCH_ONLY` result is not browser acceptance or release approval.

Do not run a builder against a dirty or unpinned checkout and then call its output a release artifact. Freeze the SHA first, build from that exact checkout, preserve the resulting asset hashes, and bind all later checks to the same SHA.

## 6. Required go/no-go gates

A release candidate is **NO-GO** while any P0 gate is missing.

| Gate | Required evidence | Pass condition |
| --- | --- | --- |
| G1 — Source freeze | Candidate SHA and reviewed diff | One immutable candidate; no unreviewed changes |
| G2 — Build integrity | Studio builders with --check, maintenance checks, reproducibility where required | Generated public packages match source; no unexplained drift |
| G3 — Regression | Existing Rust, Python and browser suites | All required tests pass; failures triaged, not waived silently |
| G4 — Privacy/security | Consent, storage, archive, request-context and authority-boundary tests | No implicit upload/save; no credential leakage; A_out <= A_in |
| G5 — Model truthfulness | Live provider probe, or explicit product mode with remote model unavailable | Real response proven before advertising remote AI; provider cost/usage assertions pass |
| G6 — Deployment identity | Manual Render deployment record plus exact public asset SHA checks | Public assets match the candidate exactly |
| G7 — Public acceptance | Fresh-profile Chromium tests on the actual public origin | Chat-first navigation, language/RTL, encrypted reopen, offline behavior and failure states pass |
| G8 — Rollback | Previously accepted deployment/source and operator procedure | Rollback target and procedure are documented and usable |
| G9 — Release notes | User-facing capabilities, limits, privacy and known issues | Every advertised capability is available in the named deployment |

No workflow may convert a provider error, skipped test, synthetic fixture or self-reported device result into PASS.

## 7. Scope freeze — do not add features before release

Until G1–G9 pass:

- Do not add another lab, navigation section, memory mode, model provider or automation layer.
- Do not merge parallel architecture/simplicity branches wholesale. Select only changes with reviewed diffs, clear ownership and passing regression evidence.
- Keep the mobile default focused on Chat / Projects / Tools / Save; preserve the reversible full layout.
- Keep advanced capabilities discoverable but secondary.
- Keep remote model requests opt-in and context-reviewed.
- Do not silently deploy or mutate the Rust production volume as part of static Studio publication.

This is a release freeze, not a permanent feature restriction.

## 8. Release sequence

1. Select and freeze the exact main-branch candidate.
2. Run the complete source, package, security and browser regression suite.
3. Resolve the free-provider 429 by waiting for provider capacity or using an already authorized available free model; do not assume a key or billing path.
4. If live generation cannot be proven, publish only a clearly labeled local/offline Studio experience and state that remote model chat is unavailable. Do not advertise a generative chatbot.
5. Build the static package from the frozen candidate and verify generated assets.
6. Manually promote the exact package to the existing static Render service.
7. Run exact-source public HTTPS and fresh-profile Chromium acceptance.
8. Verify rollback and publish release notes with the actual deployment SHA.
9. Treat Android field validation and Rust Stage D promotion as separately tracked gates.

## 9. Definition of done

NEXUS is ready for public release only when a new user can identify what the product can do, start a conversation without navigating a maze, understand whether a response is local or model-generated, review what will be sent externally, preserve work intentionally, and recover from a failed request without losing control.

The public deployment must match the tested source exactly. The release announcement must describe only capabilities proven on that deployment.

**Current decision:** NO-GO for a generative online Studio release. Continue with the release candidate and exact-source verification; do not create a new version tag or claim a new seal until all applicable gates pass.
