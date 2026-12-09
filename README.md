# NEXUS

**A focused workspace for thinking, writing and working with evidence.**

Created by **Maryam Najafi** · [Contact](mailto:maryamnajafi4991@gmail.com)

NEXUS gives you one place to ask a question, work with material you provide, draft and revise writing, and examine evidence before making your own decision.

**Start with Chat.** Use Projects to organize longer work. Open Tools only when a task needs them. Writing, research, files and analysis are supporting capabilities; Music, Orchestra/Vocal and other specialist experiments are optional labs, not the core product.

## What works today

- **Conversation:** a chat-first workspace with temporary sessions, projects and explicit local archive controls.
- **Writing:** editable drafts, version history and reviewed exports.
- **Research and files:** bounded local file excerpts and selected public-source retrieval, with source context available for review.
- **Analysis:** bounded local data and chart tools for supported inputs.
- **Optional local tools:** code, reminders, speech, music and specialist labs. Their limits are documented; experimental output is not presented as professional-grade service.
- **Privacy controls:** inspect external model context before sending; saving, exporting and other consequential actions remain user-directed.

## Important: model availability

NEXUS does **not** currently ship with a guaranteed live remote AI model. The built-in local reflection guide is deterministic and **not generative AI**. A small optional on-device model can produce limited English drafts after its download, but it is not equivalent to a hosted general-purpose model.

Remote model generation works only when an operator configures a real provider and the deployed route passes a live end-to-end test. A configured key or green source CI is not proof of a working model. The latest free-provider probe was rate-limited (HTTP 429); do not assume remote generative chat is available. NEXUS does not silently replace a failed model response with scripted text or switch to a paid provider.

## What NEXUS is not claiming

- It is not a replacement for ChatGPT, Copilot, Suno or specialist research/music products.
- It is not an independently audited security product or universally end-to-end encrypted service.
- Browser-local encryption does not protect every draft, transcript, file or exported document. Read the storage and export notices.
- A successful build, a provider status of LIVE, or a historical release seal does not prove that every public service is current, continuously available or production-ready.
- Android hardware acceptance, live provider acceptance and production release are separate verification gates.

## Try it

- **[Open NEXUS Studio](https://nexus-studio-merikation.onrender.com/)** — public static Studio. Its published source can lag GitHub because Render AutoDeploy is disabled; check the deployment evidence before assuming it contains the latest commit.
- **[Open the offline pilot](https://nexus-offline-pilot.onrender.com/)** — a separate local browser decision workspace, not the online model-backed Studio.
- **[Run locally](docs/LOCAL-STUDIO.md)** — supervised loopback setup for a complete checkout.

## Product direction

The next milestone is one dependable journey: **ask → get an honestly attributed response → continue or revise → save intentionally**. No new labs or infrastructure should be added until this journey passes source, model, privacy, deployment and real-browser acceptance.

The first audience is people who need to think and write carefully from supplied material—not a regulated medical, legal or financial decision service. Distribution should begin with a small, free, consented beta and useful demonstrations; no paid ads or new hosting spend are assumed.

## Public release status

**2026-12-09 observation (not a release seal):** Render reported both the public Studio and its connections gateway LIVE on source `669fea000732e2e33e94776b085d08c462eefaa1` (December 5), not the reviewed main candidate `fc801bb5b4729818b5cd7251e0e2f77444b51e2a`. Static and gateway deployments are separate and must be promoted and verified separately. A [green source witness run](https://github.com/maghsoodsaadatmerikation-sudo/nexus/actions/runs/48363468977) ran verifier unit checks but **skipped** live HTTPS/browser/model acceptance. Do not equate that workflow's success with live acceptance.

Before advertising general availability: finish exact-source CI; reconcile pending multilingual and encrypted-recovery changes ([#701](https://github.com/maghsoodsaadatmerikation-sudo/nexus/pull/701), [#693](https://github.com/maghsoodsaadatmerikation-sudo/nexus/pull/693)); use the existing [static promotion preflight](docs/STUDIO-STATIC-PROMOTION.md); independently verify the promoted public bytes, browser behavior and actual provider response. Keep Android hardware, offsite recovery and independent attestation separate from synthetic tests. No paid fallback, production-data modification or release authority follows from these checks.

## Core principle

> NEXUS may assist judgment; NEXUS must not own judgment.

Machine output is not verified truth, human approval or authority to act. The governing boundary remains `A_out <= A_in`.

## Technical references

- [Current capabilities and limits](docs/STUDIO-CAPABILITIES.md)
- [Product focus and readiness gates](docs/PRODUCT-FOCUS-AND-READINESS.md)
- [Deployment and release roadmap](docs/PRODUCTION-ROADMAP.md)
- [Model and provider setup](docs/STUDIO-PUBLIC-FREE-CHAT.md)
- [Storage, privacy and local operation](docs/LOCAL-STUDIO.md)
- [Music Lab limits](docs/NEXUS-MUSIC-LAB.md)
- [Orchestra and Vocal Lab limits](docs/NEXUS-ORCHESTRA-VOCAL-LAB.md)

## Current sealed release — v2.5.0

The latest recorded sealed release is **v2.5.0**, at its explicitly bounded unified transport-authentication boundary. This historical seal does not certify later source commits, current public deployment state, or the full NEXUS product.

- Exact release candidate: `200ff827efed0a165548e9dbc2b6801d23d6ddfb`
- Release record: [docs/RELEASE-v2.5.0.md](docs/RELEASE-v2.5.0.md)
- [NEXUS v2.5.0 release](https://github.com/maghsoodsaadatmerikation-sudo/nexus/releases/tag/v2.5.0)
- Invariant: `A_out <= A_in`
- Authority expansion: NONE
- Production mutation: NONE

This seal records transport authentication only; it **does not create constitutional authority**. It does not claim that later durable-state, deployment, provider, or browser journeys are covered by this release.
