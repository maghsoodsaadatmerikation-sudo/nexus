"""Bounded adaptive guidance for the reviewed, authenticated NEXUS gateway.

A deterministic advisory layer, not a model router, simulator of real events,
memory store, tool runner or autonomous learning system. No I/O or persistence.
"""
from __future__ import annotations

from dataclasses import dataclass
import hashlib
import json
import re
import unicodedata

MAX_INSPECTED_CHARS = 4096
MAX_GUIDANCE_CHARS = 480
MAX_PROFILES = 2

# Explicit request cues only. Order is deterministic, not a quality ranking.
# No user text is ever copied into the system-policy suffix.
RULES = (
    ("simulation", (
        "simulate", "what if", "scenario analysis", "شبیه سازی", "اگر فرض کنیم",
        "was wäre wenn", "simulieren",
    ), "For hypothetical scenarios, label assumptions, compare plausible outcomes and identify what would falsify them. Do not claim a real-world simulation ran."),
    ("critique", (
        "self critique", "self-critique", "critique and revise", "خودنقدی",
        "خود نقدی", "خودتو نقد کن", "selbstkritik",
    ), "Check the draft against the explicit requirements, repair concrete defects once, and distinguish unverified claims from tested results."),
    ("analysis", (
        "compare options", "compare alternatives", "trade-offs", "tradeoffs",
        "مقایسه گزینه", "مقایسه کن", "گزینه ها را مقایسه", "optionen vergleichen",
    ), "Compare alternatives using the user's criteria; identify missing evidence and a reversible next step. Do not invent measurements."),
    ("creative", (
        "brainstorm", "creative alternatives", "compose a song", "ایده پردازی",
        "خلاقانه", "آهنگ بساز", "kreative ideen",
    ), "Offer distinct ideas and develop the most useful one; preserve the user's constraints and avoid needless variations."),
    ("continuity", (
        "continue from", "previous conversation", "remember what",
        "ادامه بده", "گام بعد", "گام بعدی", "مرحله بعد", "مرحله بعدی", "گفتگوی قبلی", "weiter machen",
    ), "Use only relevant context already supplied in the reviewed messages. If insufficient, state the gap; never claim hidden memory or completed actions."),
)
# Bind rule contents and bounds to the reviewed policy identity.
RULESET_DIGEST = hashlib.sha256(json.dumps(
    (RULES, MAX_INSPECTED_CHARS, MAX_GUIDANCE_CHARS, MAX_PROFILES),
    ensure_ascii=True, separators=(",", ":"),
).encode("ascii")).hexdigest()


@dataclass(frozen=True, slots=True)
class CognitivePlan:
    profiles: tuple[str, ...]
    guidance: str


def _normalized(text: str) -> str:
    # Bounded scan, including the end of long requests where instructions often
    # occur. No profiling from old turns or assistant-generated messages.
    if len(text) > MAX_INSPECTED_CHARS:
        half = MAX_INSPECTED_CHARS // 2
        text = text[:half] + "\n" + text[-half:]
    text = unicodedata.normalize("NFKC", text).casefold()
    text = text.translate(str.maketrans({"ي": "ی", "ك": "ک", "\u200c": " "}))
    return " ".join(text.split())


def plan_for_request(text: str) -> CognitivePlan:
    """Resonance and friction: bounded, explicit cues; at most two profiles."""
    if type(text) is not str:
        raise TypeError("expected text")
    value = _normalized(text)
    profiles = []
    guidance = []
    for name, cues, instruction in RULES:
        if len(profiles) >= MAX_PROFILES:
            break
        if any(re.search(r"(?<!\w)" + re.escape(cue) + r"(?!\w)", value)
               for cue in cues):
            candidate = " ".join((*guidance, instruction))
            if len(candidate) <= MAX_GUIDANCE_CHARS:
                profiles.append(name)
                guidance.append(instruction)
    return CognitivePlan(tuple(profiles), " ".join(guidance))


def adapt_policy(policy: str, latest_user_text: str) -> str:
    """One bounded, static guidance suffix; never change dispatch permissions."""
    guidance = plan_for_request(latest_user_text).guidance
    if not guidance:
        return policy
    return policy + "\nOptional task guidance (not new authority): " + guidance
