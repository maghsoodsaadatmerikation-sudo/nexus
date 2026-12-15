"""Private, explicitly approved synthetic probe; never a public chat route."""
from __future__ import annotations
import argparse
import json
import os
import re
import anyio
import httpx
from public_free_readiness import bounded_provider_json, matches_persian_sample, matches_english_sample
from studio_model import strict_provider_json

MODEL = "@cf/google/gemma-4-26b-a4b-it"
ACK = "CONFIRMED_WORKERS_FREE_NO_PAID_GATEWAY"
MAX_COMPLETION_TOKENS = 512
ACCEPTED = "SYNTHETIC_ANSWER_ACCEPTED_COST_UNVERIFIED"
SAMPLES = {
    "fa": "به فارسی و در یک جمله بگو برنامه‌ریزی روزانه چه فایده‌ای دارد.",
    "en": "In one English sentence, explain a benefit of daily planning.",
}

async def probe(client, env, language, approval):
    if approval != ACK:
        return "OWNER_FREE_PLAN_CONFIRMATION_REQUIRED"
    if language not in SAMPLES:
        return "UNSUPPORTED_SAMPLE"
    account = env.get("NEXUS_CF_ACCOUNT_ID", "")
    token = env.get("NEXUS_CF_AI_TOKEN", "")
    if not re.fullmatch(r"[a-fA-F0-9]{32}", account) or not re.fullmatch(r"[A-Za-z0-9_-]{20,256}", token):
        return "PRIVATE_CONFIGURATION_REQUIRED"
    endpoint = f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{MODEL}"
    try:
        reply = await bounded_provider_json(
            client, "POST", endpoint,
            {"Authorization": f"Bearer {token}", "Accept-Encoding": "identity"},
            timeout=45, max_bytes=32768,
            payload={"messages": [{"role": "user", "content": SAMPLES[language]}],
                     "max_completion_tokens": MAX_COMPLETION_TOKENS,
                     "chat_template_kwargs": {"enable_thinking": False},
                     "stream": False, "store": False},
        )
        if reply.status_code != 200:
            return {401: "KEY_REJECTED", 403: "ACCESS_REJECTED",
                    402: "BILLING_OR_PLAN_REJECTED", 404: "MODEL_UNAVAILABLE",
                    429: "QUOTA_OR_RATE_LIMIT", 503: "PROVIDER_BUSY"}.get(
                        reply.status_code, "PROVIDER_REJECTED")
        envelope = strict_provider_json(reply.body)
        if not isinstance(envelope, dict) or envelope.get("success") is not True:
            return "INVALID_RESPONSE"
        result = envelope.get("result")
        # Gemma 4 documents a chat-completions result, not the legacy
        # Workers AI response string. Refuse ambiguous, incomplete or tool replies.
        choices = result.get("choices") if isinstance(result, dict) else None
        if not isinstance(choices, list) or len(choices) != 1 or not isinstance(choices[0], dict):
            return "INVALID_RESPONSE"
        choice = choices[0]
        message = choice.get("message")
        reason = choice.get("finish_reason")
        if reason == "length":
            return "SAMPLE_TOKEN_LIMIT"
        if reason != "stop":
            return "SAMPLE_NON_STOP_FINISH"
        if not isinstance(message, dict):
            return "INVALID_RESPONSE"
        if message.get("role") != "assistant" or message.get("tool_calls") or message.get("function_call"):
            return "INVALID_RESPONSE"
        answer = message.get("content")
        if not isinstance(answer, str) or len(answer) > 4000:
            return "INVALID_RESPONSE"
        if not answer.strip():
            return "SAMPLE_EMPTY_TEXT"
        valid = matches_persian_sample(answer) if language == "fa" else matches_english_sample(answer)
        return ACCEPTED if valid else "SAMPLE_LANGUAGE_OR_TOPIC_UNVERIFIED"
    except (httpx.RequestError, TimeoutError):
        return "TRANSPORT_UNAVAILABLE"
    except (ValueError, TypeError, RecursionError, ArithmeticError):
        return "INVALID_RESPONSE"

async def run(language, approval):
    async with httpx.AsyncClient(trust_env=False) as client:
        status = await probe(client, os.environ, language, approval)
    print(json.dumps({"status": status, "model": MODEL, "language": language,
                      "max_completion_tokens": MAX_COMPLETION_TOKENS,
                      "thinking_requested": False,
                      "billing_verified": False, "public_route_enabled": False}))
    return 0 if status == ACCEPTED else 1

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--language", choices=("fa", "en"), default="fa")
    parser.add_argument("--approval", default="")
    args = parser.parse_args()
    raise SystemExit(anyio.run(run, args.language, args.approval))

if __name__ == "__main__":
    main()
