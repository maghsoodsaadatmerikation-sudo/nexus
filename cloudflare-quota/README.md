# Cloudflare quota storage candidate (not deployed)

Render gateway srv-dbvt1dmc6qcc73ah1a4g uses the free plan; no persistent disk is attached. No Render Postgres instance was found on 2026-12-15. Free Render local files disappear on restart; free Postgres expires after 30 days: https://render.com/docs/free.

SQLite-backed Durable Objects are available on Workers Free: https://developers.cloudflare.com/durable-objects/platform/pricing/ and https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/.

This candidate stores only a singleton eight-attempt lifetime counter and irreversible suspension flag. No chat data, tokens, billing claims, public HTTP routes, deployment or AI requests. Existing pilot still uses its original private local counter. No new provider resources have been provisioned.

Before wiring or deployment: review PR #750; verify free-plan quotas and privacy, establish a single fixed object identity, separate operator-only initialization from runtime authority, prevent reset/recreation or restore of spent state, independently witness storage across process and deployment restarts, integrate an authenticated private binding with fail-closed reservation and suspension. Never substitute RAM or switch to paid. Do not initialize a missing counter during normal requests. SQLite tests are local evidence, not deployed Durable Object evidence. Provider quota remains authoritative, and this counter is not a billing receipt. Never use a second store concurrently to bypass the eight-attempt pilot cap.

Local simulator troubleshooting: the first Miniflare v5 run rejected the legacy v4 constructor options (ERR_VALIDATION) before executing Worker code. Pin the verified published v4.20260730.0 version and explicit module graph for a reproducible compatibility test; use its supported compatibility date. This is not a test of the December hosted runtime. Cloudflare documents the v5 configuration breaking change: https://developers.cloudflare.com/changelog/product/workers/3/. Hosted verification remains required.
