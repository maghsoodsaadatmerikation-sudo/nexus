"""Authenticated, disabled-by-default Cloudflare pilot chat; no public routing."""
from __future__ import annotations

import hmac
import json
import os
import re
import secrets
from threading import Lock
from time import monotonic
from typing import Literal

import anyio
import httpx
from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from cloudflare_candidate import CloudflarePilotBudget, PilotGate, complete_candidate
from cloudflare_free_probe import MODEL
from studio_connections import operator_auth, parse_request

NO_STORE = {"Cache-Control": "no-store"}
TTL = 120
MAX_REVIEWS = 32
GATE_FLAGS = ("NEXUS_CF_WORKERS_FREE_CONFIRMED", "NEXUS_CF_QUOTA_REVIEWED",
              "NEXUS_CF_PRIVACY_REVIEWED", "NEXUS_CF_PILOT_ENABLED")


class Preview(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    provider: Literal["cloudflare"]
    prompt: str = Field(min_length=1, max_length=4096)


class Submit(Preview):
    consent: bool
    review_id: str = Field(pattern=r"^[a-f0-9]{64}$")


def configuration():
    env = dict(os.environ)
    gate = PilotGate(*(env.get(flag) == "1" for flag in GATE_FLAGS))
    account, token = env.get("NEXUS_CF_ACCOUNT_ID", ""), env.get("NEXUS_CF_AI_TOKEN", "")
    directory = env.get("NEXUS_CF_PILOT_BUDGET_DIR", "")
    if (not gate.approved() or not re.fullmatch(r"[a-fA-F0-9]{32}", account)
            or not re.fullmatch(r"[A-Za-z0-9_-]{20,256}", token)
            or not os.path.isabs(directory)):
        raise HTTPException(503, "Cloudflare pilot unavailable", headers=NO_STORE)
    return gate, env, directory


def digest(env, directory, prompt):
    # Server-owned identity binds exact text, destination, credentials and storage.
    # No prompt or provider secret is retained in the review registry.
    key = env.get("NEXUS_STUDIO_TOKEN", "").strip().encode()
    return hmac.digest(key, json.dumps([MODEL, env["NEXUS_CF_ACCOUNT_ID"],
        env["NEXUS_CF_AI_TOKEN"], directory, prompt], ensure_ascii=True,
        separators=(",", ":")).encode(), "sha256")


def validate_prompt(prompt):
    try:
        valid = bool(prompt.strip()) and len(prompt.encode("utf-8")) <= 4096
    except UnicodeError:
        valid = False
    if not valid:
        raise HTTPException(422, "Invalid pilot prompt", headers=NO_STORE)


def open_budget(directory):
    try:
        return CloudflarePilotBudget(directory)
    except (OSError, ValueError, TypeError):
        raise HTTPException(503, "Cloudflare pilot storage unavailable", headers=NO_STORE) from None


def register(app):
    reviews = {}
    review_lock = Lock()
    active = Lock()

    @app.post("/studio-api/operator/cloudflare-preview", include_in_schema=False)
    async def preview(request: Request):
        operator_auth(request)
        gate, env, directory = configuration()
        data = await parse_request(request, Preview, max_bytes=24576)
        validate_prompt(data.prompt)
        budget = await anyio.to_thread.run_sync(open_budget, directory)
        try:
            remaining, _ = await anyio.to_thread.run_sync(budget.snapshot)
        finally:
            budget.close()
        if not remaining:
            raise HTTPException(503, "Cloudflare pilot budget closed", headers=NO_STORE)
        with review_lock:
            now = monotonic()
            for item in list(reviews):
                if reviews[item][0] <= now:
                    del reviews[item]
            if len(reviews) >= MAX_REVIEWS:
                raise HTTPException(429, "Too many pending reviews", headers=NO_STORE)
            review_id = secrets.token_hex(32)
            reviews[review_id] = (now + TTL, digest(env, directory, data.prompt))
        return JSONResponse({"review_id": review_id, "expires_in": TTL,
                             "provider": "cloudflare", "model": MODEL,
                             "destination": "api.cloudflare.com",
                             "billing_verified": False, "authority": "none"},
                            headers=NO_STORE)

    @app.post("/studio-api/operator/cloudflare-respond", include_in_schema=False)
    async def respond(request: Request):
        operator_auth(request)
        gate, env, directory = configuration()
        data = await parse_request(request, Submit, max_bytes=24576)
        if data.consent is not True:
            raise HTTPException(422, "Explicit consent required", headers=NO_STORE)
        validate_prompt(data.prompt)
        # One in-flight request per process; no queue, no silent replay.
        if not active.acquire(blocking=False):
            raise HTTPException(429, "Cloudflare pilot busy", headers=NO_STORE)
        try:
            with review_lock:
                entry = reviews.pop(data.review_id, None)
                if (entry is None or entry[0] <= monotonic()
                        or not hmac.compare_digest(entry[1], digest(env, directory, data.prompt))):
                    raise HTTPException(409, "Review expired or changed; review again", headers=NO_STORE)
            if await request.is_disconnected():
                raise HTTPException(408, "Request disconnected", headers=NO_STORE)
            budget = await anyio.to_thread.run_sync(open_budget, directory)
            try:
                async with httpx.AsyncClient(trust_env=False) as client:
                    result = await complete_candidate(client, gate=gate,
                        selected_provider=data.provider, consented_provider=data.provider,
                        prompt=data.prompt, consented_prompt=data.prompt, env=env, budget=budget)
            finally:
                budget.close()
            return JSONResponse({"status": result.status, "text": result.answer,
                                 "provider": "cloudflare", "model": MODEL,
                                 "billing_verified": False, "authority": "none"},
                                status_code=200 if result.answer is not None else 503,
                                headers=NO_STORE)
        finally:
            active.release()
