# LIM-3 routing and execution boundary

Date: 2026-12-06
Scope: static source and test audit of model selection, route advice, and provider dispatch.

## Existing components reused

- `nexus-cloud/model_route_advice.py`: pure compatibility ranking over the server-reviewed route catalog. It considers declared mode, streaming capability, on-device-only constraint, and the user's preferred slot.
- `nexus-cloud/cognitive_coordination.py`: obtains one server-owned route-capability snapshot and returns advisory route information through the authenticated coordination endpoint.
- `nexus-cloud/studio_model.py`: validates provider settings, binds each request to a configuration fingerprint and selected slot, checks explicit consent, and reserves an attempt before dispatch.
- `nexus-cloud/durable_model_budget.py`: optional owner-private, host-durable attempt counter. An unavailable or corrupt configured store fails closed.
- Existing regression suites: `test_model_route_advice.py`, `test_cognitive_coordination.py`, `test_studio_model.py`, `test_studio_multi_model.py`, and `test_durable_model_budget.py`.

## Verified design boundaries

1. Route advice is compatibility-only. It does not measure model quality, price, latency, or live availability.
2. A route recommendation has no execution authority and requires a fresh configuration review.
3. The coordinator does not automatically dispatch, fail over, learn, persist, or increase spending.
4. Provider dispatch remains bound to one explicitly selected slot and a current configuration identity. A stale review or changed credential/configuration is rejected.
5. Provider capacity errors do not silently retry or switch models. A later attempt requires a new request and a fresh user review.
6. A durable attempt is consumed before provider dispatch and is not refunded on timeout, cancellation, failure, or disconnect.
7. If a configured durable budget store is missing, corrupt, exposed, or unavailable, the route fails closed rather than falling back to a restartable process counter.
8. The local attempt counter is not a provider-account billing cap. Provider-side limits and account controls remain necessary.

## LIM-3 decision

**Keep the current two-stage boundary: advisory compatibility recommendation, then explicit reviewed dispatch.** Do not add a hidden auto-failover loop, provider-name quality ranking, assumed free quota, or cross-request response cache. Those changes could increase cost, violate user-selected model intent, or make unverified quality claims.

The present code already implements a useful low-friction foundation: one server-owned catalog snapshot, deterministic compatibility ranking, request-scoped reuse, and bounded dispatch. Duplicating these mechanisms in a second router would make the system more complex without demonstrated benefit.

## Remaining implementation gap

Natural-language task classification is not yet a verified input to model routing, and the advisory route endpoint is not itself proof that the chat UI automatically selects the best model. This must not be described as completed automatic routing.

A future, separately reviewed increment may add a transparent *suggestion* based on explicit task requirements and measured, current quality/latency/cost evidence. Until then, the preferred slot and supported capabilities remain explicit inputs. Any change that automatically dispatches or fails over requires a separate consent and cost-control design.

## Verification

The existing tests exercise:
- deterministic ordering across route-catalog permutations;
- no silent downgrade when mode or streaming capability is missing;
- no cloud recommendation for an on-device-only request;
- explicit no-failover and no-dispatch coordinator invariants;
- stale configuration, cross-slot replay, credential rotation, and one selected provider call;
- no retry or automatic model switch after provider capacity errors;
- durable quota concurrency, restart survival, corruption, symlink, permission, and storage-failure behavior.

The complete PR CI suite remains the final integration gate. This audit does not claim that every test has passed on the final PR head.

## Safety and scope

No provider request was made. No key, environment variable, public chat switch, quota, service, deployment, persistent volume, or user data was changed. No production dispatch, failover, merge, or release was performed.
