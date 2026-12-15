"""Unwired Cloudflare pilot adapter. No route, auto fallback or billing claim."""
from __future__ import annotations

from dataclasses import dataclass
import re
import httpx
import anyio

from cloudflare_free_probe import MODEL, MAX_COMPLETION_TOKENS
from durable_model_budget import DurablePublicFreeBudget
from public_free_readiness import bounded_provider_json
from studio_model import strict_provider_json

PROVIDER = "cloudflare"
PILOT_LIMIT = 8  # Lifetime, not daily; must use a separate private host directory.
MAX_PROMPT_BYTES = 4096


class CloudflarePilotBudget(DurablePublicFreeBudget):
    """Separate durable attempt counter; never use OpenRouter's counter."""
    counter_name = "cloudflare-pilot-attempts.counter"

    def __init__(self, directory: str):
        super().__init__(directory, PILOT_LIMIT)


@dataclass(frozen=True)
class PilotGate:
    # Must be supplied by a trusted server/operator after independent checks.
    # These are assertions, not a way to verify a provider's billing API.
    workers_free_confirmed: bool = False
    quota_reviewed: bool = False
    privacy_reviewed: bool = False
    owner_enabled: bool = False

    def approved(self) -> bool:
        return all(value is True for value in (
            self.workers_free_confirmed, self.quota_reviewed,
            self.privacy_reviewed, self.owner_enabled))


@dataclass(frozen=True)
class CandidateResult:
    status: str
    answer: str | None = None
    billing_verified: bool = False


async def complete_candidate(client, *, gate: PilotGate, selected_provider: str,
                             consented_provider: str, prompt: str,
                             consented_prompt: str, env: dict[str, str],
                             budget: CloudflarePilotBudget) -> CandidateResult:
    """One bounded explicitly selected request, no public API or retry.
    
    Consent must be bound by the eventual authenticated caller to the exact
    reviewed text and destination. Never accept these gate values from a browser.
    No chat history, attachments, implicit context or tools are sent.
    """
    if not gate.approved():
        return CandidateResult("PILOT_DISABLED")
    if selected_provider != PROVIDER or consented_provider != PROVIDER:
        return CandidateResult("EXPLICIT_DESTINATION_REQUIRED")
    if not isinstance(prompt, str) or not prompt.strip() or prompt != consented_prompt:
        return CandidateResult("EXACT_PROMPT_CONSENT_REQUIRED")
    try:
        if len(prompt.encode("utf-8")) > MAX_PROMPT_BYTES:
            return CandidateResult("PROMPT_LIMIT")
    except UnicodeError:
        return CandidateResult("INVALID_PROMPT")
    account = env.get("NEXUS_CF_ACCOUNT_ID", "")
    token = env.get("NEXUS_CF_AI_TOKEN", "")
    if not re.fullmatch(r"[a-fA-F0-9]{32}", account) or not re.fullmatch(r"[A-Za-z0-9_-]{20,256}", token):
        return CandidateResult("PRIVATE_CONFIGURATION_REQUIRED")
    # Require the dedicated durable implementation, not a fresh RAM budget.
    if not isinstance(budget, CloudflarePilotBudget) or not await anyio.to_thread.run_sync(budget.reserve):
        return CandidateResult("PILOT_BUDGET_CLOSED")
    # Never refund, including timeouts and cancelled calls.
    try:
        reply = await bounded_provider_json(
            client, "POST",
            f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{MODEL}",
            {"Authorization": f"Bearer {token}", "Accept-Encoding": "identity"},
            timeout=45, max_bytes=32768,
            payload={"messages": [{"role": "user", "content": prompt}],
                     "max_completion_tokens": MAX_COMPLETION_TOKENS,
                     "chat_template_kwargs": {"enable_thinking": False},
                     "stream": False, "store": False})
        if reply.status_code in {401, 402, 403, 429}:
            # Persistent circuit break, separate from OpenRouter. No automatic reset.
            await anyio.to_thread.run_sync(budget.suspend_for_receipt_fault)
            return CandidateResult("PILOT_SUSPENDED")
        if reply.status_code != 200:
            return CandidateResult("PROVIDER_UNAVAILABLE")
        envelope = strict_provider_json(reply.body)
        if not isinstance(envelope, dict) or envelope.get("success") is not True:
            return CandidateResult("INVALID_RESPONSE")
        result = envelope.get("result")
        choices = result.get("choices") if isinstance(result, dict) else None
        if not isinstance(choices, list) or len(choices) != 1 or not isinstance(choices[0], dict):
            return CandidateResult("INVALID_RESPONSE")
        choice = choices[0]
        if choice.get("finish_reason") != "stop":
            return CandidateResult("INCOMPLETE_RESPONSE")
        message = choice.get("message")
        if (not isinstance(message, dict) or message.get("role") != "assistant"
                or message.get("tool_calls") or message.get("function_call")):
            return CandidateResult("INVALID_RESPONSE")
        answer = message.get("content")
        if not isinstance(answer, str) or not answer.strip() or len(answer) > 4000:
            return CandidateResult("INVALID_RESPONSE")
        return CandidateResult("ANSWER_COST_UNVERIFIED", answer)
    except (httpx.RequestError, TimeoutError):
        return CandidateResult("TRANSPORT_UNAVAILABLE")
    except (ValueError, TypeError, RecursionError, ArithmeticError):
        return CandidateResult("INVALID_RESPONSE")
